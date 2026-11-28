import type { CardioKind } from "@/lib/types";
import { round } from "@/lib/utils";

/**
 * MET values (Compendium of Physical Activities) for a moderate effort of each activity.
 * kcal ≈ MET × bodyweight (kg) × hours. An estimate — shown as such in the UI.
 */
export const CARDIO_KINDS: Array<{ kind: CardioKind; label: string; met: number; distance: boolean }> = [
  { kind: "walk", label: "Walk / treadmill", met: 3.8, distance: true },
  { kind: "run", label: "Run / jog", met: 8.3, distance: true },
  { kind: "cycle", label: "Cycling", met: 6.8, distance: true },
  { kind: "elliptical", label: "Elliptical", met: 5.0, distance: false },
  { kind: "rowing", label: "Rowing machine", met: 7.0, distance: true },
  { kind: "stairs", label: "Stair climber", met: 8.0, distance: false },
  { kind: "jump_rope", label: "Jump rope", met: 11.0, distance: false },
  { kind: "swim", label: "Swimming", met: 6.0, distance: true },
  { kind: "hiit", label: "HIIT / circuit", met: 8.0, distance: false },
  { kind: "other", label: "Other", met: 5.0, distance: false },
];

export function cardioKcal(kind: CardioKind, minutes: number, weightKg: number): number {
  const met = CARDIO_KINDS.find((k) => k.kind === kind)?.met ?? 5;
  return round(met * weightKg * (minutes / 60));
}

export function cardioLabel(kind: CardioKind): string {
  return CARDIO_KINDS.find((k) => k.kind === kind)?.label ?? "Cardio";
}
