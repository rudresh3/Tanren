import type { Habit, HabitAutoKey, Supplement } from "@/lib/types";

const SEED_TS = "2025-01-01T00:00:00.000Z";

type Row = [slug: string, name: string, icon: string, autoKey: HabitAutoKey];

const ROWS: Row[] = [
  ["weight", "Morning weight logged", "Scale", "weight"],
  ["gym", "Gym completed", "Dumbbell", "gym"],
  ["cardio", "Cardio finisher done", "HeartPulse", "cardio"],
  ["protein", "Protein target achieved", "Beef", "protein"],
  ["calories", "Calories within target", "Flame", "calories"],
  ["water", "Water target achieved", "Droplets", "water"],
  ["steps", "Steps completed", "Footprints", "steps"],
  ["sleep", "Slept 7+ hours", "Moon", "sleep"],
  ["meal_prep", "Meal prep done", "ChefHat", "meal_prep"],
  ["supplements", "Daily supplements taken", "Pill", "supplements"],
];

export const SEED_HABITS: Habit[] = ROWS.map(([slug, name, icon, autoKey], i) => ({
  id: `habit_${slug}`,
  name,
  icon,
  autoKey,
  isActive: true,
  order: i,
  createdAt: SEED_TS,
  updatedAt: SEED_TS,
}));

/**
 * Supplement presets — names only. Tanren never prescribes dosages; the user enters the
 * serving size printed on their product label (or advised by a professional).
 */
export const SUPPLEMENT_PRESETS: Array<Pick<Supplement, "name" | "servingSize">> = [
  { name: "Whey protein", servingSize: "1 scoop (per label)" },
  { name: "Creatine monohydrate", servingSize: "per label" },
  { name: "Omega-3 (fish/algal oil)", servingSize: "per label" },
  { name: "Vitamin D3 + K2", servingSize: "per label" },
  { name: "Magnesium", servingSize: "per label" },
  { name: "Multivitamin", servingSize: "per label" },
  { name: "Zinc", servingSize: "per label" },
];

export const HABIT_ICONS = ["Scale", "Dumbbell", "HeartPulse", "Beef", "Flame", "Droplets", "Footprints", "Moon", "ChefHat", "Pill", "BookOpen", "Sun", "Heart", "Brain", "Coffee", "Ban", "Timer", "Smile", "Leaf"] as const;
