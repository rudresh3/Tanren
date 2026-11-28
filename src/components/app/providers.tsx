"use client";

import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import { ensureSeeded } from "@/lib/db/seed";
import { startSyncEngine } from "@/lib/sync/engine";
import { cacheAllGifs } from "@/lib/hooks/use-media";

export function Providers({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let dispose = () => {};
    ensureSeeded()
      .catch((e) => console.error("seed failed", e))
      .finally(() => setReady(true));
    dispose = startSyncEngine();

    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((e) => console.warn("SW registration failed", e));
    }
    // Copy the bundled exercise GIFs into the offline cache once the app is idle (no network needed later).
    const t = setTimeout(() => {
      cacheAllGifs().catch(() => undefined);
    }, 4000);
    return () => {
      clearTimeout(t);
      dispose();
    };
  }, []);

  return (
    <>
      <div className={ready ? "animate-fade-in" : "opacity-0"}>{children}</div>
      {!ready ? (
        <div className="fixed inset-0 grid place-items-center bg-bg">
          <div className="size-10 animate-pulse rounded-full border-[5px] border-elevated border-t-accent" style={{ animation: "spin 0.9s linear infinite" }} />
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      ) : null}
      <Toaster
        position="top-center"
        theme="dark"
        offset="calc(env(safe-area-inset-top, 0px) + 12px)"
        toastOptions={{
          style: { background: "#232326", border: "1px solid #2c2c30", color: "#fff", borderRadius: 16, fontSize: 14 },
        }}
      />
    </>
  );
}
