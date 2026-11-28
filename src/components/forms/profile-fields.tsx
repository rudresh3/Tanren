"use client";

import { Controller, type UseFormReturn } from "react-hook-form";
import { Field, Input, Select } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { TagInput } from "@/components/forms/tag-input";
import { ACTIVITY_LABELS } from "@/lib/calc/body";
import type { ProfileForm } from "@/lib/schemas";
import { cn } from "@/lib/utils";

type F = UseFormReturn<ProfileForm>;

export function OptionCards<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string; hint?: string }>;
}) {
  return (
    <div className="grid gap-2">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn("flex items-center justify-between rounded-[16px] px-4 py-3.5 text-left transition-all active:scale-[0.98]", active ? "bg-accent text-black" : "bg-elevated")}
          >
            <div>
              <div className="text-[15px] font-semibold">{o.label}</div>
              {o.hint ? <div className={cn("text-[12.5px]", active ? "text-black/70" : "text-muted")}>{o.hint}</div> : null}
            </div>
            <div className={cn("size-5 rounded-full border-2", active ? "border-black bg-black" : "border-muted-2")} />
          </button>
        );
      })}
    </div>
  );
}

export function AboutFields({ form }: { form: F }) {
  const { register, formState: { errors }, control } = form;
  return (
    <div className="grid gap-4">
      <Field label="Name">
        <Input placeholder="What should we call you?" autoComplete="given-name" {...register("name")} error={errors.name?.message} />
      </Field>
      <Field label="Age">
        <Input type="number" placeholder="30" suffix="years" {...register("age")} error={errors.age?.message} />
      </Field>
      <Field label="Gender" hint="Used only for the BMR formula">
        <Controller
          control={control}
          name="gender"
          render={({ field }) => (
            <Segmented
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: "male", label: "Male" },
                { value: "female", label: "Female" },
                { value: "other", label: "Other" },
                { value: "unspecified", label: "Skip" },
              ]}
            />
          )}
        />
      </Field>
    </div>
  );
}

export function BodyFields({ form }: { form: F }) {
  const { register, formState: { errors } } = form;
  return (
    <div className="grid gap-4">
      <Field label="Height">
        <Input type="number" placeholder="175" suffix="cm" {...register("heightCm")} error={errors.heightCm?.message} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Current weight">
          <Input type="number" step="0.1" placeholder="92.5" suffix="kg" {...register("startWeightKg")} error={errors.startWeightKg?.message} />
        </Field>
        <Field label="Target weight">
          <Input type="number" step="0.1" placeholder="86" suffix="kg" {...register("targetWeightKg")} error={errors.targetWeightKg?.message} />
        </Field>
      </div>
    </div>
  );
}

export function ChallengeFields({ form }: { form: F }) {
  const { register, formState: { errors }, control } = form;
  return (
    <div className="grid gap-4">
      <Field label="Duration">
        <Controller
          control={control}
          name="durationDays"
          render={({ field }) => (
            <Segmented
              value={String(field.value)}
              onChange={(v) => field.onChange(Number(v))}
              options={[
                { value: "60", label: "60 days" },
                { value: "100", label: "100 days" },
                { value: "120", label: "120 days" },
              ]}
            />
          )}
        />
        <div className="mt-2">
          <Input type="number" suffix="days" {...register("durationDays")} error={errors.durationDays?.message} />
        </div>
      </Field>
      <Field label="Start date">
        <Input type="date" {...register("startDate")} error={errors.startDate?.message} />
      </Field>
    </div>
  );
}

export function LifestyleFields({ form }: { form: F }) {
  const { control } = form;
  return (
    <div className="grid gap-5">
      <Field label="Daily activity (outside the gym)" hint="training is added from your split">
        <Controller
          control={control}
          name="activityLevel"
          render={({ field }) => (
            <OptionCards
              value={field.value}
              onChange={field.onChange}
              options={(Object.keys(ACTIVITY_LABELS) as Array<keyof typeof ACTIVITY_LABELS>).map((k) => ({ value: k, label: ACTIVITY_LABELS[k].label, hint: ACTIVITY_LABELS[k].hint }))}
            />
          )}
        />
      </Field>
      <Field label="Workout experience">
        <Controller
          control={control}
          name="experience"
          render={({ field }) => (
            <Segmented
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: "beginner", label: "Beginner" },
                { value: "intermediate", label: "Intermediate" },
                { value: "advanced", label: "Advanced" },
              ]}
            />
          )}
        />
      </Field>
      <Field label="Preferred workout time">
        <Controller
          control={control}
          name="workoutTime"
          render={({ field }) => (
            <Select value={field.value} onChange={field.onChange}>
              <option value="early_morning">Early morning (5–7 am)</option>
              <option value="morning">Morning (7–10 am)</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening (5–8 pm)</option>
              <option value="night">Night (after 8 pm)</option>
            </Select>
          )}
        />
      </Field>
      <Field label="Available equipment">
        <Controller
          control={control}
          name="equipment"
          render={({ field }) => (
            <TagInput value={field.value} onChange={field.onChange} suggestions={["Full gym", "Dumbbells", "Barbell", "Cables", "Resistance bands", "Pull-up bar", "Bodyweight only"]} placeholder="e.g. Dumbbells" />
          )}
        />
      </Field>
    </div>
  );
}

export function FoodFields({ form }: { form: F }) {
  const { control } = form;
  return (
    <div className="grid gap-5">
      <Field label="Dietary preference">
        <Controller
          control={control}
          name="dietaryPreference"
          render={({ field }) => (
            <OptionCards
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: "vegetarian", label: "Vegetarian", hint: "Dairy yes, eggs no" },
                { value: "lacto_vegetarian", label: "Lacto-vegetarian", hint: "Same as vegetarian; dairy OK" },
                { value: "eggetarian", label: "Eggetarian", hint: "Vegetarian + eggs" },
                { value: "vegan", label: "Vegan", hint: "No dairy — tofu, soya, legumes" },
                { value: "jain", label: "Jain", hint: "No root vegetables" },
              ]}
            />
          )}
        />
      </Field>
      <Field label="Food allergies">
        <Controller control={control} name="allergies" render={({ field }) => <TagInput value={field.value} onChange={field.onChange} suggestions={["Peanuts", "Tree nuts", "Soy", "Gluten", "Lactose", "Sesame"]} placeholder="e.g. Peanuts" />} />
      </Field>
      <Field label="Food restrictions">
        <Controller control={control} name="restrictions" render={({ field }) => <TagInput value={field.value} onChange={field.onChange} suggestions={["No onion/garlic", "No eggs", "No mushrooms", "Low sugar", "No fried food"]} placeholder="e.g. No onion" />} />
      </Field>
    </div>
  );
}

export function TargetsFields({ form }: { form: F }) {
  const { register, formState: { errors }, control } = form;
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Daily steps">
          <Input type="number" suffix="steps" {...register("stepTarget")} error={errors.stepTarget?.message} />
        </Field>
        <Field label="Daily water">
          <Input type="number" suffix="ml" {...register("waterTargetMl")} error={errors.waterTargetMl?.message} />
        </Field>
      </div>
      <Field label="Weekly food budget">
        <Input type="number" prefix="₹" {...register("weeklyBudget")} error={errors.weeklyBudget?.message} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Currency">
          <Controller
            control={control}
            name="currency"
            render={({ field }) => (
              <Select value={field.value} onChange={field.onChange}>
                <option value="INR">INR ₹</option>
                <option value="USD">USD $</option>
                <option value="EUR">EUR €</option>
                <option value="GBP">GBP £</option>
                <option value="AED">AED</option>
              </Select>
            )}
          />
        </Field>
        <Field label="Weight unit">
          <Controller control={control} name="weightUnit" render={({ field }) => <Segmented value={field.value} onChange={field.onChange} options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }]} />} />
        </Field>
      </div>
    </div>
  );
}
