import {
  addDays,
  differenceInCalendarDays,
  format,
  isSameDay,
  parseISO,
  startOfWeek,
  subDays,
} from "date-fns";

/** Canonical date key used across the app: YYYY-MM-DD in local time. */
export type DateKey = string;

export function toDateKey(d: Date = new Date()): DateKey {
  return format(d, "yyyy-MM-dd");
}

export function fromDateKey(key: DateKey): Date {
  return parseISO(key);
}

export function todayKey(): DateKey {
  return toDateKey(new Date());
}

export function shiftDateKey(key: DateKey, days: number): DateKey {
  return toDateKey(addDays(fromDateKey(key), days));
}

export function lastNDays(n: number, end: Date = new Date()): DateKey[] {
  const out: DateKey[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(toDateKey(subDays(end, i)));
  return out;
}

export function dayNumber(startDate: DateKey, on: Date = new Date()): number {
  return differenceInCalendarDays(on, fromDateKey(startDate)) + 1;
}

export function isToday(key: DateKey) {
  return isSameDay(fromDateKey(key), new Date());
}

export function prettyDate(key: DateKey, withYear = false): string {
  const d = fromDateKey(key);
  if (isSameDay(d, new Date())) return "Today";
  if (isSameDay(d, subDays(new Date(), 1))) return "Yesterday";
  if (isSameDay(d, addDays(new Date(), 1))) return "Tomorrow";
  return format(d, withYear ? "EEE, d MMM yyyy" : "EEE, d MMM");
}

export function shortDate(key: DateKey): string {
  return format(fromDateKey(key), "d MMM");
}

export function weekdayShort(key: DateKey): string {
  return format(fromDateKey(key), "EEE");
}

export function weekStartKey(d: Date = new Date()): DateKey {
  return toDateKey(startOfWeek(d, { weekStartsOn: 1 }));
}

export function monthKey(key: DateKey): string {
  return key.slice(0, 7);
}

export function monthLabel(mKey: string): string {
  return format(parseISO(`${mKey}-01`), "MMM yyyy");
}

/** 0 = Sunday … 6 = Saturday (JS convention) */
export function dayOfWeek(key: DateKey): number {
  return fromDateKey(key).getDay();
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function nowTimeHHMM(): string {
  return format(new Date(), "HH:mm");
}
