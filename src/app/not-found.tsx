import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <p className="stat-xl text-accent">404</p>
        <p className="mt-2 text-muted">That screen doesn&apos;t exist.</p>
        <Link href="/home" className="mt-6 inline-flex h-12 items-center rounded-[14px] bg-elevated px-6 font-semibold">
          Back to Home
        </Link>
      </div>
    </div>
  );
}
