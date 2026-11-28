"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

/**
 * Page scaffold with a sticky, blurred header (iOS large-title style) and safe-area padding.
 */
export function Page({
  title,
  subtitle,
  back,
  right,
  children,
  className,
  large = true,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  back?: boolean | string;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  large?: boolean;
}) {
  const router = useRouter();
  return (
    <div className={cn("page-pad-bottom min-h-dvh animate-fade-in", className)}>
      <header className="glass safe-top sticky top-0 z-30 px-4 pb-2">
        <div className="flex items-center gap-2">
          {back ? (
            <button
              onClick={() => {
                haptic("light");
                if (typeof back === "string") router.push(back);
                else router.back();
              }}
              className="-ml-2 grid size-9 place-items-center rounded-full text-accent active:bg-elevated"
              aria-label="Back"
            >
              <ChevronLeft className="size-6" />
            </button>
          ) : null}
          <div className="min-w-0 flex-1">
            {subtitle ? <p className="truncate text-[12px] font-medium uppercase tracking-wider text-muted">{subtitle}</p> : null}
            <h1 className={cn("truncate font-bold tracking-tight", large ? "text-[28px] leading-tight" : "text-[18px]")}>{title}</h1>
          </div>
          {right ? <div className="flex shrink-0 items-center gap-2">{right}</div> : null}
        </div>
      </header>
      <main className="px-4 pt-3">{children}</main>
    </div>
  );
}

export function Stack({ children, className, gap = 3 }: { children: React.ReactNode; className?: string; gap?: 2 | 3 | 4 | 5 }) {
  const g = { 2: "gap-2", 3: "gap-3", 4: "gap-4", 5: "gap-5" }[gap];
  return <div className={cn("flex flex-col", g, className)}>{children}</div>;
}
