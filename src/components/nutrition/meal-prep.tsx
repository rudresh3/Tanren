"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, Check, ChefHat, Clock, Plus, ShieldCheck, ShoppingCart, Snowflake, ThermometerSnowflake } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Segmented } from "@/components/ui/segmented";
import { Card, SectionTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RecipeFormSheet } from "@/components/nutrition/recipe-form-sheet";
import { db } from "@/lib/db";
import { getSetting, put, setSetting } from "@/lib/db/repo";
import type { HabitLog, Recipe } from "@/lib/types";
import { useFoodMap, useProfile, useToday } from "@/lib/hooks/use-data";
import { recipePerPortion } from "@/lib/calc/nutrition";
import { addNeedsToShoppingList, consumeIngredients, groceryKey } from "@/lib/grocery/actions";
import { FOOD_SAFETY_RULES, PREP_MENUS } from "@/lib/data/recipes";
import { cn, formatCurrency, round } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

type PrepDays = "2" | "3" | "4";

export function MealPrep() {
  const router = useRouter();
  const today = useToday();
  const profile = useProfile();
  const foodMap = useFoodMap();
  const recipes = useLiveQuery(() => db.recipes.filter((r) => r.isMealPrep).toArray(), []) ?? [];
  const allIngs = useLiveQuery(() => db.recipe_ingredients.toArray(), []) ?? [];
  const prepDaysSetting = useLiveQuery(() => getSetting<PrepDays>("mealPrepDays", "3"), []);
  const selectedSetting = useLiveQuery(() => getSetting<string[]>("mealPrepSelection", []), []);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState<"shop" | "cooked" | null>(null);

  const prepDays = prepDaysSetting ?? "3";
  const selected = selectedSetting ?? [];
  const days = Number(prepDays);

  const computed = useMemo(() => {
    return recipes
      .map((r) => {
        const ings = allIngs.filter((i) => i.recipeId === r.id);
        const pp = recipePerPortion(r, ings, foodMap);
        const unsafe = r.fridgeDays < days;
        const canFreeze = r.freezerMonths !== null && r.freezerMonths > 0;
        return { recipe: r, ings, pp, unsafe, canFreeze, selected: selected.includes(r.id) };
      })
      .sort((a, b) => Number(b.selected) - Number(a.selected) || b.pp.macros.protein - a.pp.macros.protein);
  }, [recipes, allIngs, foodMap, days, selected]);

  const chosen = computed.filter((c) => c.selected);
  const summary = useMemo(() => {
    const portions = chosen.reduce((a, c) => a + c.recipe.portions, 0);
    const cost = chosen.reduce((a, c) => a + c.pp.totals.cost, 0);
    const protein = chosen.reduce((a, c) => a + c.pp.totals.macros.protein, 0);
    const kcal = chosen.reduce((a, c) => a + c.pp.totals.macros.kcal, 0);
    const minutes = chosen.reduce((a, c) => a + c.recipe.prepMinutes + c.recipe.cookMinutes, 0);
    return { portions, cost, protein, kcal, minutes, perDayProtein: days ? protein / days : 0, perDayKcal: days ? kcal / days : 0 };
  }, [chosen, days]);

  const toggle = async (id: string) => {
    haptic("selection");
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    await setSetting("mealPrepSelection", next);
  };

  const generateShoppingList = async () => {
    if (!chosen.length) return;
    setBusy("shop");
    try {
      const needs = new Map<string, { name: string; key: string; grams: number; unit: "g" | "ml" | "pcs"; foodId?: string }>();
      for (const c of chosen) {
        for (const ing of c.ings) {
          const f = foodMap.get(ing.foodId);
          if (!f) continue;
          const key = f.groceryKey ?? groceryKey(f.name);
          const cur = needs.get(key);
          const unit: "g" | "ml" = f.category === "beverage" || f.category === "dairy" && /milk/i.test(f.name) ? "ml" : "g";
          needs.set(key, { name: f.name, key, grams: (cur?.grams ?? 0) + ing.grams, unit, foodId: f.id });
        }
      }
      const res = await addNeedsToShoppingList([...needs.values()]);
      haptic("success");
      toast.success(`${res.added} items added to your shopping list${res.skipped ? ` · ${res.skipped} already in stock` : ""}`, {
        action: { label: "Open", onClick: () => router.push("/more/grocery?tab=list") },
      });
    } finally {
      setBusy(null);
    }
  };

  const markCooked = async () => {
    if (!chosen.length) return;
    setBusy("cooked");
    try {
      const n = await consumeIngredients(chosen.flatMap((c) => c.ings.map((i) => ({ foodId: i.foodId, grams: i.grams }))));
      const habit = await db.habits.get("habit_meal_prep");
      if (habit) {
        const existing = await db.habit_logs.where("[date+habitId]").equals([today, habit.id]).first();
        await put<HabitLog>("habit_logs", { id: existing?.id, createdAt: existing?.createdAt, date: today, habitId: habit.id, completed: true });
      }
      haptic("success");
      toast.success(`Meal prep logged · ${n} inventory items updated. Label every box with today's date.`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Page
      title="Meal prep"
      subtitle="Batch cook, store safely"
      back="/nutrition"
      right={
        <Button size="icon" onClick={() => setFormOpen(true)} aria-label="New recipe">
          <Plus />
        </Button>
      }
    >
      <div className="grid gap-3">
        <Card className="p-4">
          <p className="mb-2 text-[12px] font-medium uppercase tracking-wide text-muted">Prep for</p>
          <Segmented<PrepDays> value={prepDays} onChange={(v) => setSetting("mealPrepDays", v)} options={[{ value: "2", label: "2 days" }, { value: "3", label: "3 days" }, { value: "4", label: "4 days" }]} />
          <p className="mt-2 text-[12px] leading-snug text-muted">
            {days === 4 ? "4 days is the upper safe limit for refrigerated cooked food. Freeze day-4 portions of anything flagged below." : `Cooked dishes keep 3–4 days at ≤4 °C; a ${days}-day cycle leaves margin.`}
          </p>
        </Card>

        {/* Summary */}
        <Card className={cn("p-4", !chosen.length && "opacity-60")}>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div>
              <p className="text-[20px] font-bold tabular">{summary.portions}</p>
              <p className="text-[10.5px] uppercase tracking-wide text-muted">Portions</p>
            </div>
            <div>
              <p className="text-[20px] font-bold tabular text-protein">{Math.round(summary.perDayProtein)}g</p>
              <p className="text-[10.5px] uppercase tracking-wide text-muted">Protein/day</p>
            </div>
            <div>
              <p className="text-[20px] font-bold tabular">{Math.round(summary.perDayKcal)}</p>
              <p className="text-[10.5px] uppercase tracking-wide text-muted">kcal/day</p>
            </div>
            <div>
              <p className="text-[20px] font-bold tabular">{formatCurrency(summary.cost, profile?.currency)}</p>
              <p className="text-[10.5px] uppercase tracking-wide text-muted">Ingredients</p>
            </div>
          </div>
          <p className="mt-3 text-center text-[12px] text-muted">
            <Clock className="mr-1 inline size-3.5" />≈ {summary.minutes} min total cooking · {chosen.length} recipe{chosen.length === 1 ? "" : "s"} selected
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button variant="secondary" disabled={!chosen.length} loading={busy === "shop"} onClick={generateShoppingList}>
              <ShoppingCart /> Shopping list
            </Button>
            <Button disabled={!chosen.length} loading={busy === "cooked"} onClick={markCooked}>
              <Check /> Mark cooked
            </Button>
          </div>
        </Card>

        <SectionTitle>Suggested menus</SectionTitle>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {PREP_MENUS.map((menu) => {
            const ids = menu.recipeSlugs.map((s) => `recipe_${s}`);
            const active = ids.length > 0 && ids.every((id) => selected.includes(id)) && selected.length === ids.length;
            return (
              <button
                key={menu.name}
                onClick={async () => {
                  haptic("selection");
                  await setSetting("mealPrepSelection", active ? [] : ids);
                }}
                className={cn("w-[230px] shrink-0 rounded-[16px] p-4 text-left transition-colors active:scale-[0.98]", active ? "bg-accent text-black" : "bg-card")}
              >
                <p className="text-[14px] font-semibold leading-snug">{menu.name}</p>
                <p className={cn("mt-1 text-[12px] leading-snug", active ? "text-black/70" : "text-muted")}>{menu.description}</p>
                <p className={cn("mt-2 text-[11px] font-medium", active ? "text-black/70" : "text-accent")}>{active ? "Selected ✓" : `${ids.length} recipes · tap to select`}</p>
              </button>
            );
          })}
        </div>

        <SectionTitle>Recipes</SectionTitle>
        <div className="grid gap-2">
          {computed.map(({ recipe, pp, unsafe, canFreeze, selected: sel }) => (
            <Card key={recipe.id} className="p-0">
              <div className="flex items-stretch">
                <button onClick={() => toggle(recipe.id)} className="flex items-center pl-4 pr-2" aria-label={sel ? "Deselect" : "Select"}>
                  <span className={cn("grid size-7 place-items-center rounded-full border-2 transition-colors", sel ? "border-accent bg-accent text-black" : "border-muted-2")}>{sel ? <Check className="size-4" strokeWidth={3} /> : null}</span>
                </button>
                <button onClick={() => router.push(`/nutrition/recipes/${recipe.id}`)} className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-4 text-left active:bg-elevated/40">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{recipe.name}</p>
                    <p className="text-[12px] text-muted tabular">
                      {recipe.portions} portions · <span className="text-protein">{pp.macros.protein}g P</span> · {pp.macros.kcal} kcal · {formatCurrency(pp.cost, profile?.currency)} each
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="inline-flex items-center gap-1 rounded-full bg-elevated px-2 py-0.5 text-muted">
                        <ThermometerSnowflake className="size-3" /> {recipe.fridgeDays}d fridge
                      </span>
                      {canFreeze ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-elevated px-2 py-0.5 text-muted">
                          <Snowflake className="size-3" /> {recipe.freezerMonths}mo freezer
                        </span>
                      ) : null}
                      {unsafe ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-warn/15 px-2 py-0.5 font-medium text-warn">
                          <AlertTriangle className="size-3" /> {canFreeze ? `Freeze day ${recipe.fridgeDays + 1}+ portions` : `Keeps only ${recipe.fridgeDays} days — reduce prep days`}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              </div>
            </Card>
          ))}
        </div>

        <Card className="p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-accent" />
            <p className="text-[15px] font-semibold">Food safety</p>
          </div>
          <ul className="mt-3 grid gap-2 text-[13px] leading-snug text-muted">
            {FOOD_SAFETY_RULES.map((r) => (
              <li key={r} className="flex gap-2">
                <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent" />
                {r}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] text-muted-2">Guidance based on FSSAI and USDA FSIS recommendations. Tanren never suggests eating food beyond these limits.</p>
        </Card>

        <Card className="flex items-center gap-3 p-4">
          <ChefHat className="size-6 text-muted" />
          <p className="text-[13px] leading-snug text-muted">
            Rice and ragi mudde are best cooked fresh daily. If you must batch cook rice, cool it within 1 hour, refrigerate and use within 24 hours.
          </p>
        </Card>
        <p className="px-1 text-[11.5px] text-muted-2">Nutrition is computed from raw ingredient values (IFCT/USDA) so every number is traceable; cooked yields are approximations. Costs use your grocery prices once entered, otherwise indicative estimates.</p>
      </div>

      <RecipeFormSheet open={formOpen} onOpenChange={setFormOpen} onSaved={(id) => router.push(`/nutrition/recipes/${id}`)} />
    </Page>
  );
}

export function recipeSummary(recipe: Recipe) {
  return `${recipe.portions} portions · ${recipe.prepMinutes + recipe.cookMinutes} min · ${round(recipe.fridgeDays)}d fridge`;
}
