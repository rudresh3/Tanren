"use client";

import { useEffect, useState } from "react";
import { Cloud, CloudOff, Loader2, RefreshCw } from "lucide-react";
import { subscribeSync, syncNow, type SyncStatus } from "@/lib/sync/engine";
import { cn } from "@/lib/utils";

export function useSyncStatus() {
  const [status, setStatus] = useState<SyncStatus>("idle");
  const [info, setInfo] = useState<{ pending: number; lastSyncAt?: string | null }>({ pending: 0 });
  useEffect(() => subscribeSync((s, i) => { setStatus(s); if (i) setInfo(i); }), []);
  return { status, ...info };
}

export const SYNC_LABELS: Record<SyncStatus, string> = {
  idle: "Synced",
  syncing: "Syncing…",
  offline: "Offline — changes saved locally",
  error: "Sync error — will retry",
  signed_out: "Local only — sign in to sync",
  unconfigured: "Local only",
};

export function SyncBadge({ className }: { className?: string }) {
  const { status, pending, lastSyncAt } = useSyncStatus();
  const Icon = status === "syncing" ? Loader2 : status === "offline" || status === "error" ? CloudOff : Cloud;
  return (
    <button onClick={() => syncNow()} className={cn("flex items-center gap-2 rounded-full bg-card px-3 py-1.5 text-[12px] text-muted active:scale-95", className)}>
      <Icon className={cn("size-3.5", status === "syncing" && "animate-spin", status === "idle" && "text-accent")} />
      {SYNC_LABELS[status]}
      {pending ? <span className="rounded-full bg-elevated px-1.5 text-[10px] tabular">{pending}</span> : null}
      {status === "idle" && lastSyncAt ? <RefreshCw className="size-3 text-muted-2" /> : null}
    </button>
  );
}
