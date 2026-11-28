import Link from "next/link";
import { WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-elevated text-muted">
          <WifiOff className="size-8" />
        </div>
        <h1 className="text-[22px] font-bold">You&apos;re offline</h1>
        <p className="mt-2 text-[14px] text-muted">Your data lives on this device, so everything you&apos;ve opened before still works. This page hasn&apos;t been cached yet.</p>
        <Link href="/home" className="mt-6 inline-flex h-12 items-center rounded-[14px] bg-accent px-6 font-semibold text-black">
          Go to Home
        </Link>
      </div>
    </div>
  );
}
