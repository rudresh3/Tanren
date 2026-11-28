"use client";

import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Chip } from "@/components/ui/segmented";
import { FoodPicker, type PickedItem } from "@/components/nutrition/food-picker";
import { db } from "@/lib/db";
import { put, remove } from "@/lib/db/repo";
import { recipeSchema, type RecipeForm } from "@/lib/schemas";
import type { MealType, Recipe, RecipeIngredient } from "@/lib/types";
import { MEAL_TYPE_LABELS } from "@/lib/data/foods";
import { useFoodMap, useToday } from "@/lib/hooks/use-data";
import { macrosFromFood } from "@/lib/calc/nutrition";
import { haptic } from "@/lib/haptics";

type Ing = { foodId: string; grams: number; note?: string };

export function RecipeFormSheet({ open, onOpenChange, recipe, ingredients, duplicate, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; recipe?: Recipe | null; ingredients?: RecipeIngredient[]; duplicate?: boolean; onSaved?: (id: string) => void }) {
  const foodMap = useFoodMap();
  const today = useToday();
  const [ings, setIngs] = useState<Ing[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);

  const form = useForm<RecipeForm>({
    resolver: zodResolver(recipeSchema),
    defaultValues: {
      name: "",
      description: "",
      portions: 4,
      prepMinutes: 15,
      cookMinutes: 25,
      fridgeDays: 3,
      freezerMonths: 0,
      storage: "Airtight container, refrigerator ≤4 °C.",
      reheating: "Reheat one portion until steaming hot. Do not reheat twice.",
      instructions: "",
      mealTypes: ["lunch", "dinner"],
    },
  });

  useEffect(() => {
    if (!open) return;
    if (recipe) {
      form.reset({
        name: duplicate ? `${recipe.name} (copy)` : recipe.name,
        description: recipe.description ?? "",
        portions: recipe.portions,
        prepMinutes: recipe.prepMinutes,
        cookMinutes: recipe.cookMinutes,
        fridgeDays: recipe.fridgeDays,
        freezerMonths: recipe.freezerMonths ?? 0,
        storage: recipe.storage,
        reheating: recipe.reheating,
        instructions: recipe.instructions.join("\n"),
        mealTypes: recipe.mealTypes,
      });
      setIngs((ingredients ?? []).map((i) => ({ foodId: i.foodId, grams: i.grams, note: i.note })));
    } else {
      form.reset();
      setIngs([]);
    }
  }, [open, recipe, ingredients, duplicate, form]);

  const onSubmit = async (v: RecipeForm) => {
    if (!ings.length) {
      toast.error("Add at least one ingredient.");
      return;
    }
    const editing = !!recipe && !duplicate;
    const saved = await put<Recipe>("recipes", {
      id: editing ? recipe?.id : undefined,
      createdAt: editing ? recipe?.createdAt : undefined,
      name: v.name,
      description: v.description || undefined,
      portions: v.portions,
      prepMinutes: v.prepMinutes,
      cookMinutes: v.cookMinutes,
      instructions: v.instructions.split("\n").map((s) => s.trim()).filter(Boolean),
      mealTypes: v.mealTypes,
      tags: recipe?.tags ?? ["custom"],
      storage: v.storage,
      fridgeDays: v.fridgeDays,
      freezerMonths: v.freezerMonths ? v.freezerMonths : null,
      reheating: v.reheating,
      isMealPrep: true,
      isCustom: true,
      source: "user",
    });
    if (editing && recipe) {
      const old = await db.recipe_ingredients.where("recipeId").equals(recipe.id).toArray();
      for (const o of old) await remove("recipe_ingredients", o.id);
    }
    for (const i of ings) await put<RecipeIngredient>("recipe_ingredients", { recipeId: saved.id, foodId: i.foodId, grams: i.grams, note: i.note });
    haptic("success");
    toast.success(editing ? "Recipe updated" : "Recipe saved");
    onOpenChange(false);
    onSaved?.(saved.id);
  };

  const onPick = (item: PickedItem) => {
    if (!item.food) {
      toast("Recipes can't be nested — pick an ingredient instead.");
      return;
    }
    setIngs((l) => [...l, { foodId: item.food!.id, grams: item.grams }]);
  };

  const { register, control, formState: { errors } } = form;
  const totals = ings.reduce(
    (a, i) => {
      const f = foodMap.get(i.foodId);
      if (!f) return a;
      const m = macrosFromFood(f, i.grams);
      return { kcal: a.kcal + m.kcal, protein: a.protein + m.protein };
    },
    { kcal: 0, protein: 0 }
  );
  const portions = Number(form.watch("portions")) || 1;

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        height="full"
        title={recipe && !duplicate ? "Edit recipe" : "New recipe"}
        footer={
          <Button block size="lg" onClick={form.handleSubmit(onSubmit)} loading={form.formState.isSubmitting}>
            Save recipe
          </Button>
        }
      >
        <form className="grid gap-4 py-2" onSubmit={form.handleSubmit(onSubmit)}>
          <Field label="Name">
            <Input placeholder="e.g. Chana masala" {...register("name")} error={errors.name?.message} />
          </Field>
          <Field label="Description">
            <Input placeholder="One line" {...register("description")} />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Portions">
              <Input type="number" {...register("portions")} error={errors.portions?.message} />
            </Field>
            <Field label="Prep">
              <Input type="number" suffix="min" {...register("prepMinutes")} />
            </Field>
            <Field label="Cook">
              <Input type="number" suffix="min" {...register("cookMinutes")} />
            </Field>
          </div>
          <Field label="Meals">
            <Controller
              control={control}
              name="mealTypes"
              render={({ field }) => (
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(MEAL_TYPE_LABELS) as MealType[]).map((mt) => (
                    <Chip key={mt} active={field.value.includes(mt)} onClick={() => field.onChange(field.value.includes(mt) ? field.value.filter((x) => x !== mt) : [...field.value, mt])}>
                      {MEAL_TYPE_LABELS[mt]}
                    </Chip>
                  ))}
                </div>
              )}
            />
          </Field>

          <div className="card p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Ingredients (raw)</p>
              <span className="text-[12px] text-muted tabular">
                {Math.round(totals.kcal / portions)} kcal · {Math.round(totals.protein / portions)}g P / portion
              </span>
            </div>
            <div className="grid gap-1.5">
              {ings.map((i, idx) => {
                const f = foodMap.get(i.foodId);
                return (
                  <div key={idx} className="flex items-center gap-2 rounded-[12px] bg-elevated px-3 py-2">
                    <p className="min-w-0 flex-1 truncate text-[14px]">{f?.name ?? "Unknown"}</p>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={i.grams}
                      onChange={(e) => {
                        const g = Number(e.target.value);
                        setIngs((l) => l.map((x, j) => (j === idx ? { ...x, grams: g } : x)));
                      }}
                      className="w-20 rounded-[8px] bg-card px-2 py-1.5 text-right text-[16px] tabular outline-none"
                    />
                    <span className="text-[12px] text-muted">g</span>
                    <button type="button" onClick={() => setIngs((l) => l.filter((_, j) => j !== idx))} className="text-muted-2" aria-label="Remove">
                      <X className="size-4" />
                    </button>
                  </div>
                );
              })}
            </div>
            <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => setPickerOpen(true)}>
              <Plus /> Add ingredient
            </Button>
          </div>

          <Field label="Instructions" hint="one step per line">
            <Textarea {...register("instructions")} error={errors.instructions?.message} className="min-h-[120px]" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fridge life" hint="max 4 days">
              <Input type="number" suffix="days" {...register("fridgeDays")} error={errors.fridgeDays?.message} />
            </Field>
            <Field label="Freezer" hint="0 = don't freeze">
              <Input type="number" suffix="months" {...register("freezerMonths")} />
            </Field>
          </div>
          <Field label="Storage">
            <Textarea {...register("storage")} className="min-h-[64px]" />
          </Field>
          <Field label="Reheating">
            <Textarea {...register("reheating")} className="min-h-[64px]" />
          </Field>
        </form>
      </Sheet>
      <FoodPicker open={pickerOpen} onOpenChange={setPickerOpen} date={today} mealType="lunch" onMealTypeChange={() => {}} onPick={onPick} hideMealTypes />
    </>
  );
}
