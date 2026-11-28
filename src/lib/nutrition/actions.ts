import { db } from "@/lib/db";
import { put, remove } from "@/lib/db/repo";
import type { Food, MealEntry, MealPlan, MealType, Recipe, RecipeIngredient } from "@/lib/types";
import { foodCostForGrams, macrosFromFood, recipePerPortion } from "@/lib/calc/nutrition";
import { shiftDateKey } from "@/lib/dates";
import { round } from "@/lib/utils";

/** Live cost per gram from grocery inventory if the food is linked, else the food's default. */
export async function costPerGramFor(food: Food): Promise<number | undefined> {
  if (!food.groceryKey) return undefined;
  const item = await db.grocery_items.where("key").equals(food.groceryKey).first();
  if (!item || item.unit === "pcs") return undefined;
  return item.costPerUnit;
}

export async function addFoodEntry(date: string, mealType: MealType, food: Food, grams: number): Promise<MealEntry> {
  const m = macrosFromFood(food, grams);
  const cpg = await costPerGramFor(food);
  return put<MealEntry>("meal_entries", {
    date,
    mealType,
    foodId: food.id,
    recipeId: null,
    name: food.name,
    grams,
    ...m,
    cost: foodCostForGrams(food, grams, cpg),
  });
}

export async function addRecipeEntry(date: string, mealType: MealType, recipe: Recipe, portions: number): Promise<MealEntry> {
  const ings = await db.recipe_ingredients.where("recipeId").equals(recipe.id).toArray();
  const foods = await db.foods.bulkGet(ings.map((i) => i.foodId));
  const byId = new Map(foods.filter(Boolean).map((f) => [f!.id, f!]));
  const pp = recipePerPortion(recipe, ings, byId);
  const f = portions;
  return put<MealEntry>("meal_entries", {
    date,
    mealType,
    foodId: null,
    recipeId: recipe.id,
    name: recipe.name,
    grams: round(pp.grams * f),
    kcal: round(pp.macros.kcal * f),
    protein: round(pp.macros.protein * f, 1),
    carbs: round(pp.macros.carbs * f, 1),
    fat: round(pp.macros.fat * f, 1),
    fibre: round(pp.macros.fibre * f, 1),
    cost: round(pp.cost * f, 2),
  });
}

export async function updateEntryGrams(entry: MealEntry, grams: number) {
  if (entry.foodId) {
    const food = await db.foods.get(entry.foodId);
    if (!food) return;
    const m = macrosFromFood(food, grams);
    const cpg = await costPerGramFor(food);
    await put<MealEntry>("meal_entries", { ...entry, grams, ...m, cost: foodCostForGrams(food, grams, cpg) });
  } else if (entry.recipeId) {
    const ratio = grams / Math.max(1, entry.grams);
    await put<MealEntry>("meal_entries", {
      ...entry,
      grams,
      kcal: round(entry.kcal * ratio),
      protein: round(entry.protein * ratio, 1),
      carbs: round(entry.carbs * ratio, 1),
      fat: round(entry.fat * ratio, 1),
      fibre: round(entry.fibre * ratio, 1),
      cost: round(entry.cost * ratio, 2),
    });
  }
}

export async function replaceEntry(entry: MealEntry, food: Food, grams: number) {
  const m = macrosFromFood(food, grams);
  const cpg = await costPerGramFor(food);
  await put<MealEntry>("meal_entries", { ...entry, foodId: food.id, recipeId: null, name: food.name, grams, ...m, cost: foodCostForGrams(food, grams, cpg) });
}

export async function deleteEntry(id: string) {
  await remove("meal_entries", id);
}

/** Copy all (or one meal of) yesterday's entries into `date`. */
export async function copyFromDate(fromDate: string, toDate: string, mealType?: MealType): Promise<number> {
  const src = await db.meal_entries.where("date").equals(fromDate).toArray();
  const list = mealType ? src.filter((e) => e.mealType === mealType) : src;
  for (const e of list) {
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = e;
    void _id;
    void _c;
    void _u;
    await put<MealEntry>("meal_entries", { ...rest, date: toDate });
  }
  return list.length;
}

export async function copyYesterday(date: string, mealType?: MealType) {
  return copyFromDate(shiftDateKey(date, -1), date, mealType);
}

/** Save the current entries of a meal as a reusable favourite. */
export async function saveFavouriteMeal(name: string, mealType: MealType, entries: MealEntry[]) {
  return put<MealPlan>("meal_plans", {
    name,
    kind: "favourite_meal",
    mealType,
    days: [],
    items: entries.map((e) => ({ foodId: e.foodId ?? undefined, recipeId: e.recipeId ?? undefined, grams: e.grams })),
  });
}

export async function applyItems(date: string, mealType: MealType, items: Array<{ foodId?: string; recipeId?: string; grams: number }>) {
  let n = 0;
  for (const it of items) {
    if (it.foodId) {
      const f = await db.foods.get(it.foodId);
      if (f) {
        await addFoodEntry(date, mealType, f, it.grams);
        n++;
      }
    } else if (it.recipeId) {
      const r = await db.recipes.get(it.recipeId);
      if (r) {
        const ings = await db.recipe_ingredients.where("recipeId").equals(r.id).toArray();
        const foods = await db.foods.bulkGet(ings.map((i) => i.foodId));
        const byId = new Map(foods.filter(Boolean).map((f) => [f!.id, f!]));
        const pp = recipePerPortion(r, ings, byId);
        await addRecipeEntry(date, mealType, r, pp.grams ? it.grams / pp.grams : 1);
        n++;
      }
    }
  }
  return n;
}

/** Apply one day of a weekly plan to the diary (replacing existing entries for that day). */
export async function applyPlanDay(plan: MealPlan, dayOfWeek: number, date: string, replace = true): Promise<number> {
  const d = plan.days.find((x) => x.day === dayOfWeek);
  if (!d) return 0;
  if (replace) {
    const existing = await db.meal_entries.where("date").equals(date).toArray();
    for (const e of existing) await remove("meal_entries", e.id);
  }
  let n = 0;
  for (const mt of Object.keys(d.meals) as MealType[]) n += await applyItems(date, mt, d.meals[mt] ?? []);
  return n;
}

export async function recipeIngredientsWithFoods(recipeId: string): Promise<Array<RecipeIngredient & { food?: Food }>> {
  const ings = await db.recipe_ingredients.where("recipeId").equals(recipeId).toArray();
  const foods = await db.foods.bulkGet(ings.map((i) => i.foodId));
  return ings.map((i, idx) => ({ ...i, food: foods[idx] ?? undefined }));
}

export async function toggleFavouriteFood(food: Food) {
  await put<Food>("foods", { ...food, isFavourite: !food.isFavourite });
}
