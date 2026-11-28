"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, ChevronLeft, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AboutFields, BodyFields, ChallengeFields, FoodFields, LifestyleFields, TargetsFields } from "@/components/forms/profile-fields";
import { profileSchema, type ProfileForm } from "@/lib/schemas";
import { autoTargets, bmiCategory, impliedWeeklyLossKg } from "@/lib/calc/body";
import { saveProfileAndGoals, seedDemoData } from "@/lib/db/seed";
import { todayKey } from "@/lib/dates";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

const STEPS = [
  { key: "welcome", title: "", subtitle: "" },
  { key: "about", title: "About you", subtitle: "Just enough to personalise the numbers.", fields: ["name", "age", "gender"] },
  { key: "body", title: "Your body", subtitle: "Where you are and where you're heading.", fields: ["heightCm", "startWeightKg", "targetWeightKg"] },
  { key: "challenge", title: "The challenge", subtitle: "100 days is the default — change it if you like.", fields: ["durationDays", "startDate"] },
  { key: "lifestyle", title: "Lifestyle", subtitle: "Activity and training background.", fields: ["activityLevel", "experience", "workoutTime", "equipment"] },
  { key: "food", title: "Food", subtitle: "We'll tailor suggestions around this.", fields: ["dietaryPreference", "allergies", "restrictions"] },
  { key: "targets", title: "Daily targets", subtitle: "Steps, water and budget.", fields: ["stepTarget", "waterTargetMl", "weeklyBudget", "currency", "weightUnit"] },
  { key: "summary", title: "Your plan", subtitle: "Transparent and editable later." },
] as const;

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  const form = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    mode: "onTouched",
    defaultValues: {
      name: "",
      age: 30,
      gender: "male",
      heightCm: 175,
      startWeightKg: 90,
      targetWeightKg: 84,
      durationDays: 100,
      startDate: todayKey(),
      activityLevel: "sedentary",
      dietaryPreference: "vegetarian",
      allergies: [],
      restrictions: [],
      equipment: ["Full gym"],
      experience: "beginner",
      workoutTime: "morning",
      stepTarget: 8000,
      waterTargetMl: 3000,
      weeklyBudget: 1500,
      currency: "INR",
      weightUnit: "kg",
    },
  });

  const current = STEPS[step];
  const values = form.watch();
  const targets = useMemo(() => {
    try {
      return autoTargets(values, Number(values.startWeightKg));
    } catch {
      return null;
    }
  }, [values]);

  const next = async () => {
    const fields = (current as { fields?: readonly string[] }).fields;
    if (fields) {
      const ok = await form.trigger(fields as Array<keyof ProfileForm>);
      if (!ok) {
        haptic("error");
        return;
      }
    }
    haptic("light");
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const finish = async () => {
    const ok = await form.trigger();
    if (!ok) return;
    setBusy(true);
    try {
      // getValues() returns raw input strings; parse through the schema to get coerced numbers.
      const v = profileSchema.parse(form.getValues());
      await saveProfileAndGoals({ ...v, onboardingComplete: true });
      haptic("success");
      router.replace("/home");
    } catch (e) {
      toast.error("Could not save your profile. Please try again.");
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  const demo = async () => {
    setBusy(true);
    try {
      await seedDemoData();
      haptic("success");
      toast.success("Demo data loaded — 24 days of sample history.");
      router.replace("/home");
    } finally {
      setBusy(false);
    }
  };

  if (step === 0) {
    return (
      <div className="flex min-h-dvh flex-col px-6 pb-[calc(var(--sab)+24px)] safe-top">
        <div className="flex flex-1 flex-col items-center justify-center text-center animate-fade-up">
          <div className="relative mb-8 grid size-40 place-items-center">
            <svg viewBox="0 0 160 160" className="absolute inset-0 -rotate-90">
              <circle cx="80" cy="80" r="70" fill="none" stroke="#232326" strokeWidth="12" />
              <circle cx="80" cy="80" r="70" fill="none" stroke="#C6FF45" strokeWidth="12" strokeLinecap="round" strokeDasharray={2 * Math.PI * 70} strokeDashoffset={2 * Math.PI * 70 * 0.28} />
            </svg>
            <span className="text-[52px] font-extrabold tracking-tighter">T</span>
          </div>
          <h1 className="text-[36px] font-extrabold leading-none tracking-tight">
            Tan<span className="text-accent">ren</span>
          </h1>
          <p className="mt-1 text-[13px] font-semibold uppercase tracking-[0.2em] text-muted">鍛錬 · forge the body</p>
          <p className="mt-3 max-w-[280px] text-[15px] leading-snug text-muted">A fat-loss and muscle-gain companion, built around Indian vegetarian food.</p>
          <ul className="mt-8 grid gap-2 text-left text-[14px] text-muted">
            {["Transparent calorie & protein targets", "South Indian food database & meal prep", "Strength tracking with progressive overload", "Works fully offline, syncs when online"].map((t) => (
              <li key={t} className="flex items-center gap-2.5">
                <span className="size-1.5 rounded-full bg-accent" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="grid gap-2.5">
          <Button size="lg" block onClick={next}>
            Get started <ArrowRight />
          </Button>
          <Button size="lg" block variant="secondary" onClick={demo} loading={busy}>
            <Sparkles /> Try with demo data
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col pb-[calc(var(--sab)+16px)]">
      <header className="safe-top sticky top-0 z-10 glass px-4 pb-3">
        <div className="flex items-center gap-2">
          <button onClick={() => setStep((s) => s - 1)} className="-ml-2 grid size-9 place-items-center rounded-full text-accent" aria-label="Back">
            <ChevronLeft className="size-6" />
          </button>
          <div className="flex flex-1 gap-1">
            {STEPS.slice(1).map((s, i) => (
              <div key={s.key} className={cn("h-1 flex-1 rounded-full transition-colors", i + 1 <= step ? "bg-accent" : "bg-elevated")} />
            ))}
          </div>
          <span className="w-10 text-right text-[12px] text-muted tabular">
            {step}/{STEPS.length - 1}
          </span>
        </div>
      </header>

      <div key={current.key} className="flex-1 px-5 pt-4 animate-fade-up">
        <h1 className="text-[28px] font-bold tracking-tight">{current.title}</h1>
        <p className="mb-6 mt-1 text-[14px] text-muted">{current.subtitle}</p>

        {current.key === "about" && <AboutFields form={form} />}
        {current.key === "body" && <BodyFields form={form} />}
        {current.key === "challenge" && <ChallengeFields form={form} />}
        {current.key === "lifestyle" && <LifestyleFields form={form} />}
        {current.key === "food" && <FoodFields form={form} />}
        {current.key === "targets" && <TargetsFields form={form} />}
        {current.key === "summary" && targets && (
          <div className="grid gap-3">
            <div className="card p-5">
              <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Daily calorie target</p>
              <p className="stat-xl mt-1 text-accent">{targets.calorieTarget.toLocaleString("en-IN")}</p>
              <p className="mt-1 text-[13px] text-muted">
                Lifestyle {targets.neat.toLocaleString("en-IN")} + training {targets.trainingPerDay} = TDEE {targets.tdee.toLocaleString("en-IN")} kcal − {targets.deficitKcal} kcal deficit · ≈ {impliedWeeklyLossKg(targets.deficitKcal)} kg/week if sustained (an estimate, not a promise)
              </p>
              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                {[
                  ["Protein", targets.proteinG, "var(--color-protein)"],
                  ["Carbs", targets.carbsG, "var(--color-carbs)"],
                  ["Fat", targets.fatG, "var(--color-fat)"],
                  ["Fibre", targets.fibreG, "var(--color-fibre)"],
                ].map(([l, v, c]) => (
                  <div key={l as string} className="rounded-[14px] bg-elevated py-3">
                    <p className="text-[20px] font-bold tabular" style={{ color: c as string }}>
                      {v}g
                    </p>
                    <p className="text-[11px] text-muted">{l}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="card p-5">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-muted">BMI</p>
                  <p className="text-[22px] font-bold tabular">{targets.bmi}</p>
                  <p className="text-[11px] text-muted">{bmiCategory(targets.bmi).label}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-muted">BMR</p>
                  <p className="text-[22px] font-bold tabular">{targets.bmr}</p>
                  <p className="text-[11px] text-muted">kcal/day</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-muted">TDEE</p>
                  <p className="text-[22px] font-bold tabular">{targets.tdee}</p>
                  <p className="text-[11px] text-muted">kcal/day</p>
                </div>
              </div>
            </div>
            <div className="card p-5">
              <p className="mb-2 text-[13px] font-semibold">How we got here</p>
              <ol className="grid gap-1.5 text-[12.5px] leading-snug text-muted">
                {targets.explanation.map((e, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-accent">{i + 1}.</span>
                    <span>{e}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-[12px] text-muted-2">Every number can be edited later in More → Targets. Weight change is not linear and muscle gain is not guaranteed at a fixed rate — we track trends, not promises.</p>
            </div>
          </div>
        )}
      </div>

      <div className="px-5 pt-4">
        {current.key === "summary" ? (
          <Button size="lg" block onClick={finish} loading={busy} hapticKind="success">
            Start my 100 days
          </Button>
        ) : (
          <Button size="lg" block onClick={next}>
            Continue <ArrowRight />
          </Button>
        )}
      </div>
    </div>
  );
}
