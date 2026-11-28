"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, Dumbbell, HeartPulse, Trophy } from "lucide-react";
import { cardioLabel } from "@/lib/workout/cardio";
import { Page } from "@/components/ui/page";
import { Card, EmptyState, SectionTitle } from "@/components/ui/card";
import { BarsChart } from "@/components/charts/lazy";
import { db } from "@/lib/db";
import { useExercises } from "@/lib/hooks/use-data";
import { e1rm } from "@/lib/workout/actions";
import { prettyDate, weekStartKey, shiftDateKey, fromDateKey } from "@/lib/dates";
import { cn, formatDuration, formatNumber } from "@/lib/utils";
import { MUSCLE_GROUP_LABELS } from "@/lib/data/exercises";
import type { MuscleGroup } from "@/lib/types";
import { Bar } from "@/components/ui/progress";

export function History() {
  const router = useRouter();
  const sessions = useLiveQuery(() => db.workout_sessions.orderBy("date").reverse().toArray(), []) ?? [];
  const sets = useLiveQuery(() => db.workout_sets.filter((s) => s.completed).toArray(), []) ?? [];
  const exercises = useExercises();
  const exById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const cardio = useLiveQuery(() => db.cardio_logs.orderBy("date").reverse().toArray(), []) ?? [];

  const setsBySession = useMemo(() => {
    const m = new Map<string, typeof sets>();
    for (const s of sets) m.set(s.sessionId, [...(m.get(s.sessionId) ?? []), s]);
    return m;
  }, [sets]);

  // weekly volume for last 8 weeks
  const weekly = useMemo(() => {
    const thisWeek = weekStartKey();
    const weeks = Array.from({ length: 8 }, (_, i) => shiftDateKey(thisWeek, -7 * (7 - i)));
    return weeks.map((w) => {
      const end = shiftDateKey(w, 6);
      const inWeek = sets.filter((s) => s.date >= w && s.date <= end);
      const sessionsInWeek = sessions.filter((s) => s.completed && s.date >= w && s.date <= end).length;
      return { label: fromDateKey(w).toLocaleDateString("en-IN", { day: "numeric", month: "short" }), volume: Math.round(inWeek.reduce((a, s) => a + s.reps * s.weightKg, 0)), sessions: sessionsInWeek };
    });
  }, [sets, sessions]);

  // Hard sets per muscle group this week (primary = 1 set, secondary = 0.5). Guideline: 10–20 sets/week.
  const muscleVolume = useMemo(() => {
    const start = weekStartKey();
    const end = shiftDateKey(start, 6);
    const counts = new Map<MuscleGroup, number>();
    for (const s of sets) {
      if (s.date < start || s.date > end) continue;
      const ex = exById.get(s.exerciseId);
      if (!ex || ex.muscleGroup === "cardio") continue;
      counts.set(ex.muscleGroup, (counts.get(ex.muscleGroup) ?? 0) + 1);
      for (const sec of ex.secondary ?? []) counts.set(sec, (counts.get(sec) ?? 0) + 0.5);
    }
    return [...counts.entries()].map(([g, n]) => ({ group: g, sets: Math.round(n) })).sort((a, b) => b.sets - a.sets);
  }, [sets, exById]);

  // PRs: best e1RM per exercise
  const prs = useMemo(() => {
    const best = new Map<string, (typeof sets)[number]>();
    for (const s of sets) {
      if (s.weightKg <= 0) continue;
      const b = best.get(s.exerciseId);
      if (!b || e1rm(s.weightKg, s.reps) > e1rm(b.weightKg, b.reps)) best.set(s.exerciseId, s);
    }
    return [...best.entries()]
      .map(([exId, s]) => ({ exercise: exById.get(exId), set: s }))
      .filter((p) => p.exercise)
      .sort((a, b) => e1rm(b.set.weightKg, b.set.reps) - e1rm(a.set.weightKg, a.set.reps))
      .slice(0, 8);
  }, [sets, exById]);

  return (
    <Page title="History" subtitle="Sessions, volume & records" back="/workout">
      <div className="grid gap-3">
        <Card className="p-4">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Weekly volume (kg)</p>
          <BarsChart data={weekly} series={[{ key: "volume", name: "Volume", color: "var(--color-accent)" }]} height={160} formatter={(v) => `${formatNumber(v)} kg`} />
        </Card>
        <Card className="p-4">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Workouts per week</p>
          <BarsChart data={weekly} series={[{ key: "sessions", name: "Sessions", color: "var(--color-info)" }]} height={120} />
        </Card>

        {muscleVolume.length ? (
          <section>
            <SectionTitle>Sets per muscle · this week</SectionTitle>
            <Card className="grid gap-2.5 p-4">
              {muscleVolume.map((m) => {
                const low = m.sets < 10;
                const high = m.sets > 20;
                return (
                  <div key={m.group}>
                    <div className="mb-1 flex items-baseline justify-between text-[13px]">
                      <span className="font-medium">{MUSCLE_GROUP_LABELS[m.group]}</span>
                      <span className={cn("tabular", low ? "text-muted" : high ? "text-warn" : "text-accent")}>
                        {m.sets} sets{low ? " · below 10" : high ? " · above 20" : ""}
                      </span>
                    </div>
                    <Bar value={(m.sets / 20) * 100} color={high ? "var(--color-warn)" : low ? "#5f5f66" : "var(--color-accent)"} height={5} />
                  </div>
                );
              })}
              <p className="text-[11.5px] text-muted-2">Secondary muscles count half a set. 10–20 hard sets per muscle per week is the common evidence-based range; more isn&apos;t better in a deficit.</p>
            </Card>
          </section>
        ) : null}

        {prs.length ? (
          <section>
            <SectionTitle>Personal records</SectionTitle>
            <Card className="divide-y divide-line/70 p-0">
              {prs.map((p) => (
                <div key={p.exercise!.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Trophy className="size-4 shrink-0 text-accent" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-medium">{p.exercise!.name}</p>
                    <p className="text-[12px] text-muted">{prettyDate(p.set.date, true)}</p>
                  </div>
                  <div className="text-right tabular">
                    <p className="text-[15px] font-bold">
                      {p.set.weightKg} × {p.set.reps}
                    </p>
                    <p className="text-[11px] text-muted">e1RM {e1rm(p.set.weightKg, p.set.reps)} kg</p>
                  </div>
                </div>
              ))}
            </Card>
          </section>
        ) : null}

        {cardio.length ? (
          <section>
            <SectionTitle>Cardio</SectionTitle>
            <Card className="divide-y divide-line/70 p-0">
              {cardio.slice(0, 15).map((c) => (
                <div key={c.id} className="flex items-center gap-3 px-4 py-2.5">
                  <HeartPulse className="size-4 shrink-0 text-water" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-medium">{cardioLabel(c.kind)}</p>
                    <p className="text-[12px] text-muted">{prettyDate(c.date, true)}</p>
                  </div>
                  <p className="shrink-0 text-[12.5px] text-muted tabular">
                    {c.minutes} min{c.distanceKm ? ` · ${c.distanceKm} km` : ""} · ≈{c.kcal} kcal
                  </p>
                </div>
              ))}
            </Card>
          </section>
        ) : null}

        <section>
          <SectionTitle>Sessions</SectionTitle>
          {sessions.length ? (
            <Card className="divide-y divide-line/70 p-0">
              {sessions.map((s) => {
                const ss = setsBySession.get(s.id) ?? [];
                const vol = ss.reduce((a, x) => a + x.reps * x.weightKg, 0);
                const dur = s.endedAt ? Math.floor((new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) / 1000) : null;
                return (
                  <button key={s.id} onClick={() => router.push(`/workout/session/${s.id}`)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-elevated/60">
                    <div className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${s.completed ? "bg-accent-soft text-accent" : "bg-elevated text-muted"}`}>{s.completed ? <Check className="size-4" strokeWidth={3} /> : <Dumbbell className="size-4" />}</div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{s.title}</p>
                      <p className="text-[12px] text-muted">
                        {prettyDate(s.date, true)}
                        {!s.completed ? " · in progress" : ""}
                      </p>
                    </div>
                    <div className="text-right text-[12px] text-muted tabular">
                      <p className="text-[14px] font-semibold text-fg">{formatNumber(vol)} kg</p>
                      <p>
                        {ss.length} sets{dur ? ` · ${formatDuration(dur)}` : ""}
                      </p>
                    </div>
                  </button>
                );
              })}
            </Card>
          ) : (
            <EmptyState icon={<Dumbbell />} title="No sessions yet" description="Start today's workout from the Workout tab." />
          )}
        </section>
      </div>
    </Page>
  );
}
