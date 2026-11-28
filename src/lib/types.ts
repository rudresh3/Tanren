/**
 * Tanren domain model. Every record carries `id`, `createdAt`, `updatedAt` and
 * (optionally) `userId` so the same shape can live in IndexedDB and Supabase.
 */
export interface BaseRecord {
  id: string;
  userId?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export type Gender = "male" | "female" | "other" | "unspecified";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";
export type DietaryPreference = "vegetarian" | "eggetarian" | "vegan" | "jain" | "lacto_vegetarian";
export type Experience = "beginner" | "intermediate" | "advanced";
export type WorkoutTime = "early_morning" | "morning" | "afternoon" | "evening" | "night";
export type WeightUnit = "kg" | "lb";

export interface Profile extends BaseRecord {
  name: string;
  age: number;
  gender: Gender;
  heightCm: number;
  startWeightKg: number;
  targetWeightKg: number;
  durationDays: number;
  startDate: string; // YYYY-MM-DD
  activityLevel: ActivityLevel;
  dietaryPreference: DietaryPreference;
  allergies: string[];
  restrictions: string[];
  equipment: string[];
  experience: Experience;
  workoutTime: WorkoutTime;
  stepTarget: number;
  waterTargetMl: number;
  weeklyBudget: number;
  currency: string; // ISO code, default INR
  weightUnit: WeightUnit;
  onboardingComplete: boolean;
  demoMode?: boolean;
}

export interface FitnessGoals extends BaseRecord {
  /** How the targets were produced: auto from profile, or manually edited. */
  mode: "auto" | "manual";
  calorieTarget: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fibreG: number;
  /** Deficit (kcal/day) applied to TDEE in auto mode. */
  deficitKcal: number;
  /** Protein grams per kg bodyweight used in auto mode. */
  proteinPerKg: number;
  /** Fat % of calories used in auto mode. */
  fatPct: number;
  notes?: string;
}

export interface DailyLog extends BaseRecord {
  date: string;
  waterMl: number;
  steps: number;
  sleepHours?: number | null;
  mood?: 1 | 2 | 3 | 4 | 5 | null;
  notes?: string;
  /** Meals ticked as eaten for the day (independent of what was logged). */
  mealsDone?: MealType[];
}

export interface WeightEntry extends BaseRecord {
  date: string;
  weightKg: number;
  time?: string; // HH:mm
  notes?: string;
}

export interface BodyMeasurement extends BaseRecord {
  date: string;
  waistCm?: number | null;
  chestCm?: number | null;
  armsCm?: number | null;
  thighsCm?: number | null;
  hipsCm?: number | null;
  bodyFatPct?: number | null;
  notes?: string;
}

export type FoodCategory =
  | "breakfast"
  | "lunch"
  | "dinner"
  | "snack"
  | "grain"
  | "legume"
  | "dairy"
  | "protein"
  | "vegetable"
  | "fruit"
  | "nuts_seeds"
  | "fat_oil"
  | "spice_other"
  | "beverage"
  | "supplement";

export type MealType = "pre_workout" | "breakfast" | "post_workout" | "lunch" | "snack" | "dinner";
export type DataSource = "verified" | "estimate" | "label" | "user";

export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

export interface Food extends BaseRecord {
  name: string;
  nameLocal?: string;
  category: FoodCategory;
  mealTypes: MealType[];
  /** True for raw ingredients (uncooked); false for cooked/prepared dishes. */
  isRaw: boolean;
  servingLabel: string; // e.g. "1 idli", "1 cup"
  servingGrams: number;
  /** Nutrition per 100 g (or per 100 ml for liquids). */
  per100: Macros;
  costPerServing: number; // in profile currency (estimates)
  ingredients?: string[];
  preparation?: string;
  source: DataSource;
  sourceRef?: string;
  tags?: string[];
  isCustom: boolean;
  isFavourite?: boolean;
  /** Optional link to a grocery item for live cost calculation. */
  groceryKey?: string;
}

export interface Recipe extends BaseRecord {
  name: string;
  description?: string;
  portions: number;
  prepMinutes: number;
  cookMinutes: number;
  instructions: string[];
  mealTypes: MealType[];
  tags: string[];
  storage: string;
  fridgeDays: number;
  freezerMonths: number | null;
  reheating: string;
  isMealPrep: boolean;
  isCustom: boolean;
  source: DataSource;
}

export interface RecipeIngredient extends BaseRecord {
  recipeId: string;
  foodId: string;
  grams: number;
  note?: string;
}

export interface MealPlanDay {
  /** 0..6 (Sunday..Saturday) for weekly plans */
  day: number;
  meals: Partial<Record<MealType, Array<{ foodId?: string; recipeId?: string; grams: number }>>>;
}

export interface MealPlan extends BaseRecord {
  name: string;
  kind: "weekly" | "favourite_meal";
  mealType?: MealType; // for favourite meals
  days: MealPlanDay[];
  items?: Array<{ foodId?: string; recipeId?: string; grams: number }>; // for favourite meals
}

export interface MealEntry extends BaseRecord {
  date: string;
  mealType: MealType;
  foodId?: string | null;
  recipeId?: string | null;
  name: string;
  grams: number;
  /** Snapshot of macros at time of logging so history is stable even if food edited. */
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  cost: number;
}

export interface GroceryItem extends BaseRecord {
  name: string;
  key: string; // normalised name, links foods → inventory
  unit: "g" | "ml" | "pcs";
  quantity: number; // last purchased quantity
  remaining: number;
  costPerUnit: number; // cost per g / ml / pc
  lowStockThreshold: number;
  expiryDate?: string | null;
  linkedFoodIds: string[];
  onShoppingList: boolean;
  shoppingQty?: number | null;
}

export interface GroceryPurchase extends BaseRecord {
  itemId: string;
  itemName: string;
  quantity: number;
  unit: "g" | "ml" | "pcs";
  price: number;
  store?: string;
  date: string;
  expiryDate?: string | null;
}

export type MuscleGroup =
  | "chest"
  | "back"
  | "shoulders"
  | "quads"
  | "hamstrings"
  | "calves"
  | "biceps"
  | "triceps"
  | "abs"
  | "glutes"
  | "full_body"
  | "cardio";

export interface Exercise extends BaseRecord {
  name: string;
  muscleGroup: MuscleGroup;
  secondary?: MuscleGroup[];
  equipment: string;
  isCustom: boolean;
  defaultSets?: number;
  defaultReps?: number;
  defaultRestSec?: number;
  notes?: string;
  isBodyweight?: boolean;
  isTimed?: boolean;
}

export interface SplitDay {
  day: number; // 0..6
  title: string;
  muscleGroups: MuscleGroup[];
  exerciseIds: string[];
  isRest: boolean;
  /** Cardio finisher after the session. undefined = app default (12 min walk), null = none. */
  cardio?: { minutes: number; kind: CardioKind } | null;
}

export interface WorkoutSplit extends BaseRecord {
  name: string;
  days: SplitDay[];
  isActive: boolean;
}

export interface WorkoutSession extends BaseRecord {
  date: string;
  title: string;
  muscleGroups: MuscleGroup[];
  startedAt: string;
  endedAt?: string | null;
  completed: boolean;
  notes?: string;
  exerciseOrder: string[];
}

export interface WorkoutSet extends BaseRecord {
  sessionId: string;
  exerciseId: string;
  setIndex: number;
  reps: number;
  weightKg: number;
  restSec: number;
  completed: boolean;
  notes?: string;
  date: string;
}

export type HabitAutoKey =
  | "weight"
  | "gym"
  | "cardio"
  | "protein"
  | "calories"
  | "water"
  | "steps"
  | "sleep"
  | "meal_prep"
  | "supplements"
  | null;

export interface Habit extends BaseRecord {
  name: string;
  icon: string; // lucide icon name
  autoKey: HabitAutoKey;
  isActive: boolean;
  order: number;
}

export interface HabitLog extends BaseRecord {
  date: string;
  habitId: string;
  completed: boolean;
}

export interface Supplement extends BaseRecord {
  name: string;
  brand?: string;
  servingSize: string;
  dailyQuantity: number;
  servingsPerPack?: number | null;
  cost: number;
  remainingServings: number;
  purchaseDate?: string | null;
  notes?: string;
  isActive: boolean;
}

export interface SupplementLog extends BaseRecord {
  date: string;
  supplementId: string;
  taken: boolean;
}

export interface ProgressPhoto extends BaseRecord {
  date: string;
  blob?: Blob; // stored locally only
  thumbnail?: Blob;
  pose: "front" | "side" | "back" | "other";
  notes?: string;
  isPrivate: boolean;
  weightKg?: number | null;
}

export type CardioKind = "walk" | "run" | "cycle" | "elliptical" | "rowing" | "stairs" | "jump_rope" | "swim" | "hiit" | "other";

export interface CardioLog extends BaseRecord {
  date: string;
  kind: CardioKind;
  minutes: number;
  distanceKm?: number | null;
  avgHr?: number | null;
  /** Estimated from MET × bodyweight × hours — an estimate, shown as such. */
  kcal: number;
  notes?: string;
  startedAt?: string | null;
  /** Strength session this cardio finished off, when logged from a session. */
  sessionId?: string | null;
}

/** Local-only media (GIF/image) attached to a custom exercise. Never synced. */
export interface ExerciseMedia {
  id: string; // = exerciseId
  blob: Blob;
  mime: string;
  createdAt: string;
}

export interface SyncOp {
  id?: number;
  table: string;
  op: "upsert" | "delete";
  rowId: string;
  payload?: unknown;
  ts: string;
}

export interface Setting {
  key: string;
  value: unknown;
}
