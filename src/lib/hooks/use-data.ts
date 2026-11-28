"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db, GOALS_ID, PROFILE_ID } from "@/lib/db";
import type { Food, MealEntry, Macros } from "@/lib/types";
import { entriesToMacros } from "@/lib/calc/nutrition";
import { dayOfWeek, lastNDays, todayKey } from "@/lib/dates";
import { average, round } from "@/lib/utils";
import { useEffect, useMemo, useState } from "react";

/** `undefined` while loading, `null` when no profile exists yet. */
export function useProfile() {
  return useLiveQuery(() => db.profiles.get(PROFILE_ID).then((p) => p ?? null), []);
}

export function useGoals() {
  return useLiveQuery(() => db.fitness_goals.get(GOALS_ID).then((g) => g ?? null), []);
}

export function useFoods() {
  return useLiveQuery(() => db.foods.orderBy("name").toArray(), []) ?? [];
}

export function useFoodMap(): Map<string, Food> {
  const foods = useFoods();
  return useMemo(() => new Map(foods.map((f) => [f.id, f])), [foods]);
}

export function useMealEntries(date: string): MealEntry[] {
  return useLiveQuery(() => db.meal_entries.where("date").equals(date).toArray(), [date]) ?? [];
}

export function useDayMacros(date: string): Macros {
  const entries = useMealEntries(date);
  return useMemo(() => entriesToMacros(entries), [entries]);
}

export function useDailyLog(date: string) {
  return useLiveQuery(() => db.daily_logs.where("date").equals(date).first(), [date]);
}

export function useWeightEntries() {
  return useLiveQuery(() => db.weight_entries.orderBy("date").toArray(), []) ?? [];
}

/** Latest known weight on or before `date`. */
export function useLatestWeight(date: string = todayKey()) {
  return useLiveQuery(async () => {
    const all = await db.weight_entries.where("date").belowOrEqual(date).reverse().sortBy("date");
    return all[0];
  }, [date]);
}

export function useWeightStats() {
  const entries = useWeightEntries();
  const profile = useProfile();
  return useMemo(() => {
    if (!entries.length) return null;
    const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
    const latest = sorted[sorted.length - 1];
    const prev = sorted.length > 1 ? sorted[sorted.length - 2] : undefined;
    const start = profile?.startWeightKg ?? sorted[0].weightKg;
    const last7 = lastNDays(7);
    const last30 = lastNDays(30);
    const w7 = sorted.filter((e) => last7.includes(e.date)).map((e) => e.weightKg);
    const w30 = sorted.filter((e) => last30.includes(e.date)).map((e) => e.weightKg);
    const prev7 = lastNDays(14).slice(0, 7);
    const wPrev7 = sorted.filter((e) => prev7.includes(e.date)).map((e) => e.weightKg);
    const prev30 = lastNDays(60).slice(0, 30);
    const wPrev30 = sorted.filter((e) => prev30.includes(e.date)).map((e) => e.weightKg);
    const weeklyAvg = w7.length ? round(average(w7), 1) : null;
    return {
      latest,
      previous: prev,
      startWeight: start,
      currentWeight: latest.weightKg,
      lost: round(start - latest.weightKg, 1),
      remaining: profile ? round(latest.weightKg - profile.targetWeightKg, 1) : null,
      weeklyAvg,
      trend7: w7.length && wPrev7.length ? round(average(w7) - average(wPrev7), 1) : null,
      trend30: w30.length && wPrev30.length ? round(average(w30) - average(wPrev30), 1) : null,
      count: sorted.length,
    };
  }, [entries, profile]);
}

export function useActiveSplit() {
  return useLiveQuery(() => db.workout_splits.filter((s) => s.isActive).first(), []);
}

export function useTodaySplitDay(date: string = todayKey()) {
  const split = useActiveSplit();
  return split?.days.find((d) => d.day === dayOfWeek(date));
}

export function useSessionsForDate(date: string) {
  return useLiveQuery(() => db.workout_sessions.where("date").equals(date).toArray(), [date]) ?? [];
}

export function useExercises() {
  return useLiveQuery(() => db.exercises.orderBy("name").toArray(), []) ?? [];
}

export function useHabits() {
  return useLiveQuery(() => db.habits.orderBy("order").filter((h) => h.isActive).toArray(), []) ?? [];
}

export function useHabitLogs(date: string) {
  return useLiveQuery(() => db.habit_logs.where("date").equals(date).toArray(), [date]) ?? [];
}

export function useSupplements() {
  return useLiveQuery(() => db.supplements.filter((s) => s.isActive).toArray(), []) ?? [];
}

export function useSupplementLogs(date: string) {
  return useLiveQuery(() => db.supplement_logs.where("date").equals(date).toArray(), [date]) ?? [];
}

export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

/** Ticks once per minute so "today" rolls over without a reload. */
export function useToday(): string {
  const [key, setKey] = useState(todayKey());
  useEffect(() => {
    const i = setInterval(() => {
      const k = todayKey();
      setKey((prev) => (prev === k ? prev : k));
    }, 60_000);
    return () => clearInterval(i);
  }, []);
  return key;
}
