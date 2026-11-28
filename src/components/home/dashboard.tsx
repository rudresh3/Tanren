"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ChevronRight, Droplets, Dumbbell, Flame, Footprints, Plus, Scale, Sparkles } from "lucide-react";
import { ProgressRing, Bar, MacroBar } from "@/components/ui/progress";
import { Card, SectionTitle, Skeleton } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { WeightSheet } from "@/components/sheets/weight-sheet";
import { DailyLogSheet, addWater, toggleMealDone } from "@/components/sheets/daily-log-sheet";
import { useMealSlots } from "@/lib/nutrition/slots";
import { InsightsCard } from "@/components/home/insights-card";
import { HabitsCard } from "@/components/home/habits-card";
import { HomeHeader } from "@/components/home/home-header";
import { useDayStatus } from "@/lib/hooks/use-day-status";
import { useMealEntries, useToday, useWeightStats } from "@/lib/hooks/use-data";
import { dayNumber } from "@/lib/dates";
import { dailyMessage } from "@/lib/motivation";
import { MEAL_TYPE_LABELS } from "@/lib/data/foods";
import { cn, clamp, formatMl, formatNumber } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import { toast } from "sonner";


export function Dashboard() {
  const today = useToday();
  const s = useDayStatus(today);
  const stats = useWeightStats();
  const entries = useMealEntries(today);
  const slots = useMealSlots();
  const router = useRouter();
  const [weightOpen, setWeightOpen] = useState(false);
  const [logOpen, setLogOpen] = useState<null | "water" | "steps">(null);

  const { profile, goals } = s;
  const day = profile ? dayNumber(profile.startDate) : 0;
  const total = profile?.durationDays ?? 100;
  const dayClamped = clamp(day, 0, total);
  const hour = new Date().getHours();

  const message = useMemo(
    () =>
      dailyMessage(today, {
        dayNumber: day,
        totalDays: total,
        proteinPct: s.proteinPct,
        caloriePct: s.caloriePct,
        workoutDone: s.workoutDone,
        isRestDay: s.isRestDay,
        weightLogged: !!s.weight,
        hour,
      }),
    [today, day, total, s.proteinPct, s.caloriePct, s.workoutDone, s.isRestDay, s.weight, hour]
  );

  if (!profile || !goals) {
    return (
      <div className="page-pad-bottom px-4 pt-14">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="mt-6 h-64" />
        <Skeleton className="mt-3 h-40" />
      </div>
    );
  }

  const weightProgressPct = stats && profile.startWeightKg !== profile.targetWeightKg ? clamp(((profile.startWeightKg - stats.currentWeight) / (profile.startWeightKg - profile.targetWeightKg)) * 100, 0, 100) : 0;

  return (
    <div className="page-pad-bottom min-h-dvh">
      <HomeHeader profile={profile} today={today} score={s.score.score} />

      <main className="grid gap-3 px-4 pt-3">
        {/* Hero: 100-day ring */}
        <section className="card relative overflow-hidden p-5 animate-fade-up">
          <div className="flex items-center gap-5">
            <ProgressRing value={(dayClamped / total) * 100} size={156} stroke={14}>
              <div className="text-center">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">Day</p>
                <p className="text-[40px] font-extrabold leading-none tracking-tight tabular">{Math.max(1, Math.min(day, total))}</p>
                <p className="mt-0.5 text-[12px] text-muted tabular">of {total}</p>
              </div>
            </ProgressRing>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-1.5 tabular">
                <span className="text-[26px] font-bold leading-none tracking-tight">{stats ? stats.currentWeight.toFixed(1) : profile.startWeightKg}</span>
                <span className="text-[13px] text-muted">kg</span>
                <ArrowRight className="mx-1 size-4 text-muted" />
                <span className="text-[26px] font-bold leading-none tracking-tight text-accent">{profile.targetWeightKg}</span>
                <span className="text-[13px] text-muted">kg</span>
              </div>
              <Bar value={weightProgressPct} className="mt-3" />
              <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
                <Mini label="Lost" value={stats ? `${stats.lost > 0 ? "−" : stats.lost < 0 ? "+" : ""}${Math.abs(stats.lost).toFixed(1)}` : "0.0"} unit="kg" accent={!!stats && stats.lost > 0} />
                <Mini label="To go" value={stats?.remaining !== null && stats?.remaining !== undefined ? Math.max(0, stats.remaining).toFixed(1) : "–"} unit="kg" />
                <Mini label="Start" value={profile.startWeightKg.toFixed(1)} unit="kg" />
                <Mini label="7-day avg" value={stats?.weeklyAvg ? stats.weeklyAvg.toFixed(1) : "–"} unit="kg" />
              </div>
            </div>
          </div>
          {day > total ? (
            <Link href="/progress/report" className="mt-4 flex items-center justify-between rounded-[14px] bg-accent-soft px-4 py-3 text-[14px] font-semibold text-accent">
              Challenge complete — view your report <ChevronRight className="size-4" />
            </Link>
          ) : null}
        </section>

        {/* Message */}
        <section className="flex items-start gap-3 px-1 py-1 animate-fade-up" style={{ animationDelay: "40ms" }}>
          <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" />
          <p className="text-[14px] leading-snug text-muted">{message}</p>
        </section>

        {/* Calories & macros */}
        <section className="card p-5 animate-fade-up" style={{ animationDelay: "80ms" }} onClick={() => router.push("/nutrition")}>
          <div className="flex items-center gap-5">
            <ProgressRing value={s.caloriePct} size={120} stroke={11} color={s.remainingKcal < 0 ? "var(--color-warn)" : "var(--color-accent)"}>
              <div className="text-center">
                <p className="text-[24px] font-bold leading-none tabular">{formatNumber(Math.abs(s.remainingKcal))}</p>
                <p className="mt-0.5 text-[10.5px] font-medium uppercase tracking-wide text-muted">{s.remainingKcal >= 0 ? "left" : "over"}</p>
              </div>
            </ProgressRing>
            <div className="flex-1">
              <div className="flex items-baseline justify-between">
                <span className="text-[13px] text-muted">Eaten</span>
                <span className="text-[15px] font-semibold tabular">
                  {formatNumber(s.macros.kcal)} <span className="text-[12px] font-normal text-muted">/ {formatNumber(goals.calorieTarget)} kcal</span>
                </span>
              </div>
              <div className="mt-3 grid gap-2.5">
                <MacroBar label="Protein" value={s.macros.protein} target={goals.proteinG} color="var(--color-protein)" />
                <MacroBar label="Carbs" value={s.macros.carbs} target={goals.carbsG} color="var(--color-carbs)" />
                <MacroBar label="Fat" value={s.macros.fat} target={goals.fatG} color="var(--color-fat)" />
                <MacroBar label="Fibre" value={s.macros.fibre} target={goals.fibreG} color="var(--color-fibre)" />
              </div>
            </div>
          </div>
          {s.remainingProtein > 0 ? (
            <p className="mt-4 rounded-[12px] bg-elevated px-3 py-2 text-[12.5px] text-muted">
              <span className="font-semibold text-fg">{Math.round(s.remainingProtein)} g protein</span> still to go today. Tap for suggestions.
            </p>
          ) : (
            <p className="mt-4 rounded-[12px] bg-accent-soft px-3 py-2 text-[12.5px] font-medium text-accent">Protein target reached 🎯</p>
          )}
        </section>

        {/* Water, steps, weight quick tiles */}
        <section className="grid grid-cols-3 gap-3 animate-fade-up" style={{ animationDelay: "120ms" }}>
          <Tile
            icon={<Droplets className="size-[18px]" />}
            color="var(--color-water)"
            label="Water"
            value={formatMl(s.log?.waterMl ?? 0)}
            sub={`of ${formatMl(profile.waterTargetMl)}`}
            pct={s.waterPct}
            onClick={() => setLogOpen("water")}
            action={
              <button
                className="grid size-8 place-items-center rounded-full bg-water/15 text-water active:scale-90"
                aria-label="Add 250 ml"
                onClick={async (e) => {
                  e.stopPropagation();
                  haptic("medium");
                  await addWater(today, 250);
                  toast.success("+250 ml water", { duration: 1200 });
                }}
              >
                <Plus className="size-4" />
              </button>
            }
          />
          <Tile icon={<Footprints className="size-[18px]" />} color="var(--color-accent)" label="Steps" value={formatNumber(s.log?.steps ?? 0)} sub={`of ${formatNumber(profile.stepTarget)}`} pct={s.stepsPct} onClick={() => setLogOpen("steps")} />
          <Tile
            icon={<Scale className="size-[18px]" />}
            color="var(--color-fibre)"
            label="Weigh-in"
            value={s.weight ? `${s.weight.weightKg.toFixed(1)}` : "–"}
            sub={s.weight ? "logged today" : "not yet"}
            pct={s.weight ? 100 : 0}
            onClick={() => setWeightOpen(true)}
          />
        </section>

        {/* Workout */}
        <section className="card p-5 animate-fade-up" style={{ animationDelay: "160ms" }} onClick={() => router.push("/workout")}>
          <div className="flex items-center gap-4">
            <div className={cn("grid size-12 shrink-0 place-items-center rounded-[14px]", s.workoutDone ? "bg-accent text-black" : "bg-elevated text-fg")}>
              {s.workoutDone ? <Check className="size-6" strokeWidth={3} /> : <Dumbbell className="size-6" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Today&apos;s workout</p>
              <p className="truncate text-[17px] font-bold">{s.splitDay?.title ?? "No split set"}</p>
              <p className="text-[12.5px] text-muted">
                {s.isRestDay ? "Rest & recover" : s.workoutDone ? (s.cardioPlanned && !s.cardioDone ? "Completed · cardio finisher pending" : "Completed") : s.sessions.length ? "In progress" : `${s.splitDay?.exerciseIds.length ?? 0} exercises planned${s.cardioPlanned ? ` + ${s.cardioPlanned.minutes} min cardio` : ""}`}
              </p>
            </div>
            <ChevronRight className="size-5 text-muted-2" />
          </div>
        </section>

        {/* Activity score */}
        <section className="card p-5 animate-fade-up" style={{ animationDelay: "200ms" }}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Daily activity score</p>
              <p className="mt-1 text-[32px] font-extrabold leading-none tabular">
                {s.score.score}
                <span className="text-[15px] font-medium text-muted">/100</span>
              </p>
            </div>
            <Flame className={cn("size-7", s.score.score >= 70 ? "text-accent" : "text-muted-2")} />
          </div>
          <div className="mt-4 grid grid-cols-6 gap-1.5">
            {s.score.parts.map((p) => (
              <div key={p.label} className="text-center">
                <Bar value={(p.earned / p.max) * 100} height={4} />
                <p className="mt-1 truncate text-[10px] text-muted">{p.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Today's habits — auto ticks + manual toggles, same as More → Habits */}
        <HabitsCard date={today} status={s} className="animate-fade-up" style={{ animationDelay: "220ms" }} />

        {/* Weekly insights, streaks & adaptive suggestion */}
        <InsightsCard className="animate-fade-up" />

        {/* Today's meals */}
        <section className="animate-fade-up" style={{ animationDelay: "240ms" }}>
          <SectionTitle
            action={
              <Link href="/nutrition" className="-my-2 -mr-2 px-2 py-2.5 text-[13px] font-semibold text-accent">
                Open planner
              </Link>
            }
          >
            Today&apos;s meals
          </SectionTitle>
          <Card className="divide-y divide-line/70 p-0">
            {slots.map((mt) => {
              const items = entries.filter((e) => e.mealType === mt);
              const kcal = items.reduce((a, e) => a + e.kcal, 0);
              const protein = items.reduce((a, e) => a + e.protein, 0);
              const eaten = s.log?.mealsDone?.includes(mt) ?? false;
              return (
                <Link key={mt} href={`/nutrition?meal=${mt}`} className="flex items-center gap-3 px-4 py-3 active:bg-elevated/60">
                  <button
                    onClick={async (e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const now = await toggleMealDone(today, mt);
                      haptic(now ? "success" : "light");
                    }}
                    className={cn("grid size-7 shrink-0 place-items-center rounded-full border-2 transition-all active:scale-90", eaten ? "border-accent bg-accent text-on-accent" : "border-muted-2 text-transparent")}
                    aria-label={eaten ? `${MEAL_TYPE_LABELS[mt]} eaten` : `Mark ${MEAL_TYPE_LABELS[mt]} eaten`}
                    aria-pressed={eaten}
                  >
                    <Check className="size-4" strokeWidth={3} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between">
                      <p className="text-[15px] font-semibold">{MEAL_TYPE_LABELS[mt]}</p>
                      {items.length ? (
                        <p className="text-[13px] text-muted tabular">
                          {Math.round(kcal)} kcal · <span className="text-protein">{Math.round(protein)}g P</span>
                        </p>
                      ) : null}
                    </div>
                    <p className="truncate text-[12.5px] text-muted">{items.length ? items.map((i) => i.name).join(", ") : "Nothing logged yet"}</p>
                  </div>
                  {items.length ? <ChevronRight className="size-4 text-muted-2" /> : <Plus className="size-4 text-accent" />}
                </Link>
              );
            })}
          </Card>
        </section>

        <div className="pt-1">
          <Button block size="lg" variant="secondary" onClick={() => router.push("/nutrition?action=add")}>
            <Plus /> Log food
          </Button>
        </div>
      </main>

      <WeightSheet open={weightOpen} onOpenChange={setWeightOpen} date={today} existing={s.weight ?? undefined} />
      <DailyLogSheet open={logOpen !== null} onOpenChange={(o) => !o && setLogOpen(null)} date={today} focus={logOpen ?? "water"} />
    </div>
  );
}

function Mini({ label, value, unit, accent }: { label: string; value: string; unit?: string; accent?: boolean }) {
  return (
    <div>
      <p className="text-[10.5px] font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className={cn("text-[15px] font-bold tabular", accent && "text-accent")}>
        {value}
        {unit ? <span className="ml-0.5 text-[11px] font-medium text-muted">{unit}</span> : null}
      </p>
    </div>
  );
}

function Tile({ icon, color, label, value, sub, pct, onClick, action }: { icon: React.ReactNode; color: string; label: string; value: string; sub: string; pct: number; onClick: () => void; action?: React.ReactNode }) {
  return (
    <Card className="flex flex-col p-3.5" onClick={onClick}>
      <div className="flex items-center justify-between">
        <span style={{ color }}>{icon}</span>
        {action}
      </div>
      <p className="mt-3 text-[10.5px] font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="truncate text-[17px] font-bold tabular">{value}</p>
      <p className="truncate text-[11px] text-muted">{sub}</p>
      <Bar value={pct} color={color} height={4} className="mt-2.5" />
    </Card>
  );
}
