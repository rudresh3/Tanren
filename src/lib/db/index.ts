import Dexie, { type EntityTable } from "dexie";
import type {
  BodyMeasurement,
  CardioLog,
  DailyLog,
  Exercise,
  ExerciseMedia,
  FitnessGoals,
  Food,
  GroceryItem,
  GroceryPurchase,
  Habit,
  HabitLog,
  MealEntry,
  MealPlan,
  Profile,
  ProgressPhoto,
  Recipe,
  RecipeIngredient,
  Setting,
  Supplement,
  SupplementLog,
  SyncOp,
  WeightEntry,
  WorkoutSession,
  WorkoutSet,
  WorkoutSplit,
} from "@/lib/types";

/**
 * Offline-first store. IndexedDB is the source of truth on-device; the sync
 * engine mirrors changes to Supabase when the user is signed in and online.
 */
export class Cut100DB extends Dexie {
  profiles!: EntityTable<Profile, "id">;
  fitness_goals!: EntityTable<FitnessGoals, "id">;
  daily_logs!: EntityTable<DailyLog, "id">;
  weight_entries!: EntityTable<WeightEntry, "id">;
  body_measurements!: EntityTable<BodyMeasurement, "id">;
  foods!: EntityTable<Food, "id">;
  recipes!: EntityTable<Recipe, "id">;
  recipe_ingredients!: EntityTable<RecipeIngredient, "id">;
  meal_plans!: EntityTable<MealPlan, "id">;
  meal_entries!: EntityTable<MealEntry, "id">;
  grocery_items!: EntityTable<GroceryItem, "id">;
  grocery_purchases!: EntityTable<GroceryPurchase, "id">;
  workout_splits!: EntityTable<WorkoutSplit, "id">;
  exercises!: EntityTable<Exercise, "id">;
  workout_sessions!: EntityTable<WorkoutSession, "id">;
  workout_sets!: EntityTable<WorkoutSet, "id">;
  habits!: EntityTable<Habit, "id">;
  habit_logs!: EntityTable<HabitLog, "id">;
  supplements!: EntityTable<Supplement, "id">;
  supplement_logs!: EntityTable<SupplementLog, "id">;
  progress_photos!: EntityTable<ProgressPhoto, "id">;
  cardio_logs!: EntityTable<CardioLog, "id">;
  exercise_media!: EntityTable<ExerciseMedia, "id">;
  sync_queue!: EntityTable<SyncOp, "id">;
  settings!: EntityTable<Setting, "key">;

  constructor() {
    super("cut100"); // original internal id — keep so existing on-device data survives the Tanren rename
    this.version(1).stores({
      profiles: "id, updatedAt",
      fitness_goals: "id, updatedAt",
      daily_logs: "id, date, updatedAt",
      weight_entries: "id, date, updatedAt",
      body_measurements: "id, date, updatedAt",
      foods: "id, name, category, isCustom, isRaw, *mealTypes, updatedAt",
      recipes: "id, name, isMealPrep, updatedAt",
      recipe_ingredients: "id, recipeId, foodId, updatedAt",
      meal_plans: "id, kind, updatedAt",
      meal_entries: "id, date, [date+mealType], foodId, recipeId, updatedAt",
      grocery_items: "id, &key, name, onShoppingList, updatedAt",
      grocery_purchases: "id, itemId, date, updatedAt",
      workout_splits: "id, isActive, updatedAt",
      exercises: "id, name, muscleGroup, isCustom, updatedAt",
      workout_sessions: "id, date, completed, updatedAt",
      workout_sets: "id, sessionId, exerciseId, date, [exerciseId+date], updatedAt",
      habits: "id, order, isActive, updatedAt",
      habit_logs: "id, date, habitId, [date+habitId], updatedAt",
      supplements: "id, isActive, updatedAt",
      supplement_logs: "id, date, supplementId, [date+supplementId], updatedAt",
      progress_photos: "id, date, updatedAt",
      sync_queue: "++id, table, rowId, ts",
      settings: "key",
    });
    // v2: cardio sessions + local-only custom exercise media
    this.version(2).stores({
      cardio_logs: "id, date, kind, updatedAt",
      exercise_media: "id",
    });
  }
}

export const db = new Cut100DB();

/** Tables that are mirrored to Supabase. Photos are intentionally local-only. */
export const SYNCED_TABLES = [
  "profiles",
  "fitness_goals",
  "daily_logs",
  "weight_entries",
  "body_measurements",
  "foods",
  "recipes",
  "recipe_ingredients",
  "meal_plans",
  "meal_entries",
  "grocery_items",
  "grocery_purchases",
  "workout_splits",
  "exercises",
  "workout_sessions",
  "workout_sets",
  "habits",
  "habit_logs",
  "supplements",
  "supplement_logs",
  "cardio_logs",
] as const;

export type SyncedTable = (typeof SYNCED_TABLES)[number];

export const PROFILE_ID = "me";
export const GOALS_ID = "me";
