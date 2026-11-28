"use client";

import { useEffect, useRef } from "react";
import { db } from "@/lib/db";
import { put } from "@/lib/db/repo";
import { useDayStatus } from "@/lib/hooks/use-day-status";
import { useHabits, useHabitLogs, useToday } from "@/lib/hooks/use-data";
import { autoHabitValue } from "@/lib/habits/auto";
import type { HabitLog } from "@/lib/types";

/**
 * Persists automatic habit results for today as habit_logs so weekly/monthly
 * history is available even if the Habits screen is never opened.
 */
export function HabitAutoSync() {
  const today = useToday();
  const status = useDayStatus(today);
  const habits = useHabits();
  const logs = useHabitLogs(today);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!status.profile) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      for (const h of habits) {
        const v = autoHabitValue(h.autoKey, status);
        if (v === null) continue;
        const existing = logs.find((l) => l.habitId === h.id);
        if (existing?.completed === v) continue;
        const row = existing ?? (await db.habit_logs.where("[date+habitId]").equals([today, h.id]).first());
        if (row?.completed === v) continue;
        await put<HabitLog>("habit_logs", { id: row?.id, createdAt: row?.createdAt, date: today, habitId: h.id, completed: v });
      }
    }, 800);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [status, habits, logs, today]);

  return null;
}
