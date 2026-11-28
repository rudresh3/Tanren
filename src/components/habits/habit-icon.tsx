"use client";

import { Ban, Beef, BookOpen, Brain, ChefHat, Circle, Coffee, Droplets, Dumbbell, Flame, Footprints, Heart, HeartPulse, Leaf, Moon, Pill, Scale, Smile, Sun, Timer, type LucideIcon } from "lucide-react";

/** Lucide icons a habit can use (names stored on the habit row). */
export const HABIT_ICON_MAP: Record<string, LucideIcon> = { Scale, Dumbbell, HeartPulse, Beef, Flame, Droplets, Footprints, Moon, ChefHat, Pill, BookOpen, Sun, Heart, Brain, Coffee, Ban, Timer, Smile, Leaf };

export function HabitIcon({ name, className }: { name: string; className?: string }) {
  const Cmp = HABIT_ICON_MAP[name] ?? Circle;
  return <Cmp className={className} />;
}
