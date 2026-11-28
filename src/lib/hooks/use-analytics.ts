"use client";

import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { useGoals, useProfile } from "@/lib/hooks/use-data";
import { dayOfWeek, fromDateKey, monthKey, toDateKey, todayKey } from "@/lib/dates";
import { average, round } from "@/lib/utils";
import { finisherFor } from "@/lib/workout/load";
import { addDays, differenceInCalendarDays } from "date-fns";

export interface DayAgg {
  date: string;
  dayNumber: number;
  kcal: number;
  protein: number;
  logged: boolean;
  workout: boolean;
  restDay: boolean;
  weight: number | null;
  habitsDone: number;
  habitsTotal: number;
  sleepHours: number | null;
  steps: number | null;
  waterMl: number | null;
  cardioMin: number;
  /** The split plans a cardio finisher on this day. */
  cardioPlanned: boolean;
}

/** Aggregates every challenge day so far. Reactive — recomputes as data is logged. */
export function useChallengeAnalytics() {
  const profile = useProfile();
  const goals = useGoals();
  const start = profile?.startDate ?? todayKey();
  const today = todayKey();
  const entries = useLiveQuery(() => db.meal_entries.where("date").between(start, today, true, true).toArray(), [start, today]) ?? [];
  const sessions = useLiveQuery(() => db.workout_sessions.where("date").between(start, today, true, true).and((s) => s.completed).toArray(), [start, today]) ?? [];
  const weights = useLiveQuery(() => db.weight_entries.where("date").between(start, today, true, true).toArray(), [start, today]) ?? [];
  const habitLogs = useLiveQuery(() => db.habit_logs.where("date").between(start, today, true, true).toArray(), [start, today]) ?? [];
  const habits = useLiveQuery(() => db.habits.filter((h) => h.isActive).toArray(), []) ?? [];
  const purchases = useLiveQuery(() => db.grocery_purchases.where("date").between(start, today, true, true).toArray(), [start, today]) ?? [];
  const measurements = useLiveQuery(() => db.body_measurements.orderBy("date").toArray(), []) ?? [];
  const split = useLiveQuery(() => db.workout_splits.filter((s) => s.isActive).first(), []);
  const logs = useLiveQuery(() => db.daily_logs.where("date").between(start, today, true, true).toArray(), [start, today]) ?? [];
  const cardio = useLiveQuery(() => db.cardio_logs.where("date").between(start, today, true, true).toArray(), [start, today]) ?? [];

  return useMemo(() => {
    if (!profile || !goals) return null;
    const days: DayAgg[] = [];
    const startD = fromDateKey(start);
    const n = Math.max(0, Math.min(profile.durationDays, differenceInCalendarDays(fromDateKey(today), startD) + 1));
    for (let i = 0; i < n; i++) {
      const key = toDateKey(addDays(startD, i));
      const es = entries.filter((e) => e.date === key);
      const sd = split?.days.find((x) => x.day === dayOfWeek(key));
      const hl = habitLogs.filter((h) => h.date === key && h.completed).length;
      const log = logs.find((l) => l.date === key);
      days.push({
        sleepHours: log?.sleepHours ?? null,
        steps: log?.steps ?? null,
        waterMl: log?.waterMl ?? null,
        cardioMin: cardio.filter((c) => c.date === key).reduce((a, c) => a + c.minutes, 0),
        cardioPlanned: finisherFor(sd) !== null,
        date: key,
        dayNumber: i + 1,
        kcal: round(es.reduce((a, e) => a + e.kcal, 0)),
        protein: round(es.reduce((a, e) => a + e.protein, 0)),
        logged: es.length > 0,
        workout: sessions.some((s) => s.date === key),
        restDay: sd?.isRest ?? false,
        weight: weights.find((w) => w.date === key)?.weightKg ?? null,
        habitsDone: hl,
        habitsTotal: habits.length,
      });
    }
    const logged = days.filter((d) => d.logged);
    const calorieAdherence = logged.length ? round((logged.filter((d) => d.kcal >= goals.calorieTarget * 0.75 && d.kcal <= goals.calorieTarget * 1.1).length / logged.length) * 100) : 0;
    const proteinAdherence = logged.length ? round((logged.filter((d) => d.protein >= goals.proteinG * 0.9).length / logged.length) * 100) : 0;
    const trainingDays = days.filter((d) => !d.restDay && d.date < today);
    const workoutConsistency = trainingDays.length ? round((trainingDays.filter((d) => d.workout).length / trainingDays.length) * 100) : 0;
    const habitRate = days.length && habits.length ? round((days.reduce((a, d) => a + d.habitsDone, 0) / (days.length * habits.length)) * 100) : 0;
    const avgKcal = logged.length ? round(average(logged.map((d) => d.kcal))) : 0;
    const avgProtein = logged.length ? round(average(logged.map((d) => d.protein))) : 0;

    // cardio finisher: sessions that were supposed to end with cardio
    const finisherDays = days.filter((d) => d.workout && d.cardioPlanned);
    const finishersDone = finisherDays.filter((d) => d.cardioMin > 0).length;
    const cardioAdherence = finisherDays.length ? round((finishersDone / finisherDays.length) * 100) : 0;
    const cardioMinutesTotal = days.reduce((a, d) => a + d.cardioMin, 0);

    // weekly workout + cardio counts
    const weeks: Array<{ label: string; workouts: number; planned: number; cardioMin: number }> = [];
    for (let i = 0; i < days.length; i += 7) {
      const chunk = days.slice(i, i + 7);
      weeks.push({ label: `W${weeks.length + 1}`, workouts: chunk.filter((d) => d.workout).length, planned: chunk.filter((d) => !d.restDay).length, cardioMin: chunk.reduce((a, d) => a + d.cardioMin, 0) });
    }
    // monthly spend
    const spendByMonth = new Map<string, number>();
    for (const p of purchases) spendByMonth.set(monthKey(p.date), (spendByMonth.get(monthKey(p.date)) ?? 0) + p.price);
    const totalSpend = round(purchases.reduce((a, p) => a + p.price, 0));

    const firstM = measurements.find((m) => m.date >= start) ?? measurements[0];
    const lastM = measurements[measurements.length - 1];

    const sortedW = [...weights].sort((a, b) => a.date.localeCompare(b.date));
    return {
      profile,
      goals,
      days,
      loggedDays: logged.length,
      calorieAdherence,
      proteinAdherence,
      workoutConsistency,
      workoutsDone: sessions.length,
      trainingDaysPlanned: trainingDays.length,
      finisherSessions: finisherDays.length,
      finishersDone,
      finishersMissed: finisherDays.length - finishersDone,
      cardioAdherence,
      cardioMinutesTotal,
      habitRate,
      avgKcal,
      avgProtein,
      weeks,
      spendByMonth: [...spendByMonth.entries()].sort().map(([m, v]) => ({ month: m, spend: round(v) })),
      totalSpend,
      firstMeasurement: firstM,
      lastMeasurement: firstM && lastM && firstM.id !== lastM.id ? lastM : undefined,
      firstWeight: sortedW[0]?.weightKg ?? profile.startWeightKg,
      lastWeight: sortedW[sortedW.length - 1]?.weightKg ?? profile.startWeightKg,
      weights: sortedW,
    };
  }, [profile, goals, entries, sessions, weights, habitLogs, habits, purchases, measurements, split, logs, cardio, start, today]);
}

export type ChallengeAnalytics = NonNullable<ReturnType<typeof useChallengeAnalytics>>;
