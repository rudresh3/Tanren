import { z } from "zod";

export const profileSchema = z.object({
  name: z.string().trim().min(1, "Tell us your name").max(40),
  age: z.coerce.number().int().min(13, "Must be 13+").max(100),
  gender: z.enum(["male", "female", "other", "unspecified"]),
  heightCm: z.coerce.number().min(120, "Height looks too low").max(230, "Height looks too high"),
  startWeightKg: z.coerce.number().min(30).max(300),
  targetWeightKg: z.coerce.number().min(30).max(300),
  durationDays: z.coerce.number().int().min(14).max(365),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  activityLevel: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
  dietaryPreference: z.enum(["vegetarian", "eggetarian", "vegan", "jain", "lacto_vegetarian"]),
  allergies: z.array(z.string()),
  restrictions: z.array(z.string()),
  equipment: z.array(z.string()),
  experience: z.enum(["beginner", "intermediate", "advanced"]),
  workoutTime: z.enum(["early_morning", "morning", "afternoon", "evening", "night"]),
  stepTarget: z.coerce.number().int().min(1000).max(40000),
  waterTargetMl: z.coerce.number().int().min(500).max(8000),
  weeklyBudget: z.coerce.number().min(0).max(100000),
  currency: z.string().length(3),
  weightUnit: z.enum(["kg", "lb"]),
});
export type ProfileForm = z.infer<typeof profileSchema>;

export const goalsSchema = z.object({
  calorieTarget: z.coerce.number().int().min(1000, "Below 1,000 kcal is unsafe without supervision").max(6000),
  proteinG: z.coerce.number().min(30).max(400),
  carbsG: z.coerce.number().min(20).max(800),
  fatG: z.coerce.number().min(15).max(300),
  fibreG: z.coerce.number().min(10).max(80),
});

export const foodSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.string().min(1),
  mealTypes: z.array(z.enum(["pre_workout", "breakfast", "post_workout", "lunch", "snack", "dinner"])).min(1, "Pick at least one meal"),
  isRaw: z.boolean(),
  servingLabel: z.string().trim().min(1).max(30),
  servingGrams: z.coerce.number().positive().max(5000),
  kcal: z.coerce.number().min(0).max(900),
  protein: z.coerce.number().min(0).max(100),
  carbs: z.coerce.number().min(0).max(100),
  fat: z.coerce.number().min(0).max(100),
  fibre: z.coerce.number().min(0).max(80),
  costPerServing: z.coerce.number().min(0).max(10000),
  ingredients: z.string().optional(),
  preparation: z.string().optional(),
});
export type FoodForm = z.infer<typeof foodSchema>;

export const weightSchema = z.object({
  date: z.string(),
  weightKg: z.coerce.number().min(30, "Too low").max(300, "Too high"),
  time: z.string().optional(),
  notes: z.string().max(200).optional(),
});

export const measurementSchema = z.object({
  date: z.string(),
  waistCm: z.coerce.number().min(0).max(250).optional().or(z.literal("")),
  chestCm: z.coerce.number().min(0).max(250).optional().or(z.literal("")),
  armsCm: z.coerce.number().min(0).max(100).optional().or(z.literal("")),
  thighsCm: z.coerce.number().min(0).max(150).optional().or(z.literal("")),
  hipsCm: z.coerce.number().min(0).max(250).optional().or(z.literal("")),
  bodyFatPct: z.coerce.number().min(2).max(70).optional().or(z.literal("")),
  notes: z.string().max(200).optional(),
});

export const groceryPurchaseSchema = z.object({
  name: z.string().trim().min(1).max(60),
  quantity: z.coerce.number().positive(),
  unit: z.enum(["g", "ml", "pcs"]),
  price: z.coerce.number().min(0),
  store: z.string().max(60).optional(),
  date: z.string(),
  expiryDate: z.string().optional(),
  lowStockThreshold: z.coerce.number().min(0).optional(),
});
export type GroceryPurchaseForm = z.infer<typeof groceryPurchaseSchema>;

export const supplementSchema = z.object({
  name: z.string().trim().min(1).max(60),
  brand: z.string().max(60).optional(),
  servingSize: z.string().trim().min(1).max(60),
  dailyQuantity: z.coerce.number().min(0).max(20),
  servingsPerPack: z.coerce.number().min(0).optional(),
  cost: z.coerce.number().min(0),
  remainingServings: z.coerce.number().min(0),
  purchaseDate: z.string().optional(),
  notes: z.string().max(200).optional(),
});
export type SupplementForm = z.infer<typeof supplementSchema>;

export const exerciseSchema = z.object({
  name: z.string().trim().min(2).max(60),
  muscleGroup: z.string().min(1),
  equipment: z.string().trim().min(1).max(40),
  defaultSets: z.coerce.number().int().min(1).max(10),
  defaultReps: z.coerce.number().int().min(1).max(100),
  defaultRestSec: z.coerce.number().int().min(0).max(600),
});
export type ExerciseForm = z.infer<typeof exerciseSchema>;

export const habitSchema = z.object({
  name: z.string().trim().min(2).max(50),
  icon: z.string().min(1),
});

export const recipeSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().max(200).optional(),
  portions: z.coerce.number().int().min(1).max(30),
  prepMinutes: z.coerce.number().int().min(0).max(600),
  cookMinutes: z.coerce.number().int().min(0).max(600),
  fridgeDays: z.coerce.number().int().min(0).max(4, "Cooked food should not be kept refrigerated beyond 4 days"),
  freezerMonths: z.coerce.number().int().min(0).max(6).optional(),
  storage: z.string().max(300),
  reheating: z.string().max(300),
  instructions: z.string().min(1, "Add at least one step"),
  mealTypes: z.array(z.enum(["pre_workout", "breakfast", "post_workout", "lunch", "snack", "dinner"])).min(1),
});
export type RecipeForm = z.infer<typeof recipeSchema>;
