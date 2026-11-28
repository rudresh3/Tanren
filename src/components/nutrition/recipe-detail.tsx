"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Clock, Copy, Flame, Pencil, Plus, ShoppingCart, Snowflake, ThermometerSnowflake, Trash2, Utensils } from "lucide-react";
import { Segmented } from "@/components/ui/segmented";
import { addNeedsToShoppingList, groceryKey } from "@/lib/grocery/actions";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Card, EmptyState, SectionTitle, SourceBadge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Stepper } from "@/components/ui/stepper";
import { Select } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/dialog";
import { RecipeFormSheet } from "@/components/nutrition/recipe-form-sheet";
import { db } from "@/lib/db";
import { remove } from "@/lib/db/repo";
import { useFoodMap, useProfile, useToday } from "@/lib/hooks/use-data";
import { recipePerPortion, macrosFromFood, foodCostForGrams, costPerGramProtein } from "@/lib/calc/nutrition";
import { addRecipeEntry } from "@/lib/nutrition/actions";
import type { MealType } from "@/lib/types";
import { MEAL_TYPE_LABELS } from "@/lib/data/foods";
import { cn, formatCurrency } from "@/lib/utils";

export function RecipeDetail({ id }: { id: string }) {
  const router = useRouter();
  const today = useToday();
  const profile = useProfile();
  const foodMap = useFoodMap();
  const recipe = useLiveQuery(() => db.recipes.get(id), [id]);
  const ings = useLiveQuery(() => db.recipe_ingredients.where("recipeId").equals(id).toArray(), [id]) ?? [];
  const [editOpen, setEditOpen] = useState(false);
  const [dup, setDup] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [portions, setPortions] = useState(1);
  const [mealType, setMealType] = useState<MealType>("lunch");
  const [confirmDel, setConfirmDel] = useState(false);
  const [scale, setScale] = useState<"0.5" | "1" | "2" | "3">("1");
  const k = Number(scale);

  const pp = useMemo(() => (recipe ? recipePerPortion(recipe, ings, foodMap) : null), [recipe, ings, foodMap]);

  if (recipe === undefined) return <Page title="Recipe" back>{null}</Page>;
  if (!recipe || !pp)
    return (
      <Page title="Recipe" back="/nutrition/meal-prep">
        <EmptyState title="Recipe not found" />
      </Page>
    );

  const totalMin = recipe.prepMinutes + recipe.cookMinutes;
  const cpp = costPerGramProtein(pp.cost, pp.macros.protein);

  return (
    <Page
      title={recipe.name}
      subtitle={recipe.isCustom ? "Custom recipe" : "Meal prep recipe"}
      back="/nutrition/meal-prep"
      large={false}
      right={
        <Button size="icon" variant="secondary" onClick={() => setAddOpen(true)} aria-label="Add to diary">
          <Plus />
        </Button>
      }
    >
      <div className="grid gap-3">
        {recipe.description ? <p className="px-1 text-[14px] leading-snug text-muted">{recipe.description}</p> : null}

        <Card className="p-5">
          <div className="flex items-baseline justify-between">
            <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Per portion</p>
            <SourceBadge source="estimate" />
          </div>
          <div className="mt-2 grid grid-cols-5 gap-1 text-center">
            {[
              ["kcal", pp.macros.kcal, "text-fg"],
              ["Protein", `${pp.macros.protein}g`, "text-protein"],
              ["Carbs", `${pp.macros.carbs}g`, "text-carbs"],
              ["Fat", `${pp.macros.fat}g`, "text-fat"],
              ["Fibre", `${pp.macros.fibre}g`, "text-fibre"],
            ].map(([l, v, c]) => (
              <div key={l as string}>
                <p className={cn("text-[18px] font-bold tabular", c as string)}>{v}</p>
                <p className="text-[10px] uppercase tracking-wide text-muted">{l}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2 border-t border-line/70 pt-4 text-center">
            <Info icon={<Utensils className="size-4" />} label="Portions" value={String(recipe.portions)} />
            <Info icon={<Clock className="size-4" />} label="Time" value={`${totalMin} min`} />
            <Info icon={<Flame className="size-4" />} label="Cost/portion" value={formatCurrency(pp.cost, profile?.currency)} />
            <Info icon={<ThermometerSnowflake className="size-4" />} label="Fridge" value={`${recipe.fridgeDays} days`} />
          </div>
          <p className="mt-3 text-center text-[11.5px] text-muted-2">
            Total batch: {pp.totals.macros.kcal} kcal · {pp.totals.macros.protein}g protein · {formatCurrency(pp.totals.cost, profile?.currency)} ingredients · {cpp ? `${formatCurrency(cpp, profile?.currency)}/g protein` : ""}
          </p>
        </Card>

        <section>
          <SectionTitle action={<Segmented value={scale} onChange={setScale} size="sm" className="w-44" options={[{ value: "0.5", label: "½×" }, { value: "1", label: "1×" }, { value: "2", label: "2×" }, { value: "3", label: "3×" }]} />}>Ingredients (raw)</SectionTitle>
          {k !== 1 ? (
            <p className="mb-2 px-1 text-[12px] text-muted">
              Scaled to <span className="font-semibold text-fg">{Math.round(recipe.portions * k)} portions</span> · batch {Math.round(pp.totals.macros.kcal * k)} kcal · {Math.round(pp.totals.macros.protein * k)} g protein · {formatCurrency(pp.totals.cost * k, profile?.currency)}
            </p>
          ) : null}
          <Card className="divide-y divide-line/70 p-0">
            {ings.map((i) => {
              const f = foodMap.get(i.foodId);
              if (!f) return null;
              const g = Math.round(i.grams * k);
              const m = macrosFromFood(f, g);
              return (
                <div key={i.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-medium">
                      {f.name}
                      {i.note ? <span className="text-muted"> · {i.note}</span> : null}
                    </p>
                    <p className="text-[11.5px] text-muted tabular">
                      {m.kcal} kcal · {m.protein}g P · {formatCurrency(foodCostForGrams(f, g), profile?.currency)}
                    </p>
                  </div>
                  <p className="text-[15px] font-semibold tabular">{g} g</p>
                </div>
              );
            })}
          </Card>
          <Button
            variant="secondary"
            size="sm"
            className="mt-2"
            onClick={async () => {
              const needs = ings
                .map((i) => {
                  const f = foodMap.get(i.foodId);
                  if (!f) return null;
                  return { name: f.name, key: f.groceryKey ?? groceryKey(f.name), grams: Math.round(i.grams * k), unit: (/milk/i.test(f.name) ? "ml" : "g") as "g" | "ml", foodId: f.id };
                })
                .filter((x): x is NonNullable<typeof x> => x !== null);
              const res = await addNeedsToShoppingList(needs);
              toast.success(`${res.added} ingredients added to the shopping list${res.skipped ? ` · ${res.skipped} already in stock` : ""}`);
            }}
          >
            <ShoppingCart /> Add {k !== 1 ? `${scale}× ` : ""}ingredients to shopping list
          </Button>
        </section>

        <section>
          <SectionTitle>Method</SectionTitle>
          <Card className="p-4">
            <ol className="grid gap-3">
              {recipe.instructions.map((step, i) => (
                <li key={i} className="flex gap-3 text-[14px] leading-snug">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-[12px] font-bold text-accent">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </Card>
        </section>

        <section>
          <SectionTitle>Storage & reheating</SectionTitle>
          <Card className="grid gap-3 p-4 text-[13.5px] leading-snug">
            <Row icon={<ThermometerSnowflake className="size-4 text-water" />} title={`Refrigerator: up to ${recipe.fridgeDays} day${recipe.fridgeDays === 1 ? "" : "s"} at ≤4 °C`} body={recipe.storage} />
            <Row
              icon={<Snowflake className="size-4 text-info" />}
              title={recipe.freezerMonths ? `Freezer: up to ${recipe.freezerMonths} month${recipe.freezerMonths === 1 ? "" : "s"} at −18 °C` : "Freezer: not recommended"}
              body={recipe.freezerMonths ? "Freeze in single portions on the day of cooking. Thaw overnight in the fridge, never on the counter." : "Texture or safety suffers when frozen; cook only what you'll eat within the fridge window."}
            />
            <Row icon={<Flame className="size-4 text-warn" />} title="Reheating" body={recipe.reheating} />
            <p className="rounded-[12px] bg-warn/10 px-3 py-2 text-[12.5px] text-warn">Discard any portion kept longer than {recipe.fridgeDays} days refrigerated, or anything that smells sour or looks slimy. Never reheat the same portion twice.</p>
          </Card>
        </section>

        <div className="grid grid-cols-3 gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setDup(false);
              setEditOpen(true);
            }}
          >
            <Pencil /> Edit
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setDup(true);
              setEditOpen(true);
            }}
          >
            <Copy /> Duplicate
          </Button>
          <Button variant="danger" onClick={() => setConfirmDel(true)}>
            <Trash2 /> Delete
          </Button>
        </div>
      </div>

      <RecipeFormSheet open={editOpen} onOpenChange={setEditOpen} recipe={recipe} ingredients={ings} duplicate={dup} onSaved={(nid) => nid !== id && router.replace(`/nutrition/recipes/${nid}`)} />

      <Sheet
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Add to diary"
        description={`${pp.macros.kcal} kcal · ${pp.macros.protein}g protein per portion`}
        footer={
          <Button
            block
            size="lg"
            onClick={async () => {
              await addRecipeEntry(today, mealType, recipe, portions);
              toast.success(`Added ${portions} portion${portions === 1 ? "" : "s"} to ${MEAL_TYPE_LABELS[mealType].toLowerCase()}`);
              setAddOpen(false);
            }}
          >
            Add
          </Button>
        }
      >
        <div className="grid gap-4 py-2">
          <div className="card flex justify-center p-5">
            <Stepper value={portions} onChange={setPortions} step={0.5} min={0.5} max={10} dp={1} unit="portion" size="lg" />
          </div>
          <Select value={mealType} onChange={(e) => setMealType(e.target.value as MealType)}>
            {(Object.keys(MEAL_TYPE_LABELS) as MealType[]).map((mt) => (
              <option key={mt} value={mt}>
                {MEAL_TYPE_LABELS[mt]}
              </option>
            ))}
          </Select>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmDel}
        onOpenChange={setConfirmDel}
        title="Delete recipe?"
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          for (const i of ings) await remove("recipe_ingredients", i.id);
          await remove("recipes", recipe.id);
          router.replace("/nutrition/meal-prep");
        }}
      />
    </Page>
  );
}

function Info({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div>
      <div className="mx-auto mb-1 grid size-7 place-items-center rounded-full bg-elevated text-muted">{icon}</div>
      <p className="text-[13px] font-semibold tabular">{value}</p>
      <p className="text-[10px] uppercase tracking-wide text-muted">{label}</p>
    </div>
  );
}

function Row({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="flex gap-3">
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-muted">{body}</p>
      </div>
    </div>
  );
}
