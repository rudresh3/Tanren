import type { Exercise, WorkoutSet } from "@/lib/types";
import { round } from "@/lib/utils";

/**
 * Double-progression suggestion: when every set of the last session hit the top of the rep
 * range at a weight, add load; otherwise repeat the weight and add reps.
 */
export interface Suggestion {
  weightKg: number;
  reps: number;
  note: string;
}

const UPPER_BODY: Exercise["muscleGroup"][] = ["chest", "back", "shoulders", "biceps", "triceps", "abs"];

export function suggestNext(exercise: Exercise, lastSets: WorkoutSet[]): Suggestion | null {
  const done = lastSets.filter((s) => s.completed && s.reps > 0);
  if (!done.length) return null;
  const targetReps = exercise.defaultReps ?? 10;
  const topWeight = Math.max(...done.map((s) => s.weightKg));
  const atTop = done.filter((s) => s.weightKg === topWeight);
  const allHitTarget = atTop.every((s) => s.reps >= targetReps);
  const minReps = Math.min(...atTop.map((s) => s.reps));

  if (exercise.isBodyweight || topWeight === 0) {
    return allHitTarget
      ? { weightKg: 0, reps: targetReps + 2, note: `All sets hit ${targetReps} — aim for ${targetReps + 2} reps or add load.` }
      : { weightKg: 0, reps: targetReps, note: `Repeat and push each set to ${targetReps} reps.` };
  }
  const increment = UPPER_BODY.includes(exercise.muscleGroup) ? 2.5 : 5;
  if (allHitTarget) {
    return { weightKg: round(topWeight + increment, 1), reps: Math.max(6, targetReps - 2), note: `Hit ${targetReps}+ on every set at ${topWeight} kg → add ${increment} kg, reps may drop a little.` };
  }
  return { weightKg: topWeight, reps: targetReps, note: `Last time ${minReps} reps on the hardest set at ${topWeight} kg → same weight, chase ${targetReps} reps.` };
}

/** Ramp-up warm-up sets from the working weight. */
export function warmupSets(workingWeightKg: number, workingReps: number): Array<{ pct: number; weightKg: number; reps: number }> {
  if (workingWeightKg < 20) return [];
  const plan: Array<[number, number]> = workingWeightKg >= 60 ? [[0.4, 8], [0.6, 5], [0.8, 3]] : [[0.5, 8], [0.75, 4]];
  return plan.map(([pct, reps]) => ({ pct, weightKg: roundToPlate(workingWeightKg * pct), reps: Math.min(reps, Math.max(3, workingReps)) }));
}

export function roundToPlate(kg: number, step = 2.5): number {
  return round(Math.round(kg / step) * step, 1);
}

/** Olympic barbell plates (kg). */
export const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25];

export function plateLoad(totalKg: number, barKg = 20, plates: number[] = PLATES_KG): { perSide: number[]; achieved: number } {
  let remaining = Math.max(0, (totalKg - barKg) / 2);
  const perSide: number[] = [];
  for (const p of plates) {
    while (remaining >= p - 1e-6) {
      perSide.push(p);
      remaining -= p;
    }
  }
  const achieved = barKg + perSide.reduce((a, b) => a + b, 0) * 2;
  return { perSide, achieved: round(achieved, 2) };
}
