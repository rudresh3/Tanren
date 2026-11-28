import type { CardioKind, SplitDay } from "@/lib/types";
import type { TrainingLoad } from "@/lib/calc/body";

/** App default cardio finisher for a training day when the split doesn't specify one. */
export const DEFAULT_FINISHER: { minutes: number; kind: CardioKind } = { minutes: 12, kind: "walk" };

/** Effective finisher for a split day: explicit → that; undefined → default; null → none. */
export function finisherFor(day: SplitDay | undefined): { minutes: number; kind: CardioKind } | null {
  if (!day || day.isRest) return null;
  if (day.cardio === null) return null;
  return day.cardio ?? DEFAULT_FINISHER;
}

/** Weekly training load implied by a split — feeds the calorie model so the gym is counted once. */
export function splitTrainingLoad(days: SplitDay[] | undefined): TrainingLoad {
  if (!days?.length) return { sessionsPerWeek: 0, cardioMinutesPerWeek: 0 };
  const training = days.filter((d) => !d.isRest);
  const cardioMinutesPerWeek = training.reduce((a, d) => a + (finisherFor(d)?.minutes ?? 0), 0);
  return { sessionsPerWeek: training.length, cardioMinutesPerWeek };
}
