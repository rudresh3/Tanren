"use client";

import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { useDailyLog, useDayMacros, useGoals, useProfile, useSessionsForDate, useTodaySplitDay } from "@/lib/hooks/use-data";
import { activityScore } from "@/lib/motivation";
import { finisherFor } from "@/lib/workout/load";
import { pct } from "@/lib/utils";

/**
 * One reactive snapshot of a day's adherence. Used by the dashboard, habit auto-checks,
 * analytics and the 100-day report so every screen agrees on the numbers.
 */
export function useDayStatus(date: string) {
  const profile = useProfile();
  const goals = useGoals();
  const macros = useDayMacros(date);
  const log = useDailyLog(date);
  const splitDay = useTodaySplitDay(date);
  const sessions = useSessionsForDate(date);
  const weight = useLiveQuery(() => db.weight_entries.where("date").equals(date).first(), [date]);
  const supplements = useLiveQuery(() => db.supplements.filter((s) => s.isActive).toArray(), []) ?? [];
  const suppLogs = useLiveQuery(() => db.supplement_logs.where("date").equals(date).toArray(), [date]) ?? [];
  const cardioLogs = useLiveQuery(() => db.cardio_logs.where("date").equals(date).toArray(), [date]) ?? [];

  return useMemo(() => {
    const finisher = finisherFor(splitDay);
    const cardioMin = cardioLogs.reduce((a, c) => a + c.minutes, 0);
    const calorieTarget = goals?.calorieTarget ?? 0;
    const proteinTarget = goals?.proteinG ?? 0;
    const caloriesLogged = macros.kcal > 0;
    // "Within target" = within ±10% of the calorie goal (or under it).
    const caloriesWithin = caloriesLogged && calorieTarget > 0 && macros.kcal <= calorieTarget * 1.1 && macros.kcal >= calorieTarget * 0.75;
    const workoutDone = sessions.some((s) => s.completed);
    const isRestDay = splitDay?.isRest ?? false;
    const waterPct = pct(log?.waterMl ?? 0, profile?.waterTargetMl ?? 1);
    const stepsPct = pct(log?.steps ?? 0, profile?.stepTarget ?? 1);
    const proteinPct = pct(macros.protein, proteinTarget);
    const caloriePct = pct(macros.kcal, calorieTarget);
    const supplementsDone = supplements.length > 0 && supplements.every((s) => suppLogs.some((l) => l.supplementId === s.id && l.taken));
    const score = activityScore({ proteinPct, caloriesWithin, caloriesLogged, waterPct, stepsPct, workoutDone, isRestDay, weightLogged: !!weight });
    return {
      profile,
      goals,
      macros,
      log,
      splitDay,
      sessions,
      weight,
      caloriesLogged,
      caloriesWithin,
      workoutDone,
      isRestDay,
      waterPct,
      stepsPct,
      proteinPct,
      caloriePct,
      proteinHit: proteinTarget > 0 && macros.protein >= proteinTarget,
      waterHit: waterPct >= 100,
      stepsHit: stepsPct >= 100,
      sleepHit: (log?.sleepHours ?? 0) >= 7,
      supplementsDone,
      score,
      remainingKcal: calorieTarget - macros.kcal,
      remainingProtein: proteinTarget - macros.protein,
      /** Cardio finisher planned for this day (from the split), if any. */
      cardioPlanned: finisher,
      cardioMin,
      cardioDone: cardioMin > 0,
      cardioLogs,
    };
  }, [profile, goals, macros, log, splitDay, sessions, weight, supplements, suppLogs, cardioLogs]);
}

export type DayStatusSnapshot = ReturnType<typeof useDayStatus>;
