"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { ListGroup, ListRow } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { db, SYNCED_TABLES } from "@/lib/db";
import { clearAllData } from "@/lib/db/repo";
import { ensureSeeded, seedDemoData } from "@/lib/db/seed";
import { useProfile } from "@/lib/hooks/use-data";
import { todayKey } from "@/lib/dates";

export function DataPage() {
  const router = useRouter();
  const profile = useProfile();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [busy, setBusy] = useState(false);

  const exportJson = async () => {
    setBusy(true);
    try {
      const out: Record<string, unknown[]> = {};
      for (const t of SYNCED_TABLES) out[t] = await (db[t] as unknown as { toArray: () => Promise<unknown[]> }).toArray();
      const blob = new Blob([JSON.stringify({ app: "cut100", version: 1, exportedAt: new Date().toISOString(), tables: out }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tanren-backup-${todayKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Backup downloaded (photos excluded)");
    } finally {
      setBusy(false);
    }
  };

  const importJson = async (file: File) => {
    setBusy(true);
    try {
      const parsed = JSON.parse(await file.text()) as { app?: string; tables?: Record<string, unknown[]> };
      // "cut100" is the app's original internal id, kept so older backups still import.
      if ((parsed.app !== "cut100" && parsed.app !== "tanren") || !parsed.tables) throw new Error("Not a Tanren backup");
      let n = 0;
      await db.transaction("rw", db.tables, async () => {
        for (const t of SYNCED_TABLES) {
          const rows = parsed.tables![t];
          if (Array.isArray(rows) && rows.length) {
            await (db[t] as unknown as { bulkPut: (r: unknown[]) => Promise<unknown> }).bulkPut(rows);
            n += rows.length;
          }
        }
      });
      toast.success(`Imported ${n} records`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="Data" back="/more">
      <div className="grid gap-4">
        <ListGroup title="Backup">
          <ListRow icon={<Download />} title="Export backup (JSON)" subtitle="All data except progress photos" onClick={exportJson} />
          <ListRow icon={<Upload />} title="Import backup" subtitle="Merges records by id" onClick={() => fileRef.current?.click()} />
        </ListGroup>
        <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importJson(f); e.target.value = ""; }} />

        <ListGroup title="Demo">
          <ListRow icon={<Sparkles />} title={profile?.demoMode ? "Demo mode is on" : "Load demo data"} subtitle="Replaces your data with 24 days of realistic sample history" onClick={() => setConfirmDemo(true)} />
        </ListGroup>

        <ListGroup title="Danger zone">
          <ListRow icon={<Trash2 />} title="Reset all data" subtitle="Deletes everything on this device" danger onClick={() => setConfirmReset(true)} />
        </ListGroup>
        <p className="px-1 text-[12px] text-muted-2">Resetting does not delete data already synced to your cloud account. Sign in afterwards to pull it back, or delete your account data from Supabase.</p>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset all data?"
        description="Profile, logs, photos and custom foods on this device will be permanently deleted."
        destructive
        confirmLabel="Reset"
        onConfirm={async () => {
          await clearAllData();
          await ensureSeeded();
          router.replace("/onboarding");
        }}
      />
      <ConfirmDialog
        open={confirmDemo}
        onOpenChange={setConfirmDemo}
        title="Load demo data?"
        description="Your current data on this device will be replaced with sample data."
        destructive
        confirmLabel="Load demo"
        onConfirm={async () => {
          await clearAllData();
          await seedDemoData();
          toast.success("Demo data loaded");
          router.replace("/home");
        }}
      />
      {busy ? <div className="fixed inset-0 z-50 grid place-items-center bg-black/40"><div className="size-8 animate-spin rounded-full border-4 border-elevated border-t-accent" /></div> : null}
    </Page>
  );
}
