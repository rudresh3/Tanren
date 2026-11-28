import type { ActivityLevel, Gender, Profile } from "@/lib/types";
import { clamp, round } from "@/lib/utils";

/**
 * Energy model — every number is derived, nothing is "assumed":
 *
 *   BMR      Mifflin–St Jeor (1990).
 *   NEAT     BMR × lifestyle factor. The factor describes the day OUTSIDE the gym only
 *            (FAO/WHO/UNU 2004 PAL bands for sedentary → heavy occupational work).
 *   Training Added separately from the weekly split: sessions/week × 55 min at 4.0 MET
 *            (Compendium of Physical Activities, code 02050 — resistance training, multiple
 *            exercises) plus cardio-finisher minutes at 4.5 MET (brisk treadmill walk / easy
 *            cycling). Net METs (MET − 1) are used so the resting hour isn't counted twice.
 *   TDEE     NEAT + training per day.
 *
 * The old-school "moderately active = ×1.55" multipliers already bundle 3–5 gym sessions into
 * the factor, so stacking a gym split on top of them over-estimates — that's how a 95 kg desk
 * worker was handed a 2,500 kcal target. Here the gym is counted exactly once, from the split.
 */
export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.3,
  moderate: 1.4,
  active: 1.55,
  very_active: 1.7,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, { label: string; hint: string }> = {
  sedentary: { label: "Desk job", hint: "Sitting most of the day, under ~6k steps. Don't count the gym — it's added from your split." },
  light: { label: "Lightly active", hint: "Desk job but up and about often, ~6–8k steps" },
  moderate: { label: "On your feet", hint: "Standing or walking job, 10k+ steps a day" },
  active: { label: "Physical job", hint: "Manual work or constant movement all day" },
  very_active: { label: "Heavy labour", hint: "Hard physical work, or two-a-day athlete training" },
};

/** Compendium of Physical Activities (2011) — resistance training, multiple exercises, 8–15 reps. */
export const STRENGTH_MET = 4.0;
/** Brisk treadmill walk (3.5–4 mph ≈ 4.3–5.0) / light stationary cycling (≈ 4.8) averaged. */
export const CARDIO_FINISHER_MET = 4.5;
/** Typical strength session incl. warm-up and rests. */
export const STRENGTH_SESSION_MIN = 55;

export interface TrainingLoad {
  sessionsPerWeek: number;
  cardioMinutesPerWeek: number;
  sessionMinutes?: number;
}

/** Tanren default split: 6 strength days + a 12-minute finisher after each. */
export const DEFAULT_LOAD: TrainingLoad = { sessionsPerWeek: 6, cardioMinutesPerWeek: 72 };

/** Daily average training energy (net of resting metabolism, which the lifestyle factor already covers). */
export function trainingKcalPerDay(weightKg: number, load: TrainingLoad): number {
  const sessionMin = load.sessionMinutes ?? STRENGTH_SESSION_MIN;
  const strength = (STRENGTH_MET - 1) * weightKg * (sessionMin / 60) * load.sessionsPerWeek;
  const cardio = (CARDIO_FINISHER_MET - 1) * weightKg * (load.cardioMinutesPerWeek / 60);
  return round((strength + cardio) / 7);
}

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

/** Non-exercise daily expenditure: BMR × lifestyle factor (gym excluded). */
export function neatTdee(bmrKcal: number, activity: ActivityLevel): number {
  return round(bmrKcal * ACTIVITY_MULTIPLIERS[activity]);
}

/** Full TDEE = lifestyle expenditure + training from the split. */
export function tdee(bmrKcal: number, activity: ActivityLevel, weightKg: number, load: TrainingLoad = DEFAULT_LOAD): number {
  return neatTdee(bmrKcal, activity) + trainingKcalPerDay(weightKg, load);
}

/**
 * Deficit as a share of TDEE by BMI band (Asian-Indian cut-offs). More fat mass tolerates a larger
 * deficit without muscle loss (Hall et al.; Garthe 2011 for lean athletes ≈ 0.7%/week).
 */
export function deficitPctForBmi(v: number): number {
  if (v >= 25) return 0.25;
  if (v >= 23) return 0.2;
  return 0.15;
}

export interface AutoTargets {
  bmi: number;
  bmr: number;
  /** BMR × lifestyle factor — the day without the gym. */
  neat: number;
  /** Average training kcal/day implied by the split. */
  trainingPerDay: number;
  tdee: number;
  deficitKcal: number;
  /** 1 % of bodyweight per week, expressed as kcal/day. */
  maxDeficitKcal: number;
  /** Lowest intake the model will ever suggest. */
  floorKcal: number;
  calorieTarget: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fibreG: number;
  proteinPerKg: number;
  fatPct: number;
  /** Expected fat loss per week at this deficit (7,700 kcal ≈ 1 kg). */
  weeklyLossKg: number;
  explanation: string[];
}

/**
 * Conservative, evidence-based target generation.
 *  - Deficit = 15–25% of TDEE by BMI band, capped at 1% of bodyweight per week (≈ 11 kcal/day per kg),
 *    never below 1,500 kcal (men) / 1,200 kcal (women) — the ACSM / NIH minimums without supervision.
 *  - Protein 1.8 g/kg bodyweight (within the 1.6–2.2 g/kg range supported for fat loss while
 *    preserving muscle), clamped to 1.2–2.4 g/kg.
 *  - Fat 25% of calories (min 0.6 g/kg), carbs fill the remainder.
 *  - Fibre 14 g per 1,000 kcal (Institute of Medicine guideline).
 * The user can override every value in Settings → Targets.
 */
export function autoTargets(
  profile: Pick<Profile, "age" | "gender" | "heightCm" | "activityLevel" | "targetWeightKg" | "startWeightKg">,
  currentWeightKg: number,
  opts: { proteinPerKg?: number; fatPct?: number; deficitKcal?: number; load?: TrainingLoad } = {}
): AutoTargets {
  const w = currentWeightKg || profile.startWeightKg;
  const load = opts.load ?? DEFAULT_LOAD;
  const b = bmr(w, profile.heightCm, profile.age, profile.gender);
  const neat = neatTdee(b, profile.activityLevel);
  const trainingPerDay = trainingKcalPerDay(w, load);
  const t = neat + trainingPerDay;
  const bodyMassIndex = bmi(w, profile.heightCm);
  const wantsLoss = profile.targetWeightKg < w;

  const pctDeficit = wantsLoss ? deficitPctForBmi(bodyMassIndex) : 0;
  const maxDeficit = round((w * 0.01 * 7700) / 7); // 1 % bodyweight / week
  const floor = profile.gender === "female" ? 1200 : 1500;
  let deficit = opts.deficitKcal ?? round(t * pctDeficit);
  deficit = clamp(deficit, 0, maxDeficit);
  let calorieTarget = t - deficit;
  if (calorieTarget < floor) {
    calorieTarget = floor;
    deficit = Math.max(0, t - calorieTarget);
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

  const sessionMin = load.sessionMinutes ?? STRENGTH_SESSION_MIN;
  const explanation = [
    `BMR (Mifflin–St Jeor): 10×${w} kg + 6.25×${profile.heightCm} cm − 5×${profile.age} ${profile.gender === "male" ? "+ 5" : profile.gender === "female" ? "− 161" : "− 78"} = ${b} kcal`,
    `Lifestyle: ${b} × ${ACTIVITY_MULTIPLIERS[profile.activityLevel]} (${ACTIVITY_LABELS[profile.activityLevel].label.toLowerCase()}, gym excluded) = ${neat} kcal`,
    load.sessionsPerWeek || load.cardioMinutesPerWeek
      ? `Training: ${load.sessionsPerWeek} × ${sessionMin} min strength at ${STRENGTH_MET} MET${load.cardioMinutesPerWeek ? ` + ${load.cardioMinutesPerWeek} min cardio at ${CARDIO_FINISHER_MET} MET` : ""} per week, net of rest = ${trainingPerDay} kcal/day`
      : "Training: no training days in your split — 0 kcal/day",
    `TDEE: ${neat} + ${trainingPerDay} = ${t} kcal`,
    wantsLoss
      ? `Deficit: ${Math.round(pctDeficit * 100)}% of TDEE for BMI ${bodyMassIndex} (${bmiCategory(bodyMassIndex).label.toLowerCase()}), capped at ${maxDeficit} kcal (1% of bodyweight/week) and floored at ${floor} kcal → ${deficit} kcal`
      : "No deficit applied — target weight is not below current weight.",
    `Calories: ${t} − ${deficit} = ${calorieTarget} kcal/day (≈ ${round((deficit * 7) / 7700, 2)} kg/week)`,
    `Protein: ${proteinPerKg} g/kg × ${w} kg = ${proteinG} g`,
    `Fat: ${Math.round(fatPct * 100)}% of calories ÷ 9 = ${fatG} g`,
    `Carbs: remaining calories ÷ 4 = ${carbsG} g`,
    `Fibre: 14 g per 1,000 kcal = ${fibreG} g`,
  ];

  return {
    bmi: bodyMassIndex,
    bmr: b,
    neat,
    trainingPerDay,
    tdee: t,
    deficitKcal: deficit,
    maxDeficitKcal: maxDeficit,
    floorKcal: floor,
    calorieTarget,
    proteinG,
    carbsG,
    fatG,
    fibreG,
    proteinPerKg,
    fatPct,
    weeklyLossKg: round((deficit * 7) / 7700, 2),
    explanation,
  };
}

/** Expected weekly change implied by the deficit (7700 kcal ≈ 1 kg fat is an approximation). */
export function impliedWeeklyLossKg(deficitKcal: number): number {
  return round((deficitKcal * 7) / 7700, 2);
}
