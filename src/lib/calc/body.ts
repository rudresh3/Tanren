import type { ActivityLevel, Gender, Profile } from "@/lib/types";
import { clamp, round } from "@/lib/utils";

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, { label: string; hint: string }> = {
  sedentary: { label: "Sedentary", hint: "Desk job, little exercise" },
  light: { label: "Lightly active", hint: "Light exercise 1–3 days/week" },
  moderate: { label: "Moderately active", hint: "Exercise 3–5 days/week" },
  active: { label: "Very active", hint: "Hard exercise 6–7 days/week" },
  very_active: { label: "Extremely active", hint: "Physical job + daily training" },
};

export function bmi(weightKg: number, heightCm: number): number {
  if (!weightKg || !heightCm) return 0;
  const h = heightCm / 100;
  return round(weightKg / (h * h), 1);
}

export function bmiCategory(v: number): { label: string; tone: "info" | "ok" | "warn" | "danger" } {
  // Asian-Indian BMI cut-offs (Misra et al., 2009) are lower than WHO global cut-offs.
  if (v <= 0) return { label: "–", tone: "info" };
  if (v < 18.5) return { label: "Underweight", tone: "info" };
  if (v < 23) return { label: "Normal", tone: "ok" };
  if (v < 25) return { label: "Overweight", tone: "warn" };
  return { label: "Obese", tone: "danger" };
}

/** Mifflin–St Jeor (1990) — the most validated predictive BMR equation for adults. */
export function bmr(weightKg: number, heightCm: number, age: number, gender: Gender): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  if (gender === "male") return round(base + 5);
  if (gender === "female") return round(base - 161);
  // Unspecified: average of the two sex-specific constants.
  return round(base - 78);
}

export function tdee(bmrKcal: number, activity: ActivityLevel): number {
  return round(bmrKcal * ACTIVITY_MULTIPLIERS[activity]);
}

export interface AutoTargets {
  bmi: number;
  bmr: number;
  tdee: number;
  deficitKcal: number;
  calorieTarget: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fibreG: number;
  proteinPerKg: number;
  fatPct: number;
  explanation: string[];
}

/**
 * Conservative, evidence-based target generation.
 *  - Deficit = 15–20% of TDEE, capped at 500 kcal, never below BMR or a 1,400 kcal floor.
 *  - Protein 1.8 g/kg bodyweight (within the 1.6–2.2 g/kg range supported for fat loss while
 *    preserving muscle), capped at 2.2 g/kg.
 *  - Fat 25% of calories (min 0.6 g/kg), carbs fill the remainder.
 *  - Fibre 14 g per 1,000 kcal (Institute of Medicine guideline).
 * The user can override every value in Settings → Targets.
 */
export function autoTargets(
  profile: Pick<Profile, "age" | "gender" | "heightCm" | "activityLevel" | "targetWeightKg" | "startWeightKg">,
  currentWeightKg: number,
  opts: { proteinPerKg?: number; fatPct?: number; deficitKcal?: number } = {}
): AutoTargets {
  const w = currentWeightKg || profile.startWeightKg;
  const b = bmr(w, profile.heightCm, profile.age, profile.gender);
  const t = tdee(b, profile.activityLevel);
  const wantsLoss = profile.targetWeightKg < w;

  const pctDeficit = wantsLoss ? (t > 2600 ? 0.2 : 0.15) : 0;
  let deficit = opts.deficitKcal ?? round(t * pctDeficit);
  deficit = clamp(deficit, 0, 500);
  let calorieTarget = t - deficit;
  const floor = Math.max(1400, b);
  if (calorieTarget < floor) {
    calorieTarget = floor;
    deficit = t - calorieTarget;
  }
  calorieTarget = round(calorieTarget / 10) * 10;

  const proteinPerKg = clamp(opts.proteinPerKg ?? 1.8, 1.2, 2.4);
  const proteinG = round(w * proteinPerKg);
  const fatPct = clamp(opts.fatPct ?? 0.25, 0.2, 0.4);
  let fatG = round((calorieTarget * fatPct) / 9);
  fatG = Math.max(fatG, round(w * 0.6));
  const carbsKcal = calorieTarget - proteinG * 4 - fatG * 9;
  const carbsG = Math.max(50, round(carbsKcal / 4));
  const fibreG = clamp(round((calorieTarget / 1000) * 14), 25, 40);

  const explanation = [
    `BMR (Mifflin-St Jeor): 10×${w}kg + 6.25×${profile.heightCm}cm − 5×${profile.age} ${profile.gender === "male" ? "+ 5" : profile.gender === "female" ? "− 161" : "− 78"} = ${b} kcal`,
    `TDEE: ${b} × ${ACTIVITY_MULTIPLIERS[profile.activityLevel]} (${ACTIVITY_LABELS[profile.activityLevel].label.toLowerCase()}) = ${t} kcal`,
    wantsLoss
      ? `Deficit: ${Math.round(pctDeficit * 100)}% of TDEE, capped at 500 kcal and floored at max(BMR, 1,400) → ${deficit} kcal`
      : "No deficit applied — target weight is not below current weight.",
    `Calories: ${t} − ${deficit} = ${calorieTarget} kcal/day`,
    `Protein: ${proteinPerKg} g/kg × ${w} kg = ${proteinG} g`,
    `Fat: ${Math.round(fatPct * 100)}% of calories ÷ 9 = ${fatG} g`,
    `Carbs: remaining calories ÷ 4 = ${carbsG} g`,
    `Fibre: 14 g per 1,000 kcal = ${fibreG} g`,
  ];

  return { bmi: bmi(w, profile.heightCm), bmr: b, tdee: t, deficitKcal: deficit, calorieTarget, proteinG, carbsG, fatG, fibreG, proteinPerKg, fatPct, explanation };
}

/** Expected weekly change implied by the deficit (7700 kcal ≈ 1 kg fat is an approximation). */
export function impliedWeeklyLossKg(deficitKcal: number): number {
  return round((deficitKcal * 7) / 7700, 2);
}
