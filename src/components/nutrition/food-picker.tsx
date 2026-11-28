"use client";

import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ChefHat, Clock, Heart, Plus, ScanBarcode, Search, Sparkles, Star, X } from "lucide-react";
import { BarcodeSheet } from "@/components/nutrition/barcode-sheet";
import { suggestionMealFor } from "@/lib/nutrition/slots";
import { toast } from "sonner";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/segmented";
import { Stepper } from "@/components/ui/stepper";
import { SourceBadge } from "@/components/ui/card";
import { db } from "@/lib/db";
import type { Food, MealType, Recipe } from "@/lib/types";
import { macrosFromFood, recipePerPortion, suggestFoods } from "@/lib/calc/nutrition";
import { addFoodEntry, addRecipeEntry, applyItems, toggleFavouriteFood } from "@/lib/nutrition/actions";
import { useFoods, useGoals } from "@/lib/hooks/use-data";
import { useDayStatus } from "@/lib/hooks/use-day-status";
import { MEAL_TYPE_LABELS } from "@/lib/data/foods";
import { cn, round } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

type Tab = "all" | "suggested" | "favourites" | "recent" | "recipes" | "meals";

export interface PickedItem {
  food?: Food;
  recipe?: Recipe;
  grams: number;
  portions?: number;
}

export function FoodPicker({
  open,
  onOpenChange,
  date,
  mealType,
  onMealTypeChange,
  onPick,
  hideMealTypes,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  date: string;
  mealType: MealType;
  onMealTypeChange: (m: MealType) => void;
  /** When provided, the picker returns the selection instead of logging to the diary. */
  onPick?: (item: PickedItem) => void;
  hideMealTypes?: boolean;
}) {
  const foods = useFoods();
  const goals = useGoals();
  const status = useDayStatus(date);
  const recipes = useLiveQuery(() => db.recipes.toArray(), []) ?? [];
  const favMeals = useLiveQuery(() => db.meal_plans.where("kind").equals("favourite_meal").toArray(), []) ?? [];
  const recentIds = useLiveQuery(async () => {
    const recent = await db.meal_entries.orderBy("updatedAt").reverse().limit(60).toArray();
    const ids: string[] = [];
    for (const r of recent) if (r.foodId && !ids.includes(r.foodId)) ids.push(r.foodId);
    return ids.slice(0, 15);
  }, []) ?? [];

  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [selected, setSelected] = useState<Food | null>(null);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [grams, setGrams] = useState(100);
  const [servings, setServings] = useState(1);
  const [cooked, setCooked] = useState<"all" | "dishes" | "raw">("all");
  const [scanOpen, setScanOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setQ("");
      setSelected(null);
      setSelectedRecipe(null);
      setTab("all");
    }
  }, [open]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    let arr = foods;
    if (tab === "favourites") arr = arr.filter((f) => f.isFavourite);
    if (tab === "recent") arr = recentIds.map((id) => foods.find((f) => f.id === id)).filter(Boolean) as Food[];
    if (cooked === "dishes") arr = arr.filter((f) => !f.isRaw);
    if (cooked === "raw") arr = arr.filter((f) => f.isRaw);
    if (term) arr = arr.filter((f) => f.name.toLowerCase().includes(term) || f.nameLocal?.toLowerCase().includes(term) || f.tags?.some((t) => t.includes(term)));
    else if (tab === "all") {
      // Prioritise foods tagged for this meal
      const eff = suggestionMealFor(mealType);
      arr = [...arr].sort((a, b) => Number(b.mealTypes.includes(mealType) || b.mealTypes.includes(eff)) - Number(a.mealTypes.includes(mealType) || a.mealTypes.includes(eff)) || Number(a.isRaw) - Number(b.isRaw) || a.name.localeCompare(b.name));
    }
    return arr.slice(0, 80);
  }, [foods, q, tab, cooked, mealType, recentIds]);

  const suggestions = useMemo(() => {
    if (!goals) return [];
    return suggestFoods(foods, { kcal: status.remainingKcal, protein: status.remainingProtein }, suggestionMealFor(mealType), 8);
  }, [foods, goals, status.remainingKcal, status.remainingProtein, mealType]);

  const pickFood = (f: Food) => {
    haptic("selection");
    setSelected(f);
    setServings(1);
    setGrams(f.servingGrams);
  };

  const add = async () => {
    if (selected) {
      if (onPick) {
        onPick({ food: selected, grams });
        haptic("success");
        setSelected(null);
        onOpenChange(false);
        return;
      }
      await addFoodEntry(date, mealType, selected, grams);
      haptic("success");
      toast.success(`Added ${selected.name}`, { duration: 1500 });
      setSelected(null);
    } else if (selectedRecipe) {
      if (onPick) {
        onPick({ recipe: selectedRecipe, grams: 0, portions: servings });
        haptic("success");
        setSelectedRecipe(null);
        onOpenChange(false);
        return;
      }
      await addRecipeEntry(date, mealType, selectedRecipe, servings);
      haptic("success");
      toast.success(`Added ${selectedRecipe.name}`, { duration: 1500 });
      setSelectedRecipe(null);
    }
  };

  const m = selected ? macrosFromFood(selected, grams) : null;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      height="full"
      title={onPick ? "Pick a food" : `Add to ${MEAL_TYPE_LABELS[mealType]}`}
      description={onPick ? "Choose an item and a quantity" : `${Math.max(0, Math.round(status.remainingKcal))} kcal · ${Math.max(0, Math.round(status.remainingProtein))} g protein remaining today`}
    >
      {/* Meal type switch */}
      {!hideMealTypes ? (
        <div className="no-scrollbar -mx-1 mb-3 flex gap-2 overflow-x-auto px-1">
          {(Object.keys(MEAL_TYPE_LABELS) as MealType[]).map((mt) => (
            <Chip key={mt} active={mt === mealType} onClick={() => onMealTypeChange(mt)}>
              {MEAL_TYPE_LABELS[mt]}
            </Chip>
          ))}
        </div>
      ) : null}

      {selected ? (
        <QuantityPanel food={selected} grams={grams} setGrams={setGrams} servings={servings} setServings={setServings} macros={m!} onBack={() => setSelected(null)} onAdd={add} />
      ) : selectedRecipe ? (
        <RecipeQuantityPanel recipe={selectedRecipe} servings={servings} setServings={setServings} onBack={() => setSelectedRecipe(null)} onAdd={add} />
      ) : (
        <>
          <div className="flex h-12 items-center gap-2 rounded-[14px] bg-elevated px-4 focus-within:ring-2 focus-within:ring-accent/50">
            <Search className="size-[18px] text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search idli, paneer, dal…" className="h-full flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-2" autoFocus={false} />
            {q ? (
              <button onClick={() => setQ("")} className="text-muted">
                <X className="size-4" />
              </button>
            ) : null}
          </div>
          <button
            onClick={() => setScanOpen(true)}
            className="mt-2 flex w-full items-center gap-3 rounded-[14px] bg-card px-4 py-2.5 text-left active:scale-[0.99]"
          >
            <span className="grid size-9 place-items-center rounded-[10px] bg-accent text-on-accent">
              <ScanBarcode className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-semibold">Scan a packaged food</span>
              <span className="block text-[11.5px] text-muted">Barcode → label nutrition via Open Food Facts</span>
            </span>
          </button>
          <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1">
            {(
              [
                ["all", "All"],
                ["suggested", "Suggested"],
                ["favourites", "Favourites"],
                ["recent", "Recent"],
                ["recipes", "Recipes"],
                ["meals", "Saved meals"],
              ] as Array<[Tab, string]>
            ).map(([k, l]) => (
              <Chip key={k} active={tab === k} onClick={() => setTab(k)}>
                {k === "suggested" ? <Sparkles className="mr-1 inline size-3.5" /> : null}
                {l}
              </Chip>
            ))}
          </div>
          {tab === "all" || tab === "favourites" || tab === "recent" ? (
            <div className="mt-2 flex gap-2">
              {(
                [
                  ["all", "Everything"],
                  ["dishes", "Dishes"],
                  ["raw", "Ingredients"],
                ] as Array<[typeof cooked, string]>
              ).map(([k, l]) => (
                <button key={k} onClick={() => setCooked(k)} className={cn("rounded-full px-3 py-1 text-[12px] font-medium", cooked === k ? "bg-accent-soft text-accent" : "text-muted")}>
                  {l}
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-3 grid gap-1.5 pb-6">
            {tab === "suggested" &&
              (suggestions.length ? (
                suggestions.map((s) => (
                  <FoodRow key={s.food.id} food={s.food} grams={s.grams} onClick={() => pickFood(s.food)} hint={`+${Math.round(s.macros.protein)}g protein · ${Math.round(s.macros.kcal)} kcal`} />
                ))
              ) : (
                <p className="py-10 text-center text-[14px] text-muted">Set your targets first to get suggestions.</p>
              ))}

            {tab === "recipes" &&
              recipes.map((r) => (
                <button
                  key={r.id}
                  onClick={() => {
                    haptic("selection");
                    setSelectedRecipe(r);
                    setServings(1);
                  }}
                  className="flex w-full items-center gap-3 rounded-[14px] bg-elevated/60 px-3 py-3 text-left active:bg-elevated"
                >
                  <div className="grid size-10 place-items-center rounded-[10px] bg-accent-soft text-accent">
                    <ChefHat className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{r.name}</p>
                    <p className="text-[12px] text-muted">
                      {r.portions} portions · <Clock className="inline size-3" /> {r.prepMinutes + r.cookMinutes} min
                    </p>
                  </div>
                  <Plus className="size-5 text-accent" />
                </button>
              ))}

            {tab === "meals" &&
              (favMeals.length ? (
                favMeals.map((p) => (
                  <button
                    key={p.id}
                    onClick={async () => {
                      const n = await applyItems(date, mealType, p.items ?? []);
                      haptic("success");
                      toast.success(`Added ${n} items from "${p.name}"`);
                      onOpenChange(false);
                    }}
                    className="flex w-full items-center gap-3 rounded-[14px] bg-elevated/60 px-3 py-3 text-left active:bg-elevated"
                  >
                    <div className="grid size-10 place-items-center rounded-[10px] bg-fibre/15 text-fibre">
                      <Star className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{p.name}</p>
                      <p className="text-[12px] text-muted">
                        {p.items?.length ?? 0} items · {p.mealType ? MEAL_TYPE_LABELS[p.mealType] : ""}
                      </p>
                    </div>
                    <Plus className="size-5 text-accent" />
                  </button>
                ))
              ) : (
                <p className="py-10 text-center text-[14px] text-muted">Save a meal from the diary (⋯ → Save as favourite) and it will appear here.</p>
              ))}

            {(tab === "all" || tab === "favourites" || tab === "recent") &&
              (list.length ? (
                list.map((f) => <FoodRow key={f.id} food={f} onClick={() => pickFood(f)} onFav={() => toggleFavouriteFood(f)} />)
              ) : (
                <p className="py-10 text-center text-[14px] text-muted">{tab === "favourites" ? "No favourites yet — tap the heart on any food." : tab === "recent" ? "Nothing logged recently." : "No foods match. Add a custom food from the Food database."}</p>
              ))}
          </div>
        </>
      )}
      <BarcodeSheet
        open={scanOpen}
        onOpenChange={setScanOpen}
        onFood={(f) => {
          setScanOpen(false);
          if (onPick) {
            onPick({ food: f, grams: f.servingGrams });
            onOpenChange(false);
          } else pickFood(f);
        }}
      />
    </Sheet>
  );
}

function FoodRow({ food, onClick, hint, grams, onFav }: { food: Food; onClick: () => void; hint?: string; grams?: number; onFav?: () => void }) {
  const g = grams ?? food.servingGrams;
  const m = macrosFromFood(food, g);
  return (
    <div className="flex items-center gap-2 rounded-[14px] bg-elevated/60 px-3 py-2.5 active:bg-elevated">
      <button onClick={onClick} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[15px] font-medium">{food.name}</p>
            <SourceBadge source={food.source} />
          </div>
          <p className="text-[12px] text-muted tabular">
            {hint ?? (
              <>
                {food.servingLabel} ({g} g) · {m.kcal} kcal · <span className="text-protein">{m.protein}g P</span>
              </>
            )}
          </p>
        </div>
      </button>
      {onFav ? (
        <button onClick={onFav} className="grid size-8 place-items-center rounded-full text-muted-2 active:scale-90" aria-label="Favourite">
          <Heart className={cn("size-[18px]", food.isFavourite && "fill-danger text-danger")} />
        </button>
      ) : null}
      <button onClick={onClick} className="grid size-8 place-items-center rounded-full bg-accent text-black active:scale-90" aria-label="Add">
        <Plus className="size-4" />
      </button>
    </div>
  );
}

export function QuantityPanel({ food, grams, setGrams, servings, setServings, macros, onBack, onAdd, addLabel = "Add" }: { food: Food; grams: number; setGrams: (g: number) => void; servings: number; setServings: (s: number) => void; macros: ReturnType<typeof macrosFromFood>; onBack: () => void; onAdd: () => void; addLabel?: string }) {
  return (
    <div className="animate-fade-up">
      <button onClick={onBack} className="text-[14px] font-medium text-accent">
        ‹ Back to list
      </button>
      <div className="mt-3 card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[20px] font-bold leading-tight">{food.name}</h3>
            <p className="mt-1 text-[12.5px] text-muted">
              {food.servingLabel} = {food.servingGrams} g · <SourceBadge source={food.source} />
            </p>
          </div>
        </div>
        <div className="mt-5 grid gap-4">
          <div>
            <p className="mb-2 text-[12px] font-medium uppercase tracking-wide text-muted">Servings</p>
            <Stepper
              value={servings}
              onChange={(s) => {
                setServings(s);
                setGrams(round(s * food.servingGrams));
              }}
              step={0.5}
              min={0.5}
              max={20}
              dp={1}
              unit="×"
            />
          </div>
          <div>
            <p className="mb-2 text-[12px] font-medium uppercase tracking-wide text-muted">Or exact weight</p>
            <Stepper
              value={grams}
              onChange={(g) => {
                setGrams(g);
                setServings(round(g / food.servingGrams, 2));
              }}
              step={food.servingGrams >= 100 ? 25 : 5}
              min={1}
              max={3000}
              unit="g"
            />
          </div>
        </div>
        <div className="mt-5 grid grid-cols-5 gap-1 rounded-[14px] bg-elevated p-3 text-center">
          {[
            ["kcal", macros.kcal, "text-fg"],
            ["Protein", `${macros.protein}g`, "text-protein"],
            ["Carbs", `${macros.carbs}g`, "text-carbs"],
            ["Fat", `${macros.fat}g`, "text-fat"],
            ["Fibre", `${macros.fibre}g`, "text-fibre"],
          ].map(([l, v, c]) => (
            <div key={l as string}>
              <p className={cn("text-[16px] font-bold tabular", c as string)}>{v}</p>
              <p className="text-[10px] uppercase tracking-wide text-muted">{l}</p>
            </div>
          ))}
        </div>
        {food.preparation ? <p className="mt-3 text-[12.5px] leading-snug text-muted">{food.preparation}</p> : null}
      </div>
      <Button block size="lg" className="mt-4" onClick={onAdd} hapticKind="success">
        {addLabel} {grams} g
      </Button>
    </div>
  );
}

function RecipeQuantityPanel({ recipe, servings, setServings, onBack, onAdd }: { recipe: Recipe; servings: number; setServings: (s: number) => void; onBack: () => void; onAdd: () => void }) {
  const data = useLiveQuery(async () => {
    const ings = await db.recipe_ingredients.where("recipeId").equals(recipe.id).toArray();
    const foods = await db.foods.bulkGet(ings.map((i) => i.foodId));
    const byId = new Map(foods.filter(Boolean).map((f) => [f!.id, f!]));
    return recipePerPortion(recipe, ings, byId);
  }, [recipe.id]);
  const m = data?.macros;
  return (
    <div className="animate-fade-up">
      <button onClick={onBack} className="text-[14px] font-medium text-accent">
        ‹ Back to list
      </button>
      <div className="mt-3 card p-5">
        <h3 className="text-[20px] font-bold leading-tight">{recipe.name}</h3>
        <p className="mt-1 text-[12.5px] text-muted">1 portion ≈ {data?.grams ?? "–"} g · computed from raw ingredients</p>
        <div className="mt-5">
          <p className="mb-2 text-[12px] font-medium uppercase tracking-wide text-muted">Portions</p>
          <Stepper value={servings} onChange={setServings} step={0.5} min={0.5} max={10} dp={1} unit="×" />
        </div>
        {m ? (
          <div className="mt-5 grid grid-cols-5 gap-1 rounded-[14px] bg-elevated p-3 text-center">
            {[
              ["kcal", round(m.kcal * servings), "text-fg"],
              ["Protein", `${round(m.protein * servings, 1)}g`, "text-protein"],
              ["Carbs", `${round(m.carbs * servings, 1)}g`, "text-carbs"],
              ["Fat", `${round(m.fat * servings, 1)}g`, "text-fat"],
              ["Fibre", `${round(m.fibre * servings, 1)}g`, "text-fibre"],
            ].map(([l, v, c]) => (
              <div key={l as string}>
                <p className={cn("text-[16px] font-bold tabular", c as string)}>{v}</p>
                <p className="text-[10px] uppercase tracking-wide text-muted">{l}</p>
              </div>
            ))}
          </div>
        ) : null}
      </div>
      <Button block size="lg" className="mt-4" onClick={onAdd} hapticKind="success">
        Add {servings} portion{servings === 1 ? "" : "s"}
      </Button>
    </div>
  );
}
