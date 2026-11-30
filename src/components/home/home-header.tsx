"use client";

import { useMemo } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Flame, Settings2 } from "lucide-react";
import { ProgressRing } from "@/components/ui/progress";
import { useChallengeAnalytics } from "@/lib/hooks/use-analytics";
import { computeStreaks } from "@/lib/insights";
import { dayNumber, fromDateKey } from "@/lib/dates";
import type { Profile } from "@/lib/types";
import { cn, clamp } from "@/lib/utils";

/**
 * Home top section: avatar ringed by today's activity score, greeting, logging streak,
 * and the date with the challenge countdown. Deliberately minimal.
 */
export function HomeHeader({ profile, today, score }: { profile: Profile; today: string; score: number }) {
  const hour = new Date().getHours();
  const greeting = hour < 5 ? "Up late" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const day = dayNumber(profile.startDate);
  const total = profile.durationDays;
  const daysLeft = Math.max(0, total - Math.max(day, 0));
  const notStarted = day < 1;

  const analytics = useChallengeAnalytics();
  const streak = useMemo(() => (analytics ? computeStreaks(analytics.days, analytics.goals).logging : 0), [analytics]);
  const initial = profile.name.trim().slice(0, 1).toUpperCase() || "?";

  return (
    <header className="glass safe-top sticky top-0 z-30 overflow-hidden px-4 pb-2">
      {/* soft accent glow */}
      <div className="pointer-events-none absolute -left-24 -top-28 size-72 rounded-full bg-accent/[0.13] blur-3xl" />
      <div className="pointer-events-none absolute -right-20 -top-10 size-56 rounded-full bg-info/[0.08] blur-3xl" />

      {/* row 1: avatar, greeting, streak, settings */}
      <div className="relative flex items-center gap-3 px-1 pt-1 animate-fade-up">
        <Link href="/more/profile" className="relative shrink-0 active:scale-95" aria-label="Profile">
          <ProgressRing value={score} size={56} stroke={3.5} track="rgba(255,255,255,0.08)">
            <span className="grid size-[44px] place-items-center rounded-full bg-gradient-to-br from-accent to-accent-dim text-[19px] font-extrabold text-on-accent shadow-[0_6px_20px_rgba(198,255,69,0.25)]">{initial}</span>
          </ProgressRing>
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-muted">{greeting},</p>
          <h1 className="truncate text-[26px] font-extrabold leading-tight tracking-tight">{profile.name}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={cn("flex h-9 items-center gap-1 rounded-full px-3 text-[14px] font-bold tabular", streak > 0 ? "bg-warn/15 text-warn" : "bg-card text-muted")} title="Days in a row with food logged">
            <Flame className={cn("size-4", streak > 0 && "fill-warn")} />
            {streak}
          </span>
          <Link href="/more" className="grid size-9 place-items-center rounded-full bg-card text-muted active:scale-95" aria-label="Settings">
            <Settings2 className="size-[18px]" />
          </Link>
        </div>
      </div>

      {/* row 2: date + challenge countdown */}
      <div className="relative mt-3 flex items-center gap-2 px-1 text-[12.5px] animate-fade-up" style={{ animationDelay: "40ms" }}>
        <span className="font-semibold text-fg">{format(fromDateKey(today), "EEEE, d MMM")}</span>
        <span className="text-muted-2">•</span>
        {notStarted ? (
          <span className="text-muted">
            Starts in {1 - day} day{1 - day === 1 ? "" : "s"}
          </span>
        ) : day > total ? (
          <span className="font-semibold text-accent">Challenge complete</span>
        ) : (
          <>
            <span className="rounded-full bg-accent-soft px-2 py-0.5 font-bold text-accent tabular">
              Day {clamp(day, 1, total)}/{total}
            </span>
            <span className="text-muted tabular">{daysLeft} left</span>
          </>
        )}
      </div>
    </header>
  );
}
