"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { getSetting, setSetting } from "@/lib/db/repo";
import { useProfile } from "@/lib/hooks/use-data";
import type { MealType, WorkoutTime } from "@/lib/types";

export const ALL_MEAL_TYPES: MealType[] = ["pre_workout", "breakfast", "post_workout", "lunch", "snack", "dinner"];
export const MAIN_MEALS: MealType[] = ["breakfast", "lunch", "dinner"];

/**
 * Default meal order follows when you train. Morning gym: pre-workout snack → gym → post-workout
 * → breakfast. Evening gym: pre-workout before the session, post-workout before dinner.
 */
export function defaultSlots(workoutTime: WorkoutTime | undefined): MealType[] {
  switch (workoutTime) {
    case "early_morning":
    case "morning":
      return ["pre_workout", "post_workout", "breakfast", "lunch", "snack", "dinner"];
    case "afternoon":
      return ["breakfast", "pre_workout", "post_workout", "lunch", "snack", "dinner"];
    case "evening":
      return ["breakfast", "lunch", "snack", "pre_workout", "post_workout", "dinner"];
    case "night":
      return ["breakfast", "lunch", "snack", "dinner", "pre_workout", "post_workout"];
    default:
      return ["breakfast", "lunch", "snack", "dinner", "pre_workout", "post_workout"];
  }
}

/** Enabled meal slots in display order. Falls back to a gym-time-based default until customised. */
export function useMealSlots(): MealType[] {
  const profile = useProfile();
  const saved = useLiveQuery(() => getSetting<MealType[] | null>("mealSlots", null), []);
  if (saved === undefined) return defaultSlots(profile?.workoutTime);
  const valid = (saved ?? []).filter((m): m is MealType => ALL_MEAL_TYPES.includes(m));
  return valid.length ? valid : defaultSlots(profile?.workoutTime);
}

export async function saveMealSlots(slots: MealType[]) {
  await setSetting("mealSlots", slots);
}

/** Which meal slot a brand-new entry should default to, given the clock and the active slots. */
export function defaultSlotForHour(hour: number, slots: MealType[]): MealType {
  const guess: MealType = hour < 11 ? "breakfast" : hour < 15 ? "lunch" : hour < 19 ? "snack" : "dinner";
  return slots.includes(guess) ? guess : slots[0] ?? "lunch";
}

/** Pre/post-workout slots borrow snack-style suggestions. */
export function suggestionMealFor(mt: MealType): MealType {
  return mt === "pre_workout" || mt === "post_workout" ? "snack" : mt;
}
