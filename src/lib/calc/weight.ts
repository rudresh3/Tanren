import { addDays, differenceInCalendarDays } from "date-fns";
import type { WeightEntry } from "@/lib/types";
import { fromDateKey, lastNDays, shortDate, toDateKey } from "@/lib/dates";
import { average, round } from "@/lib/utils";

export interface WeightPoint {
  date: string;
  label: string;
  weight: number | null;
  avg7: number | null;
}

/** Trailing 7-day mean of the available entries ending on `date` (needs ≥2 points, else the day's own value). */
function rolling7(sorted: WeightEntry[], date: string, own: number | undefined): number | null {
  const from = toDateKey(addDays(fromDateKey(date), -6));
  const window = sorted.filter((e) => e.date >= from && e.date <= date).map((e) => e.weightKg);
  if (window.length >= 2) return round(average(window), 2);
  return own ?? null;
}

/** Daily series for the last `days` days with a 7-day rolling average (local dates). */
export function weightSeries(entries: WeightEntry[], days: number): WeightPoint[] {
  const byDate = new Map(entries.map((e) => [e.date, e.weightKg]));
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  return lastNDays(days).map((date) => ({
    date,
    label: shortDate(date),
    weight: byDate.get(date) ?? null,
    avg7: rolling7(sorted, date, byDate.get(date)),
  }));
}

/** Series for the whole challenge (from start date to today or the end, whichever is first). */
export function challengeSeries(entries: WeightEntry[], startDate: string, durationDays: number): WeightPoint[] {
  const byDate = new Map(entries.map((e) => [e.date, e.weightKg]));
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const start = fromDateKey(startDate);
  const elapsed = differenceInCalendarDays(new Date(), start) + 1;
  const n = Math.max(0, Math.min(durationDays, elapsed));
  const out: WeightPoint[] = [];
  for (let i = 0; i < n; i++) {
    const key = toDateKey(addDays(start, i));
    out.push({ date: key, label: `D${i + 1}`, weight: byDate.get(key) ?? null, avg7: rolling7(sorted, key, byDate.get(key)) });
  }
  return out;
}
