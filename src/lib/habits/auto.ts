import type { DayStatusSnapshot } from "@/lib/hooks/use-day-status";
import type { HabitAutoKey } from "@/lib/types";

/** Resolve an automatic habit from the day's status snapshot. `null` = manual habit. */
export function autoHabitValue(key: HabitAutoKey, s: DayStatusSnapshot): boolean | null {
  switch (key) {
    case "weight":
      return !!s.weight;
    case "gym":
      return s.isRestDay ? true : s.workoutDone;
    case "cardio":
      // Only counts on days the split plans a finisher; rest days and "no finisher" days pass.
      return s.isRestDay || !s.cardioPlanned ? true : s.cardioDone;
    case "protein":
      return s.proteinHit;
    case "calories":
      return s.caloriesWithin;
    case "water":
      return s.waterHit;
    case "steps":
      return s.stepsHit;
    case "sleep":
      return s.sleepHit;
    case "supplements":
      return s.supplementsDone;
    case "meal_prep":
    case null:
    default:
      return null;
  }
}

export const AUTO_HINTS: Record<Exclude<HabitAutoKey, null>, string> = {
  weight: "Auto — ticks when you log today's weight",
  gym: "Auto — ticks when a workout is completed (rest days count)",
  cardio: "Auto — ticks when the cardio finisher is logged (rest days count)",
  protein: "Auto — ticks when protein ≥ target",
  calories: "Auto — ticks when calories are within 75–110% of target",
  water: "Auto — ticks at water target",
  steps: "Auto — ticks at step target",
  sleep: "Auto — ticks when sleep ≥ 7 h",
  meal_prep: "Manual — or auto when you tap “Mark cooked” in Meal prep",
  supplements: "Auto — ticks when all active supplements are logged",
};
