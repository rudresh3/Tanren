"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Chip, Segmented } from "@/components/ui/segmented";
import { put } from "@/lib/db/repo";
import { foodSchema, type FoodForm } from "@/lib/schemas";
import type { Food, FoodCategory, MealType } from "@/lib/types";
import { FOOD_CATEGORY_LABELS, MEAL_TYPE_LABELS } from "@/lib/data/foods";
import { groceryKey } from "@/lib/grocery/actions";
import { haptic } from "@/lib/haptics";

export function FoodFormSheet({ open, onOpenChange, food, duplicate }: { open: boolean; onOpenChange: (o: boolean) => void; food?: Food | null; duplicate?: boolean }) {
  const form = useForm<FoodForm>({
    resolver: zodResolver(foodSchema),
    defaultValues: {
      name: "",
      category: "snack",
      mealTypes: ["snack"],
      isRaw: false,
      servingLabel: "1 serving",
      servingGrams: 100,
      kcal: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fibre: 0,
      costPerServing: 0,
      ingredients: "",
      preparation: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    if (food) {
      form.reset({
        name: duplicate ? `${food.name} (copy)` : food.name,
        category: food.category,
        mealTypes: food.mealTypes,
        isRaw: food.isRaw,
        servingLabel: food.servingLabel,
        servingGrams: food.servingGrams,
        kcal: food.per100.kcal,
        protein: food.per100.protein,
        carbs: food.per100.carbs,
        fat: food.per100.fat,
        fibre: food.per100.fibre,
        costPerServing: food.costPerServing,
        ingredients: food.ingredients?.join(", ") ?? "",
        preparation: food.preparation ?? "",
      });
    } else {
      form.reset();
    }
  }, [open, food, duplicate, form]);

  const onSubmit = async (v: FoodForm) => {
    const editing = !!food && !duplicate;
    await put<Food>("foods", {
      id: editing ? food?.id : undefined,
      createdAt: editing ? food?.createdAt : undefined,
      name: v.name,
      category: v.category as FoodCategory,
      mealTypes: v.mealTypes,
      isRaw: v.isRaw,
      servingLabel: v.servingLabel,
      servingGrams: v.servingGrams,
      per100: { kcal: v.kcal, protein: v.protein, carbs: v.carbs, fat: v.fat, fibre: v.fibre },
      costPerServing: v.costPerServing,
      ingredients: v.ingredients ? v.ingredients.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
      preparation: v.preparation || undefined,
      source: "user",
      sourceRef: editing && food?.source !== "user" ? `Edited by you (was: ${food?.sourceRef ?? food?.source})` : "Entered by you",
      isCustom: true,
      isFavourite: food?.isFavourite ?? false,
      tags: food?.tags,
      groceryKey: v.isRaw ? food?.groceryKey ?? groceryKey(v.name) : food?.groceryKey,
      nameLocal: food?.nameLocal,
    });
    haptic("success");
    toast.success(editing ? "Food updated" : "Food added");
    onOpenChange(false);
  };

  const { register, control, formState: { errors }, watch } = form;
  const per100 = watch(["kcal", "protein", "carbs", "fat"]);
  const kcalFromMacros = Math.round(Number(per100[1]) * 4 + Number(per100[2]) * 4 + Number(per100[3]) * 9);
  const mismatch = Number(per100[0]) > 0 && Math.abs(kcalFromMacros - Number(per100[0])) / Number(per100[0]) > 0.2;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      height="full"
      title={food && !duplicate ? "Edit food" : "New food"}
      description="Values are per 100 g — copy them from the label or a trusted database."
      footer={
        <Button block size="lg" onClick={form.handleSubmit(onSubmit)} loading={form.formState.isSubmitting}>
          Save food
        </Button>
      }
    >
      <form className="grid gap-4 py-2" onSubmit={form.handleSubmit(onSubmit)}>
        <Field label="Name">
          <Input placeholder="e.g. Ragi idli" {...register("name")} error={errors.name?.message} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <Select value={field.value} onChange={field.onChange}>
                  {(Object.keys(FOOD_CATEGORY_LABELS) as FoodCategory[]).map((c) => (
                    <option key={c} value={c}>
                      {FOOD_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </Select>
              )}
            />
          </Field>
          <Field label="Type">
            <Controller
              control={control}
              name="isRaw"
              render={({ field }) => <Segmented value={field.value ? "raw" : "dish"} onChange={(v) => field.onChange(v === "raw")} options={[{ value: "dish", label: "Dish" }, { value: "raw", label: "Ingredient" }]} />}
            />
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
          {errors.mealTypes ? <p className="mt-1.5 px-1 text-[12px] text-danger">{errors.mealTypes.message}</p> : null}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Serving label">
            <Input placeholder="1 idli" {...register("servingLabel")} error={errors.servingLabel?.message} />
          </Field>
          <Field label="Serving weight">
            <Input type="number" suffix="g" {...register("servingGrams")} error={errors.servingGrams?.message} />
          </Field>
        </div>
        <div className="card p-4">
          <p className="mb-3 text-[12px] font-semibold uppercase tracking-wide text-muted">Nutrition per 100 g</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Calories">
              <Input type="number" suffix="kcal" {...register("kcal")} error={errors.kcal?.message} />
            </Field>
            <Field label="Protein">
              <Input type="number" step="0.1" suffix="g" {...register("protein")} error={errors.protein?.message} />
            </Field>
            <Field label="Carbs">
              <Input type="number" step="0.1" suffix="g" {...register("carbs")} error={errors.carbs?.message} />
            </Field>
            <Field label="Fat">
              <Input type="number" step="0.1" suffix="g" {...register("fat")} error={errors.fat?.message} />
            </Field>
            <Field label="Fibre">
              <Input type="number" step="0.1" suffix="g" {...register("fibre")} error={errors.fibre?.message} />
            </Field>
            <Field label="Cost per serving">
              <Input type="number" step="0.5" prefix="₹" {...register("costPerServing")} error={errors.costPerServing?.message} />
            </Field>
          </div>
          {mismatch ? <p className="mt-3 text-[12px] text-warn">Heads-up: macros imply ≈{kcalFromMacros} kcal, which differs from the calories entered by more than 20%. Double-check the label.</p> : null}
        </div>
        <Field label="Ingredients" hint="comma separated">
          <Input placeholder="Rice, urad dal, salt" {...register("ingredients")} />
        </Field>
        <Field label="Preparation">
          <Textarea placeholder="How it's made (optional)" {...register("preparation")} className="min-h-[80px]" />
        </Field>
      </form>
    </Sheet>
  );
}
