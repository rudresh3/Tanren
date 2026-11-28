import { db, GOALS_ID, PROFILE_ID } from "@/lib/db";
import { bulkPut, getSetting, put, setSetting } from "@/lib/db/repo";
import { SEED_FOODS } from "@/lib/data/foods";
import { SEED_RECIPE_INGREDIENTS, SEED_RECIPES } from "@/lib/data/recipes";
import { DEFAULT_SPLIT, SEED_EXERCISES } from "@/lib/data/exercises";
import { SEED_HABITS } from "@/lib/data/habits";
import { SEED_PLATES } from "@/lib/data/plates";
import type {
  DailyLog,
  FitnessGoals,
  HabitLog,
  MealEntry,
  Profile,
  WeightEntry,
  WorkoutSession,
  WorkoutSet,
} from "@/lib/types";
import { autoTargets } from "@/lib/calc/body";
import { splitTrainingLoad } from "@/lib/workout/load";
import { macrosFromFood, foodCostForGrams } from "@/lib/calc/nutrition";
import { dayOfWeek, lastNDays, toDateKey, todayKey } from "@/lib/dates";
import { nowIso, round, uid } from "@/lib/utils";
import { subDays } from "date-fns";

/**
 * Bump when seed values change. v2: food values re-verified against ICMR-NIN IFCT 2017 /
 * USDA FoodData Central with codes; expanded meal-prep recipes.
 */
const SEED_VERSION = 6; // v4: +22 exercises · v5: pre/post-workout meal slots · v6: calorie model counts training from the split (recalculates auto targets)

/**
 * Ensures reference data (foods, recipes, exercises, habits, default split) exists locally.
 * Idempotent. Rows the user created or edited (isCustom / source "user") are never touched;
 * untouched seed rows are refreshed when SEED_VERSION increases so corrected values arrive.
 */
export async function ensureSeeded(): Promise<void> {
  await repairNumericFields().catch(() => undefined);
  const version = await getSetting<number>("seedVersion", 0);
  const foodCount = await db.foods.count();
  if (version >= SEED_VERSION && foodCount > 0) return;

  await db.transaction(
    "rw",
    [db.foods, db.recipes, db.recipe_ingredients, db.exercises, db.habits, db.workout_splits, db.meal_plans, db.settings],
    async () => {
      const existingFoods = new Map((await db.foods.toArray()).map((f) => [f.id, f]));
      await db.foods.bulkPut(
        SEED_FOODS.filter((f) => {
          const e = existingFoods.get(f.id);
          return !e || (!e.isCustom && e.source !== "user");
        }).map((f) => ({ ...f, isFavourite: existingFoods.get(f.id)?.isFavourite ?? false }))
      );

      const existingRecipes = new Map((await db.recipes.toArray()).map((r) => [r.id, r]));
      const refreshable = SEED_RECIPES.filter((r) => {
        const e = existingRecipes.get(r.id);
        return !e || !e.isCustom;
      });
      await db.recipes.bulkPut(refreshable);
      // Replace ingredient rows for refreshed seed recipes (user-edited custom recipes keep theirs)
      const refreshIds = new Set(refreshable.map((r) => r.id));
      const staleRI = await db.recipe_ingredients.where("recipeId").anyOf([...refreshIds]).primaryKeys();
      await db.recipe_ingredients.bulkDelete(staleRI as string[]);
      await db.recipe_ingredients.bulkPut(SEED_RECIPE_INGREDIENTS.filter((ri) => refreshIds.has(ri.recipeId)));

      const existingEx = new Set((await db.exercises.toCollection().primaryKeys()) as string[]);
      await db.exercises.bulkPut(SEED_EXERCISES.filter((e) => !existingEx.has(e.id)));

      const existingHabits = new Set((await db.habits.toCollection().primaryKeys()) as string[]);
      await db.habits.bulkPut(SEED_HABITS.filter((h) => !existingHabits.has(h.id)));

      if ((await db.workout_splits.count()) === 0) await db.workout_splits.put(DEFAULT_SPLIT);

      // Quick plates (South Indian favourite meals) — insert if missing, never overwrite user edits
      const existingPlates = new Set((await db.meal_plans.toCollection().primaryKeys()) as string[]);
      await db.meal_plans.bulkPut(SEED_PLATES.filter((p) => !existingPlates.has(p.id)));
      await db.settings.put({ key: "seedVersion", value: SEED_VERSION });
    }
  );

  // v6: the calorie model changed (lifestyle factor + training from the split). Recompute targets that
  // are still in "auto" mode so nobody keeps an inflated number; manual targets are left alone.
  if (version > 0 && version < 6) {
    const changed = await recomputeAutoTargets();
    if (changed) await setSetting("targetsRecalculatedAt", new Date().toISOString());
  }
}

/**
 * Re-derive auto-mode targets from the profile, the latest weigh-in and the active split's training
 * load. No-op for manual targets. Returns true when the goals row was rewritten.
 */
export async function recomputeAutoTargets(): Promise<boolean> {
  const profile = await db.profiles.get(PROFILE_ID);
  const goals = await db.fitness_goals.get(GOALS_ID);
  if (!profile || !goals || goals.mode !== "auto") return false;
  const latest = (await db.weight_entries.orderBy("date").last())?.weightKg ?? profile.startWeightKg;
  const split = (await db.workout_splits.filter((s) => s.isActive).first()) ?? DEFAULT_SPLIT;
  const t = autoTargets(profile, latest, { proteinPerKg: goals.proteinPerKg, fatPct: goals.fatPct, load: splitTrainingLoad(split.days) });
  const next = { calorieTarget: t.calorieTarget, proteinG: t.proteinG, carbsG: t.carbsG, fatG: t.fatG, fibreG: t.fibreG, deficitKcal: t.deficitKcal };
  if ((Object.keys(next) as Array<keyof typeof next>).every((k) => goals[k] === next[k])) return false;
  await put<FitnessGoals>("fitness_goals", { ...goals, ...next });
  return true;
}

const PROFILE_NUMERIC_KEYS = ["age", "heightCm", "startWeightKg", "targetWeightKg", "durationDays", "stepTarget", "waterTargetMl", "weeklyBudget"] as const;

/** Form inputs can leak numeric values as strings; make sure every numeric profile field is a real number. */
function normalizeProfile<T extends Partial<Profile>>(p: T): T {
  const out = { ...p } as Record<string, unknown>;
  for (const k of PROFILE_NUMERIC_KEYS) {
    const v = out[k];
    if (typeof v === "string") out[k] = Number(v);
  }
  return out as T;
}

/** One-time self-repair for profiles/weights saved with string numbers (runs on every start, cheap). */
export async function repairNumericFields(): Promise<void> {
  const p = await db.profiles.get(PROFILE_ID);
  if (p && PROFILE_NUMERIC_KEYS.some((k) => typeof (p as unknown as Record<string, unknown>)[k] === "string")) {
    await db.profiles.put(normalizeProfile(p));
  }
  const badWeights = await db.weight_entries.filter((w) => typeof (w as unknown as { weightKg: unknown }).weightKg === "string").toArray();
  if (badWeights.length) await db.weight_entries.bulkPut(badWeights.map((w) => ({ ...w, weightKg: Number(w.weightKg) })));
}

/** Create/replace profile + auto goals after onboarding. */
export async function saveProfileAndGoals(profile: Omit<Profile, "id" | "createdAt" | "updatedAt">, currentWeight?: number) {
  const clean = normalizeProfile(profile);
  const saved = await put<Profile>("profiles", { ...clean, id: PROFILE_ID });
  const existing = await db.fitness_goals.get(GOALS_ID);
  if (!existing || existing.mode === "auto") {
    const split = (await db.workout_splits.filter((s) => s.isActive).first()) ?? DEFAULT_SPLIT;
    const load = splitTrainingLoad(split.days);
    const t = autoTargets(saved, currentWeight ?? saved.startWeightKg, existing ? { proteinPerKg: existing.proteinPerKg, fatPct: existing.fatPct, load } : { load });
    await put<FitnessGoals>("fitness_goals", {
      id: GOALS_ID,
      mode: "auto",
      calorieTarget: t.calorieTarget,
      proteinG: t.proteinG,
      carbsG: t.carbsG,
      fatG: t.fatG,
      fibreG: t.fibreG,
      deficitKcal: t.deficitKcal,
      proteinPerKg: t.proteinPerKg,
      fatPct: t.fatPct,
    });
  }
  // Seed the first weight entry on start date if none exists
  const hasWeight = (await db.weight_entries.count()) > 0;
  if (!hasWeight) {
    await put<WeightEntry>("weight_entries", { date: clean.startDate, weightKg: Number(clean.startWeightKg), time: "07:00", notes: "Starting weight" });
  }
  return saved;
}

/* ------------------------------------------------------------------ DEMO MODE */

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Populates ~24 days of realistic sample data so the dashboard, charts and history can be
 * explored before the user has logged anything. Only used when "Try demo" is chosen.
 */
export async function seedDemoData(): Promise<void> {
  await ensureSeeded();
  const DAYS = 24;
  const start = toDateKey(subDays(new Date(), DAYS - 1));
  const profile: Omit<Profile, "id" | "createdAt" | "updatedAt"> = {
    name: "Arjun",
    age: 31,
    gender: "male",
    heightCm: 176,
    startWeightKg: 92.5,
    targetWeightKg: 86,
    durationDays: 100,
    startDate: start,
    activityLevel: "moderate",
    dietaryPreference: "vegetarian",
    allergies: [],
    restrictions: ["No eggs"],
    equipment: ["Full gym"],
    experience: "intermediate",
    workoutTime: "morning",
    stepTarget: 8000,
    waterTargetMl: 3000,
    weeklyBudget: 1800,
    currency: "INR",
    weightUnit: "kg",
    onboardingComplete: true,
    demoMode: true,
  };
  await saveProfileAndGoals(profile);
  const goals = (await db.fitness_goals.get(GOALS_ID))!;
  const foods = await db.foods.toArray();
  const byId = new Map(foods.map((f) => [f.id, f]));
  const split = await db.workout_splits.get("split_default");
  const habits = await db.habits.toArray();

  const weights: WeightEntry[] = [];
  const logs: DailyLog[] = [];
  const entries: MealEntry[] = [];
  const sessions: WorkoutSession[] = [];
  const sets: WorkoutSet[] = [];
  const habitLogs: HabitLog[] = [];
  const now = nowIso();

  const breakfastSets = [
    [["food_idli", 160], ["food_sambar", 200], ["food_peanut_chutney", 30]],
    [["food_pesarattu", 200], ["food_peanut_chutney", 30]],
    [["food_oats_porridge", 250], ["food_whey_shake", 330]],
    [["food_moong_dal_chilla", 160], ["food_curd_low_fat", 150]],
  ] as const;
  const lunchSets = [
    [["food_rice_brown_cooked", 150], ["food_sambar", 200], ["food_soya_chunks_curry", 200], ["food_veg_poriyal", 100], ["food_curd_low_fat", 150]],
    [["food_ragi_mudde", 150], ["food_moong_dal_cooked", 200], ["food_beans_palya", 100], ["food_buttermilk", 250]],
    [["food_rice_white_cooked", 150], ["food_rajma_masala", 200], ["food_cabbage_palya", 100], ["food_curd_low_fat", 150]],
  ] as const;
  const snackSets = [
    [["food_roasted_chana", 30], ["food_banana", 118]],
    [["food_greek_yogurt", 170], ["food_almonds", 12]],
    [["food_sprouts_salad", 120]],
    [["food_whey_shake", 330]],
  ] as const;
  const dinnerSets = [
    [["food_chapati", 80], ["food_paneer_bhurji", 150], ["food_mixed_veg_curry", 200]],
    [["food_ragi_dosa", 160], ["food_tofu_bhurji", 150], ["food_coconut_chutney", 30]],
    [["food_veg_khichdi", 250], ["food_curd_low_fat", 150]],
  ] as const;

  const days = lastNDays(DAYS);
  let w = 92.5;
  days.forEach((date, i) => {
    // weight: gentle downward trend + daily noise, occasional upticks
    w = 92.5 - i * 0.07 + rand(-0.35, 0.35);
    weights.push({ id: uid(), date, weightKg: round(w, 1), time: "06:45", createdAt: now, updatedAt: now });
    logs.push({ id: uid(), date, waterMl: Math.round(rand(2000, 3400) / 100) * 100, steps: Math.round(rand(5500, 11000)), sleepHours: round(rand(6.2, 8), 1), createdAt: now, updatedAt: now });

    const addMeal = (mealType: MealEntry["mealType"], items: ReadonlyArray<readonly [string, number]>) => {
      for (const [fid, g] of items) {
        const f = byId.get(fid);
        if (!f) continue;
        const m = macrosFromFood(f, g);
        entries.push({ id: uid(), date, mealType, foodId: fid, name: f.name, grams: g, ...m, cost: foodCostForGrams(f, g), createdAt: now, updatedAt: now });
      }
    };
    addMeal("breakfast", pick([...breakfastSets]));
    addMeal("lunch", pick([...lunchSets]));
    if (Math.random() > 0.15) addMeal("snack", pick([...snackSets]));
    if (i < DAYS - 1 || new Date().getHours() >= 20) addMeal("dinner", pick([...dinnerSets]));

    // workouts
    const sd = split?.days.find((d) => d.day === dayOfWeek(date));
    if (sd && !sd.isRest && Math.random() > 0.12 && i < DAYS - 1) {
      const sid = uid();
      sessions.push({ id: sid, date, title: sd.title, muscleGroups: sd.muscleGroups, startedAt: `${date}T07:00:00.000Z`, endedAt: `${date}T08:05:00.000Z`, completed: true, exerciseOrder: sd.exerciseIds, createdAt: now, updatedAt: now });
      sd.exerciseIds.forEach((exId) => {
        const base = exId.includes("squat") || exId.includes("leg_press") ? 60 : exId.includes("bench") || exId.includes("row") ? 40 : exId.includes("raise") || exId.includes("fly") || exId.includes("curl") ? 10 : 20;
        const progress = 1 + i * 0.006;
        for (let s = 0; s < 3; s++) {
          sets.push({ id: uid(), sessionId: sid, exerciseId: exId, setIndex: s, reps: Math.round(rand(8, 12)), weightKg: round((base * progress) / 2.5) * 2.5, restSec: 90, completed: true, date, createdAt: now, updatedAt: now });
        }
      });
    }
    // manual habits
    for (const h of habits) {
      if (h.autoKey === "meal_prep" || h.autoKey === "supplements" || h.autoKey === null) {
        habitLogs.push({ id: uid(), date, habitId: h.id, completed: Math.random() > 0.3, createdAt: now, updatedAt: now });
      }
    }
  });

  // saveProfileAndGoals created a "Starting weight" row; the demo has one entry per day instead.
  await db.weight_entries.clear();
  await bulkPut("weight_entries", weights, false);
  await bulkPut("daily_logs", logs, false);
  await bulkPut("meal_entries", entries, false);
  await bulkPut("workout_sessions", sessions, false);
  await bulkPut("workout_sets", sets, false);
  await bulkPut("habit_logs", habitLogs, false);
  await setSetting("demoSeeded", true);
  void goals;
  void todayKey;
}
