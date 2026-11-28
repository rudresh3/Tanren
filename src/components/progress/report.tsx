"use client";

import { useMemo } from "react";
import { Award, Check, Lock, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Card, SectionTitle, Stat } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useChallengeAnalytics } from "@/lib/hooks/use-analytics";
import { average, cn, formatCurrency, round } from "@/lib/utils";
import { bmi } from "@/lib/calc/body";
import { prettyDate } from "@/lib/dates";

const MILESTONES = [7, 14, 30, 50, 75, 100];

export function Report() {
  const a = useChallengeAnalytics();

  const milestones = useMemo(() => {
    if (!a) return [];
    return MILESTONES.filter((m) => m <= a.profile.durationDays || m === 100).map((m) => {
      const day = a.days.find((d) => d.dayNumber === m);
      const reached = a.days.length >= m;
      // 7-day average weight around the milestone
      const idx = a.days.findIndex((d) => d.dayNumber === m);
      const window = idx >= 0 ? a.days.slice(Math.max(0, idx - 6), idx + 1).map((d) => d.weight).filter((w): w is number => w !== null) : [];
      const avg = window.length ? round(average(window), 1) : null;
      return { m, reached, date: day?.date, avg, change: avg !== null ? round(avg - a.firstWeight, 1) : null };
    });
  }, [a]);

  if (!a) return <Page title="Report" back="/progress">{null}</Page>;

  const { profile } = a;
  const complete = a.days.length >= profile.durationDays;
  const change = round(a.lastWeight - a.firstWeight, 1);
  const targetChange = round(profile.targetWeightKg - profile.startWeightKg, 1);
  const towardTarget = targetChange !== 0 ? Math.round((change / targetChange) * 100) : 0;

  const text = [
    `Tanren — ${complete ? "Final" : `Day ${a.days.length}`} report for ${profile.name}`,
    `Weight: ${a.firstWeight} kg → ${a.lastWeight} kg (${change > 0 ? "+" : ""}${change} kg; target ${profile.targetWeightKg} kg)`,
    `Calorie adherence ${a.calorieAdherence}% · Protein adherence ${a.proteinAdherence}% over ${a.loggedDays} logged days`,
    `Workouts: ${a.workoutsDone} completed / ${a.trainingDaysPlanned} planned (${a.workoutConsistency}%)`,
    `Habits: ${a.habitRate}% · Grocery spend ${formatCurrency(a.totalSpend, profile.currency)}`,
  ].join("\n");

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Tanren report", text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success("Report copied to clipboard");
      }
    } catch {
      /* cancelled */
    }
  };

  return (
    <Page
      title={complete ? "Transformation report" : "Progress report"}
      subtitle={complete ? `${profile.durationDays} days complete` : `Day ${a.days.length} of ${profile.durationDays}`}
      back="/progress"
      right={
        <Button size="icon" variant="secondary" onClick={share} aria-label="Share">
          <Share2 />
        </Button>
      }
    >
      <div className="grid gap-3">
        <Card className="p-5">
          <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Weight change</p>
          <p className={cn("stat-xl mt-1 tabular", change < 0 ? "text-accent" : "text-fg")}>
            {change > 0 ? "+" : ""}
            {change} <span className="text-[16px] font-medium text-muted">kg</span>
          </p>
          <p className="mt-1 text-[13px] text-muted tabular">
            {a.firstWeight} kg → {a.lastWeight} kg · {Math.max(0, Math.min(100, towardTarget))}% of the way to {profile.targetWeightKg} kg
          </p>
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line/70 pt-4">
            <Stat label="BMI" value={`${bmi(a.firstWeight, profile.heightCm)} → ${bmi(a.lastWeight, profile.heightCm)}`} />
            <Stat label="Days logged" value={a.loggedDays} sub={`of ${a.days.length}`} />
            <Stat label="Workouts" value={a.workoutsDone} sub={`${a.workoutConsistency}% consistency`} />
          </div>
        </Card>

        <Card className="grid grid-cols-2 gap-y-5 p-5">
          <Stat label="Calorie adherence" value={`${a.calorieAdherence}%`} sub={`avg ${a.avgKcal} kcal`} />
          <Stat label="Protein adherence" value={`${a.proteinAdherence}%`} sub={`avg ${a.avgProtein} g`} />
          <Stat label="Habit completion" value={`${a.habitRate}%`} />
          <Stat label="Grocery spend" value={formatCurrency(a.totalSpend, profile.currency)} sub={`budget ${formatCurrency(profile.weeklyBudget, profile.currency)}/wk`} />
        </Card>

        {a.firstMeasurement && a.lastMeasurement ? (
          <Card className="p-5">
            <p className="mb-3 text-[12px] font-medium uppercase tracking-wide text-muted">Measurements</p>
            <div className="grid grid-cols-3 gap-y-3">
              {(
                [
                  ["waistCm", "Waist"],
                  ["chestCm", "Chest"],
                  ["armsCm", "Arms"],
                  ["thighsCm", "Thighs"],
                  ["hipsCm", "Hips"],
                  ["bodyFatPct", "Body fat"],
                ] as const
              ).map(([k, l]) => {
                const f = a.firstMeasurement![k];
                const t = a.lastMeasurement![k];
                const d = f != null && t != null ? round((t as number) - (f as number), 1) : null;
                return (
                  <div key={k}>
                    <p className="text-[11px] uppercase tracking-wide text-muted">{l}</p>
                    <p className={cn("text-[17px] font-bold tabular", d !== null && d < 0 && "text-accent")}>{d === null ? "–" : `${d > 0 ? "+" : ""}${d}`}</p>
                  </div>
                );
              })}
            </div>
          </Card>
        ) : null}

        <SectionTitle>Milestones</SectionTitle>
        <Card className="divide-y divide-line/70 p-0">
          {milestones.map((ms) => (
            <div key={ms.m} className="flex items-center gap-3 px-4 py-3">
              <div className={cn("grid size-10 shrink-0 place-items-center rounded-full", ms.reached ? "bg-accent text-black" : "bg-elevated text-muted-2")}>{ms.reached ? <Check className="size-5" strokeWidth={3} /> : <Lock className="size-4" />}</div>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold">Day {ms.m}</p>
                <p className="text-[12px] text-muted">{ms.reached && ms.date ? prettyDate(ms.date, true) : `${ms.m - a.days.length} days away`}</p>
              </div>
              {ms.reached && ms.avg !== null ? (
                <div className="text-right tabular">
                  <p className="text-[15px] font-bold">{ms.avg} kg</p>
                  <p className={cn("text-[11px]", (ms.change ?? 0) < 0 ? "text-accent" : "text-muted")}>
                    {(ms.change ?? 0) > 0 ? "+" : ""}
                    {ms.change} kg · 7d avg
                  </p>
                </div>
              ) : null}
            </div>
          ))}
        </Card>

        <Card className="flex gap-3 p-4">
          <Award className="mt-0.5 size-5 shrink-0 text-accent" />
          <p className="text-[13px] leading-snug text-muted">
            {complete
              ? "You finished. Whatever the numbers say, 100 days of tracking is a rare level of consistency — carry the habits forward and set the next target from More → Challenge."
              : "This report updates daily. Results vary with sleep, stress, hormones and adherence; Tanren shows trends and never guarantees a specific weight outcome."}
          </p>
        </Card>
      </div>
    </Page>
  );
}
