"use client";

import { useMemo } from "react";
import { Page } from "@/components/ui/page";
import { Card, SectionTitle, EmptyState } from "@/components/ui/card";
import { ProgressRing } from "@/components/ui/progress";
import { BarsChart, Legend, TrendChart } from "@/components/charts/lazy";
import { useChallengeAnalytics } from "@/lib/hooks/use-analytics";
import { challengeSeries } from "@/lib/calc/weight";
import { monthLabel } from "@/lib/dates";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import { BarChart3 } from "lucide-react";
import { correlations } from "@/lib/insights";

const WEIGHT_SERIES = [
  { key: "weight", name: "Daily", color: "#5f5f66", dot: true },
  { key: "avg7", name: "7-day average", color: "var(--color-accent)" },
];

export function Analytics() {
  const a = useChallengeAnalytics();
  const weightData = useMemo(() => (a ? challengeSeries(a.weights, a.profile.startDate, a.profile.durationDays) : []), [a]);
  const corr = useMemo(() => (a ? correlations(a.days, a.goals) : []), [a]);

  if (!a) return <Page title="Analytics" back="/progress">{null}</Page>;
  if (!a.days.length)
    return (
      <Page title="Analytics" back="/progress">
        <EmptyState icon={<BarChart3 />} title="Your challenge starts soon" description="Analytics appear once the start date arrives and you begin logging." />
      </Page>
    );

  const kcalData = a.days.map((d) => ({ label: `D${d.dayNumber}`, kcal: d.logged ? d.kcal : null }));
  const proteinData = a.days.map((d) => ({ label: `D${d.dayNumber}`, protein: d.logged ? d.protein : null }));
  const workoutData = a.weeks.map((w) => ({ label: w.label, workouts: w.workouts, planned: w.planned }));
  const cardioData = a.weeks.map((w) => ({ label: w.label, cardioMin: w.cardioMin }));
  const spendData = a.spendByMonth.map((m) => ({ label: monthLabel(m.month).slice(0, 3), spend: m.spend }));
  const { currency } = a.profile;

  return (
    <Page title="Analytics" subtitle={`Day ${a.days.length} of ${a.profile.durationDays}`} back="/progress">
      <div className="grid gap-3">
        <Card className="grid grid-cols-4 gap-2 p-4">
          <Ring label="Calories" value={a.calorieAdherence} color="var(--color-accent)" />
          <Ring label="Protein" value={a.proteinAdherence} color="var(--color-protein)" />
          <Ring label="Workouts" value={a.workoutConsistency} color="var(--color-info)" />
          <Ring label="Cardio" value={a.cardioAdherence} color="var(--color-water)" />
          <p className="col-span-4 mt-1 text-center text-[11.5px] text-muted-2">
            Adherence over {a.loggedDays} logged days · calories count when within 75–110% of target · protein when ≥ 90% · cardio = finishers done after sessions · habits {a.habitRate}%
          </p>
        </Card>

        <SectionTitle>Weight trend</SectionTitle>
        <Card className="p-4">
          {a.weights.length >= 2 ? (
            <>
              <TrendChart data={weightData} series={WEIGHT_SERIES} height={190} yDomain={["dataMin - 1", "dataMax + 1"]} reference={{ value: a.profile.targetWeightKg, label: "Target" }} formatter={(v) => `${v.toFixed(1)} kg`} />
              <Legend series={WEIGHT_SERIES} />
            </>
          ) : (
            <p className="py-6 text-center text-[13px] text-muted">Log more weigh-ins to see a trend.</p>
          )}
        </Card>

        <SectionTitle>Calories per day</SectionTitle>
        <Card className="p-4">
          <p className="mb-1 text-[12px] text-muted">
            Average <span className="font-semibold text-fg tabular">{formatNumber(a.avgKcal)}</span> kcal vs target {formatNumber(a.goals.calorieTarget)}
          </p>
          <BarsChart data={kcalData} series={[{ key: "kcal", name: "Calories", color: "var(--color-accent)" }]} height={170} reference={{ value: a.goals.calorieTarget, label: "Target" }} formatter={(v) => `${formatNumber(v)} kcal`} />
        </Card>

        <SectionTitle>Protein per day</SectionTitle>
        <Card className="p-4">
          <p className="mb-1 text-[12px] text-muted">
            Average <span className="font-semibold text-fg tabular">{a.avgProtein}</span> g vs target {a.goals.proteinG} g
          </p>
          <BarsChart data={proteinData} series={[{ key: "protein", name: "Protein", color: "var(--color-protein)" }]} height={170} reference={{ value: a.goals.proteinG, label: "Target" }} formatter={(v) => `${v} g`} />
        </Card>

        <SectionTitle>Workout frequency</SectionTitle>
        <Card className="p-4">
          <p className="mb-1 text-[12px] text-muted">
            <span className="font-semibold text-fg tabular">{a.workoutsDone}</span> sessions completed of {a.trainingDaysPlanned} planned training days
          </p>
          <BarsChart data={workoutData} series={[{ key: "planned", name: "Planned", color: "#3a3a40" }, { key: "workouts", name: "Completed", color: "var(--color-info)" }]} height={150} />
          <Legend series={[{ key: "planned", name: "Planned", color: "#3a3a40" }, { key: "workouts", name: "Completed", color: "var(--color-info)" }]} />
        </Card>

        <SectionTitle>Cardio finisher</SectionTitle>
        <Card className="p-4">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[12px] text-muted">
              <span className="font-semibold text-fg tabular">{a.finishersDone}</span> of {a.finisherSessions} sessions finished with cardio
              {a.finishersMissed ? <span className="text-warn"> · {a.finishersMissed} missed</span> : null}
            </p>
            <p className="shrink-0 text-[12px] text-muted">
              <span className="font-semibold text-fg tabular">{formatNumber(a.cardioMinutesTotal)}</span> min total
            </p>
          </div>
          {a.cardioMinutesTotal > 0 ? (
            <BarsChart data={cardioData} series={[{ key: "cardioMin", name: "Cardio minutes", color: "var(--color-water)" }]} height={130} formatter={(v) => `${v} min`} />
          ) : (
            <p className="py-4 text-center text-[13px] text-muted">No cardio logged yet. The finisher card appears at the end of every strength session.</p>
          )}
        </Card>

        <SectionTitle>Monthly expenses</SectionTitle>
        <Card className="p-4">
          <p className="mb-1 text-[12px] text-muted">
            Total <span className="font-semibold text-fg tabular">{formatCurrency(a.totalSpend, currency)}</span> on groceries since day 1
          </p>
          {spendData.length ? <BarsChart data={spendData} series={[{ key: "spend", name: "Spend", color: "var(--color-warn)" }]} height={140} formatter={(v) => formatCurrency(v, currency)} /> : <p className="py-4 text-center text-[13px] text-muted">No purchases recorded yet.</p>}
        </Card>

        <SectionTitle>Patterns in your data</SectionTitle>
        {corr.length ? (
          <Card className="divide-y divide-line/70 p-0">
            {corr.map((c) => (
              <div key={c.id} className="px-4 py-3">
                <div className="flex items-center justify-between">
                  <p className="text-[14px] font-semibold">{c.title}</p>
                  <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide", c.strength === "strong" ? "bg-accent-soft text-accent" : c.strength === "moderate" ? "bg-info/15 text-info" : "bg-elevated text-muted")}>
                    {c.strength} · r {c.r > 0 ? "+" : ""}
                    {c.r}
                  </span>
                </div>
                <p className="mt-1 text-[13px] leading-snug text-muted">{c.sentence}</p>
              </div>
            ))}
            <p className="px-4 py-2.5 text-[11px] text-muted-2">Descriptive only — these are correlations in your logs, not causes. Needs 10+ days of each measure to appear.</p>
          </Card>
        ) : (
          <Card className="p-4 text-[13px] leading-snug text-muted">Patterns appear after about 10 days of logging food plus sleep, steps or water in the daily log. Nothing strong enough yet.</Card>
        )}

        {a.firstMeasurement && a.lastMeasurement ? (
          <>
            <SectionTitle>Body measurement changes</SectionTitle>
            <Card className="grid grid-cols-3 gap-y-4 p-4">
              {(
                [
                  ["waistCm", "Waist", "cm"],
                  ["chestCm", "Chest", "cm"],
                  ["armsCm", "Arms", "cm"],
                  ["thighsCm", "Thighs", "cm"],
                  ["hipsCm", "Hips", "cm"],
                  ["bodyFatPct", "Body fat", "%"],
                ] as const
              ).map(([k, l, u]) => {
                const f = a.firstMeasurement![k];
                const t = a.lastMeasurement![k];
                const delta = f != null && t != null ? (t as number) - (f as number) : null;
                return (
                  <div key={k}>
                    <p className="text-[11px] uppercase tracking-wide text-muted">{l}</p>
                    <p className="text-[18px] font-bold tabular">{delta === null ? "–" : `${delta > 0 ? "+" : ""}${delta.toFixed(1)}${u}`}</p>
                    <p className="text-[11px] text-muted tabular">
                      {f ?? "–"} → {t ?? "–"}
                    </p>
                  </div>
                );
              })}
            </Card>
          </>
        ) : null}
      </div>
    </Page>
  );
}

function Ring({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex flex-col items-center">
      <ProgressRing value={value} size={64} stroke={6} color={color}>
        <span className="text-[13px] font-bold tabular">{value}%</span>
      </ProgressRing>
      <p className="mt-1 text-[11px] text-muted">{label}</p>
    </div>
  );
}
