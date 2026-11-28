import type { MuscleGroup } from "@/lib/types";

/** One distinct hue per muscle group so workout cards are scannable at a glance. */
export const MUSCLE_COLORS: Record<MuscleGroup, string> = {
  chest: "#ff7a59",
  back: "#5db2ff",
  shoulders: "#ffb347",
  quads: "#c6ff45",
  hamstrings: "#7ddc6b",
  calves: "#45d4ff",
  biceps: "#b48cff",
  triceps: "#ff6fb1",
  abs: "#ffe34d",
  glutes: "#ff9f6b",
  full_body: "#ffffff",
  cardio: "#45d4ff",
};
