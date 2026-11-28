"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="max-w-sm">
        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-elevated text-warn">
          <AlertTriangle className="size-8" />
        </div>
        <h1 className="text-[22px] font-bold">Something went wrong</h1>
        <p className="mt-2 text-[14px] leading-snug text-muted">Your data is safe on this device. Try again, and if it keeps happening, export a backup from More → Data.</p>
        {error.digest ? <p className="mt-2 text-[11px] text-muted-2">Ref {error.digest}</p> : null}
        <div className="mt-6 flex justify-center gap-2">
          <button onClick={reset} className="inline-flex h-12 items-center gap-2 rounded-[14px] bg-accent px-5 font-semibold text-on-accent active:scale-95">
            <RotateCcw className="size-4" /> Try again
          </button>
          <a href="/home" className="inline-flex h-12 items-center rounded-[14px] bg-elevated px-5 font-semibold">
            Home
          </a>
        </div>
      </div>
    </div>
  );
}
