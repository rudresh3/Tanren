import { db, SYNCED_TABLES, type SyncedTable } from "@/lib/db";
import { getSetting, onSyncQueued, setSetting } from "@/lib/db/repo";
import { getSupabase } from "@/lib/supabase/client";
import type { BaseRecord } from "@/lib/types";

/* ------------------------------------------------------------------ helpers */
const toSnake = (s: string) => s.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
const toCamel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

function rowToRemote(row: Record<string, unknown>, userId: string) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === "userId" || k === "blob" || k === "thumbnail") continue;
    out[toSnake(k)] = v === undefined ? null : v;
  }
  out.user_id = userId;
  return out;
}

function rowToLocal(row: Record<string, unknown>): BaseRecord {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[toCamel(k)] = v === null ? undefined : v;
  return out as unknown as BaseRecord;
}

export type SyncStatus = "idle" | "syncing" | "offline" | "error" | "signed_out" | "unconfigured";

type Listener = (s: SyncStatus, info?: { pending: number; lastSyncAt?: string | null }) => void;
const listeners = new Set<Listener>();
let status: SyncStatus = "idle";
let running = false;
let timer: ReturnType<typeof setTimeout> | null = null;

function emit() {
  db.sync_queue.count().then((pending) => {
    getSetting<string | null>("lastSyncAt", null).then((lastSyncAt) => {
      listeners.forEach((l) => l(status, { pending, lastSyncAt }));
    });
  });
}

export function subscribeSync(fn: Listener) {
  listeners.add(fn);
  emit();
  return () => {
    listeners.delete(fn);
  };
}

function setStatus(s: SyncStatus) {
  status = s;
  emit();
}

/* ------------------------------------------------------------------ push */
async function pushQueue(userId: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const ops = await db.sync_queue.orderBy("id").toArray();
  if (!ops.length) return;

  const byTable = new Map<string, typeof ops>();
  for (const op of ops) {
    if (!byTable.has(op.table)) byTable.set(op.table, []);
    byTable.get(op.table)!.push(op);
  }

  for (const [table, list] of byTable) {
    const upserts = list.filter((o) => o.op === "upsert" && o.payload);
    const deletes = list.filter((o) => o.op === "delete");
    if (upserts.length) {
      // De-duplicate by row id (keep latest) and send in chunks so a full first upload stays under
      // request-size limits.
      const latest = new Map<string, Record<string, unknown>>();
      for (const o of upserts) latest.set(o.rowId, rowToRemote(o.payload as Record<string, unknown>, userId));
      const rows = [...latest.values()];
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await sb.from(table).upsert(rows.slice(i, i + 200), { onConflict: "user_id,id" });
        if (error) throw new Error(`${table}: ${error.message}`);
      }
    }
    if (deletes.length) {
      const { error } = await sb.from(table).delete().eq("user_id", userId).in("id", deletes.map((d) => d.rowId));
      if (error) throw new Error(`${table}: ${error.message}`);
    }
    await db.sync_queue.bulkDelete(list.map((o) => o.id!));
  }
}

/* ------------------------------------------------------------------ pull */
async function pullAll(userId: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const since = await getSetting<string | null>("lastPullAt", null);
  const startedAt = new Date().toISOString();

  for (const table of SYNCED_TABLES) {
    let q = sb.from(table).select("*").eq("user_id", userId);
    if (since) q = q.gt("updated_at", since);
    const { data, error } = await q;
    if (error) throw new Error(`${table}: ${error.message}`);
    if (!data?.length) continue;
    const local = db[table as SyncedTable] as unknown as {
      get: (id: string) => Promise<BaseRecord | undefined>;
      bulkPut: (rows: BaseRecord[]) => Promise<unknown>;
    };
    const toWrite: BaseRecord[] = [];
    for (const raw of data as Record<string, unknown>[]) {
      const remote = rowToLocal(raw);
      const existing = await local.get(remote.id);
      // Last-write-wins on updatedAt
      if (!existing || new Date(existing.updatedAt).getTime() < new Date(remote.updatedAt).getTime()) {
        toWrite.push(remote);
      }
    }
    if (toWrite.length) await local.bulkPut(toWrite);
  }
  await setSetting("lastPullAt", startedAt);
}

/* ------------------------------------------------------------------ orchestration */
export async function syncNow(): Promise<void> {
  const sb = getSupabase();
  if (!sb) {
    setStatus("unconfigured");
    return;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setStatus("offline");
    return;
  }
  const { data } = await sb.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) {
    setStatus("signed_out");
    return;
  }
  if (running) return;
  running = true;
  setStatus("syncing");
  try {
    await pushQueue(userId);
    await pullAll(userId);
    await setSetting("lastSyncAt", new Date().toISOString());
    setStatus("idle");
  } catch (e) {
    console.warn("[sync] failed", e);
    setStatus("error");
    // Retry with backoff (30s, 60s, 120s … capped at 10 min) so transient network/API errors self-heal.
    failures = Math.min(failures + 1, 5);
    scheduleSync(30_000 * 2 ** (failures - 1));
    running = false;
    return;
  } finally {
    running = false;
  }
  failures = 0;
}

let failures = 0;

function scheduleSync(delay = 1500) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), delay);
}

/** Wire up listeners once on the client. Returns a disposer. */
export function startSyncEngine(): () => void {
  const sb = getSupabase();
  if (!sb) {
    setStatus("unconfigured");
    return () => {};
  }
  onSyncQueued(() => scheduleSync());
  const onOnline = () => scheduleSync(300);
  const onOffline = () => setStatus("offline");
  const onVisible = () => {
    if (document.visibilityState === "visible") scheduleSync(500);
  };
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
  document.addEventListener("visibilitychange", onVisible);
  const { data: authSub } = sb.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") scheduleSync(300);
    if (event === "SIGNED_OUT") setStatus("signed_out");
  });
  scheduleSync(800);
  return () => {
    onSyncQueued(null);
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
    document.removeEventListener("visibilitychange", onVisible);
    authSub.subscription.unsubscribe();
  };
}

/** When signing in on a fresh device, queue every local row so the cloud gets a full copy. */
export async function queueFullUpload(): Promise<void> {
  for (const table of SYNCED_TABLES) {
    const rows = (await (db[table] as unknown as { toArray: () => Promise<BaseRecord[]> }).toArray()) ?? [];
    if (!rows.length) continue;
    await db.sync_queue.bulkAdd(rows.map((r) => ({ table, op: "upsert" as const, rowId: r.id, payload: r, ts: new Date().toISOString() })));
  }
  await setSetting("lastPullAt", null);
  scheduleSync(100);
}
