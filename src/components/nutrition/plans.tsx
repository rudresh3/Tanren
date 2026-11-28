"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { CalendarDays, Check, Plus, ShoppingCart, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, SectionTitle } from "@/components/ui/card";
import { Chip } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/dialog";
import { FoodPicker, type PickedItem } from "@/components/nutrition/food-picker";
import { db } from "@/lib/db";
import { put, remove } from "@/lib/db/repo";
import type { MealPlan, MealPlanDay, MealType } from "@/lib/types";
import { useFoodMap, useGoals, useToday } from "@/lib/hooks/use-data";
import { applyPlanDay } from "@/lib/nutrition/actions";
import { addNeedsToShoppingList, groceryKey } from "@/lib/grocery/actions";
import { ALL_MEAL_TYPES, useMealSlots } from "@/lib/nutrition/slots";
import { macrosFromFood, recipePerPortion, sumMacros, roundMacros } from "@/lib/calc/nutrition";
import { MEAL_TYPE_LABELS } from "@/lib/data/foods";
import { WEEKDAYS, WEEKDAYS_SHORT, dayOfWeek, shiftDateKey } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
type PlanItem = { foodId?: string; recipeId?: string; grams: number };

function emptyDays(): MealPlanDay[] {
  return DAY_ORDER.map((d) => ({ day: d, meals: {} }));
}

export function Plans() {
  const plans = useLiveQuery(() => db.meal_plans.where("kind").equals("weekly").toArray(), []) ?? [];
  const [active, setActive] = useState<MealPlan | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [name, setName] = useState("");

  const create = async () => {
    const p = await put<MealPlan>("meal_plans", { name: name.trim() || "My weekly plan", kind: "weekly", days: emptyDays() });
    setNewOpen(false);
    setName("");
    setActive(p);
  };

  if (active) return <PlanEditor plan={active} onBack={() => setActive(null)} />;

  return (
    <Page
      title="Weekly plans"
      back="/nutrition"
      right={
        <Button size="icon" onClick={() => setNewOpen(true)} aria-label="New plan">
          <Plus />
        </Button>
      }
    >
      {plans.length ? (
        <div className="grid gap-2">
          {plans.map((p) => {
            const items = p.days.reduce((a, d) => a + ALL_MEAL_TYPES.reduce((b, m) => b + (d.meals[m]?.length ?? 0), 0), 0);
            return (
              <Card key={p.id} onClick={() => setActive(p)} className="flex items-center gap-3">
                <div className="grid size-11 place-items-center rounded-[12px] bg-accent-soft text-accent">
                  <CalendarDays className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-semibold">{p.name}</p>
                  <p className="text-[12.5px] text-muted">{items} planned items across the week</p>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState icon={<CalendarDays />} title="No weekly plans yet" description="Plan meals for each weekday, then apply any day to your diary with one tap." action={<Button onClick={() => setNewOpen(true)}>Create a plan</Button>} />
      )}
      <Sheet
        open={newOpen}
        onOpenChange={setNewOpen}
        title="New weekly plan"
        footer={
          <Button block size="lg" onClick={create}>
            Create
          </Button>
        }
      >
        <div className="py-2">
          <Input placeholder="e.g. Cut week A" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
      </Sheet>
    </Page>
  );
}

function PlanEditor({ plan: initial, onBack }: { plan: MealPlan; onBack: () => void }) {
  const plan = useLiveQuery(() => db.meal_plans.get(initial.id), [initial.id]) ?? initial;
  const foodMap = useFoodMap();
  const goals = useGoals();
  const today = useToday();
  const router = useRouter();
  const slots = useMealSlots();
  const recipes = useLiveQuery(() => db.recipes.toArray(), []) ?? [];
  const recipeIngs = useLiveQuery(() => db.recipe_ingredients.toArray(), []) ?? [];
  const [day, setDay] = useState<number>(dayOfWeek(today));
  const [picker, setPicker] = useState<MealType | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);
  const [listBusy, setListBusy] = useState(false);

  const d: MealPlanDay = plan.days.find((x) => x.day === day) ?? { day, meals: {} };
  const itemsFor = (pd: MealPlanDay, mt: MealType): PlanItem[] => pd.meals[mt] ?? [];
  // Show enabled slots plus any slot that already has planned items
  const visibleSlots = useMemo(() => [...slots, ...ALL_MEAL_TYPES.filter((m) => !slots.includes(m) && (d.meals[m]?.length ?? 0) > 0)], [slots, d]);

  const recipeMacros = useMemo(() => {
    const map = new Map<string, { kcal: number; protein: number; carbs: number; fat: number; fibre: number; grams: number }>();
    for (const r of recipes) {
      const ings = recipeIngs.filter((i) => i.recipeId === r.id);
      const pp = recipePerPortion(r, ings, foodMap);
      map.set(r.id, { ...pp.macros, grams: pp.grams });
    }
    return map;
  }, [recipes, recipeIngs, foodMap]);

  const itemMacros = (it: PlanItem) => {
    if (it.foodId) {
      const f = foodMap.get(it.foodId);
      return f ? macrosFromFood(f, it.grams) : null;
    }
    if (it.recipeId) {
      const rm = recipeMacros.get(it.recipeId);
      if (!rm) return null;
      const ratio = rm.grams ? it.grams / rm.grams : 1;
      return { kcal: Math.round(rm.kcal * ratio), protein: Math.round(rm.protein * ratio), carbs: Math.round(rm.carbs * ratio), fat: Math.round(rm.fat * ratio), fibre: Math.round(rm.fibre * ratio) };
    }
    return null;
  };
  const itemName = (it: PlanItem) => (it.foodId ? foodMap.get(it.foodId)?.name : recipes.find((r) => r.id === it.recipeId)?.name) ?? "Unknown";

  const dayTotals = roundMacros(sumMacros(ALL_MEAL_TYPES.flatMap((m) => itemsFor(d, m).map(itemMacros).filter(Boolean) as Array<ReturnType<typeof macrosFromFood>>)));

  const savePlanDay = async (nd: MealPlanDay) => {
    const days = plan.days.some((x) => x.day === nd.day) ? plan.days.map((x) => (x.day === nd.day ? nd : x)) : [...plan.days, nd];
    await put<MealPlan>("meal_plans", { ...plan, days });
  };

  const onPick = async (item: PickedItem) => {
    if (!picker) return;
    const entry: PlanItem | null = item.food ? { foodId: item.food.id, grams: item.grams } : item.recipe ? { recipeId: item.recipe.id, grams: Math.round((recipeMacros.get(item.recipe.id)?.grams ?? 200) * (item.portions ?? 1)) } : null;
    if (!entry) return;
    await savePlanDay({ ...d, meals: { ...d.meals, [picker]: [...itemsFor(d, picker), entry] } });
    toast.success(`Added to ${WEEKDAYS[day]} ${MEAL_TYPE_LABELS[picker].toLowerCase()}`);
  };

  const removeItem = async (mt: MealType, idx: number) => {
    haptic("warning");
    await savePlanDay({ ...d, meals: { ...d.meals, [mt]: itemsFor(d, mt).filter((_, i) => i !== idx) } });
  };

  /**
   * Shopping list for the whole week: raw ingredients add directly; recipes add their ingredients
   * scaled to the planned grams; prepared dishes (idli, sambar…) have no gram breakdown, so they're
   * counted and flagged for manual items.
   */
  const weekShoppingList = async () => {
    setListBusy(true);
    try {
      const needs = new Map<string, { name: string; key: string; grams: number; unit: "g" | "ml"; foodId?: string }>();
      const prepared = new Set<string>();
      const add = (f: NonNullable<ReturnType<typeof foodMap.get>>, grams: number) => {
        const key = f.groceryKey ?? groceryKey(f.name);
        const cur = needs.get(key);
        needs.set(key, { name: f.name, key, grams: (cur?.grams ?? 0) + grams, unit: /milk/i.test(f.name) ? "ml" : "g", foodId: f.id });
      };
      for (const pd of plan.days) {
        for (const mt of ALL_MEAL_TYPES) {
          for (const it of itemsFor(pd, mt)) {
            if (it.foodId) {
              const f = foodMap.get(it.foodId);
              if (!f) continue;
              if (f.isRaw) add(f, it.grams);
              else prepared.add(f.name);
            } else if (it.recipeId) {
              const r = recipes.find((x) => x.id === it.recipeId);
              const rm = recipeMacros.get(it.recipeId);
              if (!r || !rm) continue;
              const portionsPlanned = rm.grams ? it.grams / rm.grams : 1;
              for (const ing of recipeIngs.filter((i) => i.recipeId === r.id)) {
                const f = foodMap.get(ing.foodId);
                if (f) add(f, (ing.grams / r.portions) * portionsPlanned);
              }
            }
          }
        }
      }
      if (!needs.size) {
        toast(prepared.size ? `Only prepared dishes are planned (${[...prepared].slice(0, 3).join(", ")}…). Plan raw ingredients or recipes to get quantities.` : "Nothing planned yet.");
        return;
      }
      const res = await addNeedsToShoppingList([...needs.values()].map((n) => ({ ...n, grams: Math.round(n.grams) })));
      haptic("success");
      toast.success(`${res.added} ingredients added to the shopping list${res.skipped ? ` · ${res.skipped} already in stock` : ""}${prepared.size ? ` · ${prepared.size} prepared dish${prepared.size === 1 ? "" : "es"} need manual items` : ""}`, {
        action: { label: "Open", onClick: () => router.push("/more/grocery?tab=list") },
      });
    } finally {
      setListBusy(false);
    }
  };

  return (
    <Page
      title={plan.name}
      subtitle="Weekly plan"
      back
      right={
        <Button size="icon" variant="danger" onClick={() => setConfirmDel(true)} aria-label="Delete plan">
          <Trash2 />
        </Button>
      }
    >
      <div className="grid gap-3">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {DAY_ORDER.map((dd) => {
            const count = ALL_MEAL_TYPES.reduce((a, m) => a + (plan.days.find((x) => x.day === dd)?.meals[m]?.length ?? 0), 0);
            return (
              <Chip key={dd} active={dd === day} onClick={() => setDay(dd)}>
                {WEEKDAYS_SHORT[dd]}
                {count ? <span className={cn("ml-1 text-[11px]", dd === day ? "text-on-accent/60" : "text-muted")}>{count}</span> : null}
              </Chip>
            );
          })}
        </div>

        <Card className="flex items-center justify-between">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-wide text-muted">{WEEKDAYS[day]} total</p>
            <p className="text-[20px] font-bold tabular">
              {dayTotals.kcal} <span className="text-[13px] font-medium text-muted">kcal</span>
              {goals ? <span className="ml-2 text-[13px] font-medium text-muted">/ {goals.calorieTarget}</span> : null}
            </p>
            <p className="text-[12.5px] text-muted tabular">
              <span className="text-protein">{dayTotals.protein}g P</span> · {dayTotals.carbs}g C · {dayTotals.fat}g F · {dayTotals.fibre}g Fb
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <Button size="sm" variant="subtle" onClick={() => setApplyOpen(true)}>
              Apply to diary
            </Button>
            <Button size="sm" variant="secondary" loading={listBusy} onClick={weekShoppingList}>
              <ShoppingCart /> Week&apos;s list
            </Button>
          </div>
        </Card>

        {visibleSlots.map((mt) => {
          const list = itemsFor(d, mt);
          return (
            <section key={mt}>
              <SectionTitle
                action={
                  <button onClick={() => setPicker(mt)} className="grid size-8 place-items-center rounded-full bg-accent text-on-accent active:scale-95" aria-label="Add">
                    <Plus className="size-4" />
                  </button>
                }
              >
                {MEAL_TYPE_LABELS[mt]}
              </SectionTitle>
              {list.length ? (
                <Card className="divide-y divide-line/70 p-0">
                  {list.map((it, i) => {
                    const m = itemMacros(it);
                    return (
                      <div key={i} className="flex items-center gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px] font-medium">{itemName(it)}</p>
                          <p className="text-[12px] text-muted tabular">
                            {it.grams} g{m ? ` · ${m.kcal} kcal · ${m.protein}g P` : ""}
                          </p>
                        </div>
                        <button onClick={() => removeItem(mt, i)} className="grid size-8 place-items-center rounded-full text-muted-2 active:bg-elevated" aria-label="Remove">
                          <X className="size-4" />
                        </button>
                      </div>
                    );
                  })}
                </Card>
              ) : (
                <button onClick={() => setPicker(mt)} className="flex w-full items-center justify-center gap-2 rounded-[16px] border border-dashed border-line py-3.5 text-[14px] text-muted">
                  <Plus className="size-4" /> Plan {MEAL_TYPE_LABELS[mt].toLowerCase()}
                </button>
              )}
            </section>
          );
        })}
      </div>

      <FoodPicker open={picker !== null} onOpenChange={(o) => !o && setPicker(null)} date={today} mealType={picker ?? "lunch"} onMealTypeChange={() => {}} onPick={onPick} hideMealTypes />

      <Sheet open={applyOpen} onOpenChange={setApplyOpen} title={`Apply ${WEEKDAYS[day]}'s plan`} description="Existing entries for that date will be replaced.">
        <div className="grid gap-2 py-2">
          {[0, 1, 2].map((offset) => {
            const date = shiftDateKey(today, offset);
            return (
              <Button
                key={date}
                variant="secondary"
                size="lg"
                block
                onClick={async () => {
                  const n = await applyPlanDay(plan, day, date, true);
                  haptic("success");
                  toast.success(`Applied ${n} items to ${offset === 0 ? "today" : offset === 1 ? "tomorrow" : date}`);
                  setApplyOpen(false);
                }}
              >
                <Check /> {offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : `Day after (${WEEKDAYS_SHORT[dayOfWeek(date)]})`}
              </Button>
            );
          })}
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmDel}
        onOpenChange={setConfirmDel}
        title="Delete this plan?"
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          await remove("meal_plans", plan.id);
          onBack();
        }}
      />
    </Page>
  );
}
