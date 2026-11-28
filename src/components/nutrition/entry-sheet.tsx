"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Stepper } from "@/components/ui/stepper";
import { Select } from "@/components/ui/input";
import type { MealEntry, MealType } from "@/lib/types";
import { findReplacements, macrosFromFood } from "@/lib/calc/nutrition";
import { deleteEntry, replaceEntry, updateEntryGrams } from "@/lib/nutrition/actions";
import { put } from "@/lib/db/repo";
import { useFoodMap, useFoods } from "@/lib/hooks/use-data";
import { MEAL_TYPE_LABELS } from "@/lib/data/foods";
import { cn, round } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

export function EntrySheet({ entry, onClose }: { entry: MealEntry | null; onClose: () => void }) {
  const foods = useFoods();
  const foodMap = useFoodMap();
  const [grams, setGrams] = useState(entry?.grams ?? 100);
  const [mealType, setMealType] = useState<MealType>(entry?.mealType ?? "lunch");
  const [showReplace, setShowReplace] = useState(false);

  useEffect(() => {
    if (entry) {
      setGrams(entry.grams);
      setMealType(entry.mealType);
      setShowReplace(false);
    }
  }, [entry]);

  const food = entry?.foodId ? foodMap.get(entry.foodId) : undefined;
  const preview = useMemo(() => {
    if (!entry) return null;
    if (food) return macrosFromFood(food, grams);
    const r = grams / Math.max(1, entry.grams);
    return { kcal: round(entry.kcal * r), protein: round(entry.protein * r, 1), carbs: round(entry.carbs * r, 1), fat: round(entry.fat * r, 1), fibre: round(entry.fibre * r, 1) };
  }, [entry, food, grams]);

  const replacements = useMemo(() => (food ? findReplacements(food, grams, foods, 6) : []), [food, grams, foods]);

  if (!entry) return null;

  const save = async () => {
    await updateEntryGrams(entry, grams);
    if (mealType !== entry.mealType) await put<MealEntry>("meal_entries", { ...entry, grams, mealType });
    haptic("success");
    onClose();
  };

  return (
    <Sheet
      open={!!entry}
      onOpenChange={(o) => !o && onClose()}
      title={entry.name}
      description={food ? `${food.servingLabel} = ${food.servingGrams} g` : "Recipe portion"}
      footer={
        <div className="flex gap-2">
          <Button
            variant="danger"
            size="lg"
            onClick={async () => {
              await deleteEntry(entry.id);
              haptic("warning");
              toast.success("Removed");
              onClose();
            }}
          >
            <Trash2 />
          </Button>
          <Button block size="lg" onClick={save}>
            Save
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 py-2">
        <div className="card flex flex-col items-center gap-3 p-5">
          <Stepper value={grams} onChange={setGrams} step={food && food.servingGrams < 100 ? 5 : 25} min={1} max={3000} unit="g" size="lg" />
          {food ? (
            <div className="flex gap-2">
              {[0.5, 1, 1.5, 2].map((x) => (
                <button key={x} onClick={() => setGrams(round(food.servingGrams * x))} className="h-8 rounded-full bg-elevated px-3 text-[12.5px] font-medium active:scale-95">
                  {x}× serving
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {preview ? (
          <div className="grid grid-cols-5 gap-1 rounded-[14px] bg-card p-3 text-center">
            {[
              ["kcal", preview.kcal, "text-fg"],
              ["Protein", `${preview.protein}g`, "text-protein"],
              ["Carbs", `${preview.carbs}g`, "text-carbs"],
              ["Fat", `${preview.fat}g`, "text-fat"],
              ["Fibre", `${preview.fibre}g`, "text-fibre"],
            ].map(([l, v, c]) => (
              <div key={l as string}>
                <p className={cn("text-[16px] font-bold tabular", c as string)}>{v}</p>
                <p className="text-[10px] uppercase tracking-wide text-muted">{l}</p>
              </div>
            ))}
          </div>
        ) : null}
        <div>
          <p className="mb-2 px-1 text-[12px] font-medium uppercase tracking-wide text-muted">Move to</p>
          <Select value={mealType} onChange={(e) => setMealType(e.target.value as MealType)}>
            {(Object.keys(MEAL_TYPE_LABELS) as MealType[]).map((mt) => (
              <option key={mt} value={mt}>
                {MEAL_TYPE_LABELS[mt]}
              </option>
            ))}
          </Select>
        </div>
        {food ? (
          <div>
            <button onClick={() => setShowReplace((v) => !v)} className="flex w-full items-center justify-between rounded-[14px] bg-card px-4 py-3 text-left">
              <span className="flex items-center gap-2 text-[15px] font-medium">
                <ArrowLeftRight className="size-4 text-accent" /> Smart replace
              </span>
              <span className="text-[12px] text-muted">matches protein & calories</span>
            </button>
            {showReplace ? (
              <div className="mt-2 grid gap-1.5 animate-fade-in">
                {replacements.map((r) => (
                  <button
                    key={r.food.id}
                    onClick={async () => {
                      await replaceEntry(entry, r.food, r.grams);
                      haptic("success");
                      toast.success(`Replaced with ${r.food.name}`);
                      onClose();
                    }}
                    className="flex items-center justify-between rounded-[12px] bg-elevated/60 px-3 py-2.5 text-left active:bg-elevated"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-medium">{r.food.name}</p>
                      <p className="text-[12px] text-muted tabular">
                        {r.grams} g · {r.macros.kcal} kcal · {r.macros.protein}g P
                      </p>
                    </div>
                    <div className="text-right text-[11px] tabular">
                      <p className={r.deltaKcal > 0 ? "text-warn" : "text-accent"}>
                        {r.deltaKcal > 0 ? "+" : ""}
                        {r.deltaKcal} kcal
                      </p>
                      <p className={r.deltaProtein < 0 ? "text-warn" : "text-accent"}>
                        {r.deltaProtein > 0 ? "+" : ""}
                        {r.deltaProtein}g P
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}
