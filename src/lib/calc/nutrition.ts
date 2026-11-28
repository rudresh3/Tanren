import type { Food, Macros, MealEntry, Recipe, RecipeIngredient } from "@/lib/types";
import { round } from "@/lib/utils";

export const EMPTY_MACROS: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 };

export function scaleMacros(per100: Macros, grams: number): Macros {
  const f = grams / 100;
  return {
    kcal: round(per100.kcal * f),
    protein: round(per100.protein * f, 1),
    carbs: round(per100.carbs * f, 1),
    fat: round(per100.fat * f, 1),
    fibre: round(per100.fibre * f, 1),
  };
}

export function addMacros(a: Macros, b: Macros): Macros {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
    fibre: a.fibre + b.fibre,
  };
}

export function sumMacros(list: Macros[]): Macros {
  return list.reduce(addMacros, { ...EMPTY_MACROS });
}

export function roundMacros(m: Macros): Macros {
  return { kcal: round(m.kcal), protein: round(m.protein, 1), carbs: round(m.carbs, 1), fat: round(m.fat, 1), fibre: round(m.fibre, 1) };
}

export function macrosFromFood(food: Food, grams: number): Macros {
  return scaleMacros(food.per100, grams);
}

export function foodCostForGrams(food: Food, grams: number, costPerGramOverride?: number): number {
  if (costPerGramOverride !== undefined) return round(costPerGramOverride * grams, 2);
  if (!food.servingGrams) return 0;
  return round((food.costPerServing / food.servingGrams) * grams, 2);
}

export function entriesToMacros(entries: MealEntry[]): Macros {
  return roundMacros(
    sumMacros(entries.map((e) => ({ kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fibre: e.fibre })))
  );
}

/** Nutrition for a whole recipe (all portions) computed transparently from raw ingredients. */
export function recipeTotals(ingredients: RecipeIngredient[], foodsById: Map<string, Food>): { macros: Macros; grams: number; cost: number } {
  let grams = 0;
  let cost = 0;
  const parts: Macros[] = [];
  for (const ing of ingredients) {
    const f = foodsById.get(ing.foodId);
    if (!f) continue;
    grams += ing.grams;
    parts.push(macrosFromFood(f, ing.grams));
    cost += foodCostForGrams(f, ing.grams);
  }
  return { macros: roundMacros(sumMacros(parts)), grams, cost: round(cost, 2) };
}

export function recipePerPortion(recipe: Recipe, ingredients: RecipeIngredient[], foodsById: Map<string, Food>) {
  const totals = recipeTotals(ingredients, foodsById);
  const p = Math.max(1, recipe.portions);
  return {
    macros: roundMacros({
      kcal: totals.macros.kcal / p,
      protein: totals.macros.protein / p,
      carbs: totals.macros.carbs / p,
      fat: totals.macros.fat / p,
      fibre: totals.macros.fibre / p,
    }),
    /** Approximate cooked portion weight: raw weight ≈ cooked weight for most curries; an estimate. */
    grams: round(totals.grams / p),
    cost: round(totals.cost / p, 2),
    totals,
  };
}

/** Cost per gram of protein — a useful metric for a budget-constrained high-protein diet. */
export function costPerGramProtein(cost: number, proteinG: number): number {
  if (!proteinG) return 0;
  return round(cost / proteinG, 2);
}

export const MACRO_META = [
  { key: "protein", label: "Protein", color: "var(--color-protein)", unit: "g" },
  { key: "carbs", label: "Carbs", color: "var(--color-carbs)", unit: "g" },
  { key: "fat", label: "Fat", color: "var(--color-fat)", unit: "g" },
  { key: "fibre", label: "Fibre", color: "var(--color-fibre)", unit: "g" },
] as const;

/**
 * Suggest foods that best fill the remaining protein/calorie budget.
 * Scores favour high protein density, penalise overshooting calories.
 */
export function suggestFoods(
  foods: Food[],
  remaining: { kcal: number; protein: number },
  mealType: Food["mealTypes"][number] | null,
  limit = 6
): Array<{ food: Food; grams: number; macros: Macros; score: number }> {
  const out: Array<{ food: Food; grams: number; macros: Macros; score: number }> = [];
  for (const f of foods) {
    if (f.isRaw && f.category !== "dairy" && f.category !== "fruit" && f.category !== "nuts_seeds" && f.category !== "supplement") continue;
    if (mealType && !f.mealTypes.includes(mealType) && !f.mealTypes.includes("snack")) continue;
    const grams = f.servingGrams;
    const m = macrosFromFood(f, grams);
    if (m.kcal <= 0) continue;
    const proteinDensity = m.protein / m.kcal; // g per kcal
    const overshoot = Math.max(0, m.kcal - remaining.kcal);
    const proteinFill = Math.min(m.protein, Math.max(0, remaining.protein));
    const score = proteinFill * 2 + proteinDensity * 100 - overshoot * 0.05;
    out.push({ food: f, grams, macros: m, score });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * Intelligent replacement: find foods in the same role with the closest protein/calorie profile,
 * then scale grams so protein matches as closely as possible.
 */
export function findReplacements(
  target: Food,
  grams: number,
  foods: Food[],
  limit = 5
): Array<{ food: Food; grams: number; macros: Macros; deltaKcal: number; deltaProtein: number }> {
  const base = macrosFromFood(target, grams);
  const candidates = foods.filter((f) => f.id !== target.id && f.isRaw === target.isRaw && (f.category === target.category || f.mealTypes.some((m) => target.mealTypes.includes(m))));
  const scored = candidates
    .map((f) => {
      const per100 = f.per100;
      // scale to match protein; fall back to calories if protein is negligible
      let g = per100.protein > 1 ? (base.protein / per100.protein) * 100 : per100.kcal > 0 ? (base.kcal / per100.kcal) * 100 : grams;
      g = round(Math.min(Math.max(g, 10), 600) / 5) * 5;
      const m = macrosFromFood(f, g);
      const deltaKcal = m.kcal - base.kcal;
      const deltaProtein = m.protein - base.protein;
      const score = Math.abs(deltaKcal) + Math.abs(deltaProtein) * 10;
      return { food: f, grams: g, macros: m, deltaKcal, deltaProtein, score };
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, limit);
  return scored;
}
