"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lightbulb, RotateCcw } from "lucide-react";
import { useChallengeAnalytics } from "@/lib/hooks/use-analytics";
import { suggestTargetAdjustment } from "@/lib/insights";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Card, SectionTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Field, Input } from "@/components/ui/input";
import { Stepper } from "@/components/ui/stepper";
import { GOALS_ID } from "@/lib/db";
import { put } from "@/lib/db/repo";
import { goalsSchema } from "@/lib/schemas";
import { useActiveSplit, useGoals, useLatestWeight, useProfile } from "@/lib/hooks/use-data";
import { splitTrainingLoad } from "@/lib/workout/load";
import { autoTargets, bmiCategory, impliedWeeklyLossKg } from "@/lib/calc/body";
import type { FitnessGoals } from "@/lib/types";
import { haptic } from "@/lib/haptics";

type Form = { calorieTarget: number; proteinG: number; carbsG: number; fatG: number; fibreG: number };

export function Targets() {
  const profile = useProfile();
  const goals = useGoals();
  const latest = useLatestWeight();
  const [mode, setMode] = useState<"auto" | "manual">("auto");
  const [proteinPerKg, setProteinPerKg] = useState(1.8);
  const [fatPct, setFatPct] = useState(25);
  const [deficit, setDeficit] = useState<number | null>(null);
  const form = useForm<Form>({ resolver: zodResolver(goalsSchema) });

  useEffect(() => {
    if (!goals) return;
    setMode(goals.mode);
    setProteinPerKg(goals.proteinPerKg);
    setFatPct(Math.round(goals.fatPct * 100));
    setDeficit(goals.deficitKcal);
    form.reset({ calorieTarget: goals.calorieTarget, proteinG: goals.proteinG, carbsG: goals.carbsG, fatG: goals.fatG, fibreG: goals.fibreG });
  }, [goals, form]);

  const weight = latest?.weightKg ?? profile?.startWeightKg ?? 0;
  const split = useActiveSplit();
  const load = useMemo(() => splitTrainingLoad(split?.days), [split]);
  const auto = useMemo(() => (profile ? autoTargets(profile, weight, { proteinPerKg, fatPct: fatPct / 100, deficitKcal: deficit ?? undefined, load }) : null), [profile, weight, proteinPerKg, fatPct, deficit, load]);

  const analytics = useChallengeAnalytics();
  const suggestion = useMemo(() => (analytics && auto ? suggestTargetAdjustment(analytics.days, analytics.goals, auto.bmr) : null), [analytics, auto]);

  if (!profile || !goals || !auto) return <Page title="Targets" back="/more">{null}</Page>;

  const saveAuto = async () => {
    await put<FitnessGoals>("fitness_goals", { ...goals, id: GOALS_ID, mode: "auto", calorieTarget: auto.calorieTarget, proteinG: auto.proteinG, carbsG: auto.carbsG, fatG: auto.fatG, fibreG: auto.fibreG, deficitKcal: auto.deficitKcal, proteinPerKg, fatPct: fatPct / 100 });
    haptic("success");
    toast.success("Targets updated");
  };

  const saveManual = form.handleSubmit(async (v) => {
    await put<FitnessGoals>("fitness_goals", { ...goals, id: GOALS_ID, mode: "manual", ...v });
    haptic("success");
    toast.success("Manual targets saved");
  });

  const manualKcal = Number(form.watch("proteinG") || 0) * 4 + Number(form.watch("carbsG") || 0) * 4 + Number(form.watch("fatG") || 0) * 9;

  return (
    <Page title="Targets" subtitle="Calories & macros" back="/more">
      <div className="grid gap-3">
        <Segmented value={mode} onChange={setMode} options={[{ value: "auto", label: "Calculated" }, { value: "manual", label: "Manual" }]} />

        <Card className="grid grid-cols-3 gap-3 p-4 text-center">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-muted">BMI</p>
            <p className="text-[20px] font-bold tabular">{auto.bmi}</p>
            <p className="text-[11px] text-muted">{bmiCategory(auto.bmi).label}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-muted">BMR</p>
            <p className="text-[20px] font-bold tabular">{auto.bmr}</p>
            <p className="text-[11px] text-muted">kcal / day</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-muted">TDEE</p>
            <p className="text-[20px] font-bold tabular">{auto.tdee}</p>
            <p className="text-[11px] text-muted">kcal / day</p>
          </div>
          <p className="col-span-3 text-[11.5px] text-muted-2">
            Based on {weight} kg (latest weigh-in), {profile.heightCm} cm, age {profile.age}. TDEE = lifestyle {auto.neat} kcal ({profile.activityLevel.replace("_", " ")}, gym excluded) + training {auto.trainingPerDay} kcal/day from your split ({load.sessionsPerWeek} sessions{load.cardioMinutesPerWeek ? ` + ${load.cardioMinutesPerWeek} min cardio` : ""}/week).
          </p>
        </Card>

        {suggestion ? (
          <Card className={cn("p-4", suggestion.action !== "hold" && "ring-1 ring-accent/40")}>
            <div className="flex items-start gap-3">
              <Lightbulb className={cn("mt-0.5 size-5 shrink-0", suggestion.action !== "hold" ? "text-accent" : "text-muted")} />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold">
                  {suggestion.action === "hold" ? "Adaptive check: hold current targets" : suggestion.action === "decrease" ? `Adaptive check: reduce by ${Math.abs(suggestion.deltaKcal)} kcal/day` : `Adaptive check: add ${suggestion.deltaKcal} kcal/day`}
                  <span className="ml-2 rounded-full bg-elevated px-2 py-0.5 text-[10.5px] font-medium uppercase tracking-wide text-muted">{suggestion.confidence} confidence</span>
                </p>
                <p className="mt-1 text-[12.5px] leading-snug text-muted">{suggestion.reason}</p>
                {suggestion.observedPerWeek !== null ? (
                  <p className="mt-1 text-[11.5px] text-muted-2 tabular">
                    14-day trend {suggestion.observedPerWeek > 0 ? "+" : ""}
                    {suggestion.observedPerWeek} kg/week · plan {suggestion.expectedPerWeek} kg/week
                  </p>
                ) : null}
                {suggestion.action !== "hold" ? (
                  <Button
                    size="sm"
                    className="mt-3"
                    onClick={() => {
                      setMode("auto");
                      setDeficit(Math.max(0, Math.min(500, goals.deficitKcal - suggestion.deltaKcal)));
                      toast("Deficit adjusted below — review and tap Save calculated targets.");
                    }}
                  >
                    Apply suggestion
                  </Button>
                ) : null}
              </div>
            </div>
          </Card>
        ) : null}

        {mode === "auto" ? (
          <>
            <Card className="grid gap-5 p-4">
              <div>
                <div className="mb-2 flex items-baseline justify-between">
                  <p className="text-[13px] font-semibold">Daily deficit</p>
                  <p className="text-[12px] text-muted tabular">≈ {impliedWeeklyLossKg(auto.deficitKcal)} kg/week</p>
                </div>
                <Stepper value={deficit ?? auto.deficitKcal} onChange={(v) => setDeficit(v)} step={50} min={0} max={auto.maxDeficitKcal} unit="kcal" />
                <p className="mt-2 text-[11.5px] text-muted-2">
                  Recommended {Math.round((auto.deficitKcal / Math.max(1, auto.tdee)) * 100)}% of TDEE for your BMI. Capped at {auto.maxDeficitKcal} kcal (≈ 1% of bodyweight per week) and never below {auto.floorKcal} kcal. Faster than that costs muscle and rebounds.
                </p>
                {deficit !== null && deficit !== goals.deficitKcal ? (
                  <button className="mt-1 text-[12px] font-semibold text-accent" onClick={() => setDeficit(null)}>
                    <RotateCcw className="mr-1 inline size-3" /> Use recommended
                  </button>
                ) : null}
              </div>
              <div>
                <div className="mb-2 flex items-baseline justify-between">
                  <p className="text-[13px] font-semibold">Protein</p>
                  <p className="text-[12px] text-muted tabular">{auto.proteinG} g/day</p>
                </div>
                <Stepper value={proteinPerKg} onChange={setProteinPerKg} step={0.1} min={1.2} max={2.4} dp={1} unit="g/kg" />
                <p className="mt-2 text-[11.5px] text-muted-2">1.6–2.2 g/kg preserves muscle in a deficit. Vegetarian sources are less leucine-dense, so the upper half of the range is reasonable.</p>
              </div>
              <div>
                <div className="mb-2 flex items-baseline justify-between">
                  <p className="text-[13px] font-semibold">Fat</p>
                  <p className="text-[12px] text-muted tabular">{auto.fatG} g/day</p>
                </div>
                <Stepper value={fatPct} onChange={setFatPct} step={5} min={20} max={40} unit="%" />
              </div>
            </Card>
            <Card className="p-4">
              <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Resulting targets</p>
              <p className="stat-lg mt-1 text-accent tabular">
                {auto.calorieTarget} <span className="text-[14px] font-medium text-muted">kcal</span>
              </p>
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                {[
                  ["Protein", auto.proteinG, "text-protein"],
                  ["Carbs", auto.carbsG, "text-carbs"],
                  ["Fat", auto.fatG, "text-fat"],
                  ["Fibre", auto.fibreG, "text-fibre"],
                ].map(([l, v, c]) => (
                  <div key={l as string} className="rounded-[12px] bg-elevated py-2">
                    <p className={`text-[17px] font-bold tabular ${c}`}>{v}g</p>
                    <p className="text-[10.5px] text-muted">{l}</p>
                  </div>
                ))}
              </div>
              <SectionTitle className="mb-1 mt-4 px-0">How it&apos;s calculated</SectionTitle>
              <ol className="grid gap-1.5 text-[12.5px] leading-snug text-muted">
                {auto.explanation.map((e, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-accent">{i + 1}.</span>
                    {e}
                  </li>
                ))}
              </ol>
            </Card>
            <Button size="lg" block onClick={saveAuto}>
              Save calculated targets
            </Button>
          </>
        ) : (
          <>
            <Card className="grid gap-4 p-4">
              <Field label="Calories">
                <Input type="number" suffix="kcal" {...form.register("calorieTarget")} error={form.formState.errors.calorieTarget?.message} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Protein">
                  <Input type="number" suffix="g" {...form.register("proteinG")} error={form.formState.errors.proteinG?.message} />
                </Field>
                <Field label="Carbs">
                  <Input type="number" suffix="g" {...form.register("carbsG")} error={form.formState.errors.carbsG?.message} />
                </Field>
                <Field label="Fat">
                  <Input type="number" suffix="g" {...form.register("fatG")} error={form.formState.errors.fatG?.message} />
                </Field>
                <Field label="Fibre">
                  <Input type="number" suffix="g" {...form.register("fibreG")} error={form.formState.errors.fibreG?.message} />
                </Field>
              </div>
              <p className="text-[12px] text-muted-2">
                Macros add up to ≈ <span className="text-fg tabular">{Math.round(manualKcal)}</span> kcal (4/4/9). A small gap from your calorie target is fine.
              </p>
            </Card>
            <Button size="lg" block onClick={saveManual}>
              Save manual targets
            </Button>
            <Button variant="ghost" block onClick={() => form.reset({ calorieTarget: auto.calorieTarget, proteinG: auto.proteinG, carbsG: auto.carbsG, fatG: auto.fatG, fibreG: auto.fibreG })}>
              <RotateCcw /> Fill from calculation
            </Button>
          </>
        )}
        <p className="px-1 text-[11.5px] leading-snug text-muted-2">Equations: Mifflin–St Jeor BMR (1990); FAO/WHO lifestyle activity factors (gym excluded); training energy from the 2011 Compendium of Physical Activities METs × bodyweight × time; 14 g fibre per 1,000 kcal (IOM). These are population estimates — the adaptive check above adjusts them from your real 14-day weight trend.</p>
      </div>
    </Page>
  );
}
