import { db, SYNCED_TABLES, type SyncedTable } from "@/lib/db";
import type { BaseRecord } from "@/lib/types";
import { nowIso, uid } from "@/lib/utils";

type TableName = SyncedTable | "progress_photos" | "exercise_media";

function isSynced(table: TableName): table is SyncedTable {
  return (SYNCED_TABLES as readonly string[]).includes(table);
}

async function enqueue(table: TableName, op: "upsert" | "delete", rowId: string, payload?: unknown) {
  if (!isSynced(table)) return;
  // Collapse earlier pending ops for the same row to keep the queue small.
  await db.sync_queue.where("rowId").equals(rowId).and((o) => o.table === table).delete();
  await db.sync_queue.add({ table, op, rowId, payload, ts: nowIso() });
  notifySync();
}

let syncListener: (() => void) | null = null;
export function onSyncQueued(fn: (() => void) | null) {
  syncListener = fn;
}
function notifySync() {
  syncListener?.();
}

/**
 * Write-through helper: insert or update a record locally and queue it for sync.
 * Fills id/createdAt/updatedAt automatically.
 */
export async function put<T extends BaseRecord>(
  table: TableName,
  data: Omit<T, "id" | "createdAt" | "updatedAt"> & Partial<Pick<T, "id" | "createdAt">>
): Promise<T> {
  const now = nowIso();
  const record = {
    ...data,
    id: data.id ?? uid(),
    createdAt: data.createdAt ?? now,
    updatedAt: now,
  } as T;
  await (db as unknown as Record<string, { put: (r: T) => Promise<unknown> }>)[table].put(record);
  const { ...payload } = record as Record<string, unknown>;
  if (table === "progress_photos") {
    delete payload.blob;
    delete payload.thumbnail;
  }
  await enqueue(table, "upsert", record.id, payload);
  return record;
}

export async function patch<T extends BaseRecord>(table: TableName, id: string, changes: Partial<T>): Promise<T | undefined> {
  const t = (db as unknown as Record<string, { get: (id: string) => Promise<T | undefined> }>)[table];
  const existing = await t.get(id);
  if (!existing) return undefined;
  return put<T>(table, { ...existing, ...changes } as T);
}

export async function remove(table: TableName, id: string): Promise<void> {
  await (db as unknown as Record<string, { delete: (id: string) => Promise<void> }>)[table].delete(id);
  await enqueue(table, "delete", id);
}

export async function bulkPut<T extends BaseRecord>(table: TableName, rows: T[], sync = true): Promise<void> {
  await (db as unknown as Record<string, { bulkPut: (r: T[]) => Promise<unknown> }>)[table].bulkPut(rows);
  if (sync && isSynced(table)) {
    await db.sync_queue.bulkAdd(rows.map((r) => ({ table, op: "upsert" as const, rowId: r.id, payload: r, ts: nowIso() })));
    notifySync();
  }
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const s = await db.settings.get(key);
  return (s?.value as T) ?? fallback;
}

export async function setSetting(key: string, value: unknown) {
  await db.settings.put({ key, value });
}

export async function clearAllData() {
  await db.transaction("rw", db.tables, async () => {
    for (const t of db.tables) await t.clear();
  });
}
