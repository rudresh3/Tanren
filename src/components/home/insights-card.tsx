"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ChevronRight, Dumbbell, Flame, Lightbulb, Scale, Utensils } from "lucide-react";
import { useChallengeAnalytics } from "@/lib/hooks/use-analytics";
import { computeStreaks, suggestTargetAdjustment, weeklyReview } from "@/lib/insights";
import { bmr } from "@/lib/calc/body";
import { cn } from "@/lib/utils";

/** Weekly review + streaks + adaptive-target hint, shown on Home once there are ≥ 3 days of data. */
export function InsightsCard({ className }: { className?: string }) {
  const a = useChallengeAnalytics();
  const data = useMemo(() => {
    if (!a || a.days.length < 3) return null;
    return {
      review: weeklyReview(a.days, a.weights, a.goals, a.profile),
      streaks: computeStreaks(a.days, a.goals),
      suggestion: suggestTargetAdjustment(a.days, a.goals, bmr(a.lastWeight, a.profile.heightCm, a.profile.age, a.profile.gender)),
    };
  }, [a]);

  if (!data) return null;
  const { review, streaks, suggestion } = data;

  return (
    <section className={cn("card p-5", className)}>
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-medium uppercase tracking-wide text-muted">This week</p>
        <Link href="/progress/analytics" className="-my-2 -mr-2 flex items-center px-2 py-2.5 text-[12.5px] font-semibold text-accent">
          Analytics <ChevronRight className="size-4" />
        </Link>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        <Streak icon={<Utensils className="size-4" />} label="Logging" n={streaks.logging} />
        <Streak icon={<Flame className="size-4" />} label="Protein" n={streaks.protein} />
        <Streak icon={<Dumbbell className="size-4" />} label="Workouts" n={streaks.workouts} />
        <Streak icon={<Scale className="size-4" />} label="Weigh-ins" n={streaks.weighIns} />
      </div>
      {review.messages.length ? (
        <ul className="mt-4 grid gap-2">
          {review.messages.slice(0, 3).map((m) => (
            <li key={m} className="flex gap-2 text-[13px] leading-snug text-muted">
              <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent" />
              {m}
            </li>
          ))}
        </ul>
      ) : null}
      {suggestion.action !== "hold" ? (
        <Link href="/more/targets" className="mt-4 flex items-start gap-3 rounded-[14px] bg-accent-soft px-3.5 py-3 text-[13px] leading-snug">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-accent" />
          <span>
            <span className="font-semibold text-accent">
              Suggestion: {suggestion.action === "decrease" ? "−" : "+"}
              {Math.abs(suggestion.deltaKcal)} kcal/day
            </span>{" "}
            <span className="text-muted">{suggestion.reason} Review in Targets.</span>
          </span>
        </Link>
      ) : suggestion.confidence === "high" ? (
        <p className="mt-4 rounded-[14px] bg-elevated px-3.5 py-2.5 text-[12.5px] text-muted">
          <Lightbulb className="mr-1.5 inline size-3.5 text-accent" />
          {suggestion.reason}
        </p>
      ) : null}
    </section>
  );
}

function Streak({ icon, label, n }: { icon: React.ReactNode; label: string; n: number }) {
  return (
    <div className="rounded-[12px] bg-elevated px-2 py-2.5 text-center">
      <div className={cn("mx-auto grid size-7 place-items-center rounded-full", n > 0 ? "bg-accent text-black" : "bg-card text-muted-2")}>{icon}</div>
      <p className="mt-1.5 text-[17px] font-bold leading-none tabular">{n}</p>
      <p className="text-[10px] text-muted">{label}</p>
    </div>
  );
}
