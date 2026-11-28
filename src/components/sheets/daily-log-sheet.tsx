"use client";

import { useEffect, useState } from "react";
import { Droplets, Footprints, Moon } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Stepper } from "@/components/ui/stepper";
import { Field, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const MOODS: Array<{ v: 1 | 2 | 3 | 4 | 5; emoji: string; label: string }> = [
  { v: 1, emoji: "😣", label: "Rough" },
  { v: 2, emoji: "😕", label: "Low" },
  { v: 3, emoji: "😐", label: "Okay" },
  { v: 4, emoji: "🙂", label: "Good" },
  { v: 5, emoji: "😄", label: "Great" },
];
import { db } from "@/lib/db";
import { put } from "@/lib/db/repo";
import type { DailyLog, MealType } from "@/lib/types";
import { useDailyLog, useProfile } from "@/lib/hooks/use-data";
import { haptic } from "@/lib/haptics";
import { formatMl } from "@/lib/utils";

export async function upsertDailyLog(date: string, changes: Partial<DailyLog>) {
  const existing = await db.daily_logs.where("date").equals(date).first();
  return put<DailyLog>("daily_logs", {
    id: existing?.id,
    createdAt: existing?.createdAt,
    date,
    waterMl: existing?.waterMl ?? 0,
    steps: existing?.steps ?? 0,
    sleepHours: existing?.sleepHours ?? null,
    mood: existing?.mood ?? null,
    notes: existing?.notes,
    mealsDone: existing?.mealsDone ?? [],
    ...changes,
  });
}

/** Tick / untick a meal as eaten for the day. */
export async function toggleMealDone(date: string, meal: MealType): Promise<boolean> {
  const existing = await db.daily_logs.where("date").equals(date).first();
  const current = existing?.mealsDone ?? [];
  const next = current.includes(meal) ? current.filter((m) => m !== meal) : [...current, meal];
  await upsertDailyLog(date, { mealsDone: next });
  return next.includes(meal);
}

export async function addWater(date: string, ml: number) {
  const existing = await db.daily_logs.where("date").equals(date).first();
  await upsertDailyLog(date, { waterMl: Math.max(0, (existing?.waterMl ?? 0) + ml) });
}

export function DailyLogSheet({ open, onOpenChange, date, focus = "water" }: { open: boolean; onOpenChange: (o: boolean) => void; date: string; focus?: "water" | "steps" | "sleep" }) {
  const log = useDailyLog(date);
  const profile = useProfile();
  const [water, setWater] = useState(0);
  const [steps, setSteps] = useState(0);
  const [sleep, setSleep] = useState(7);
  const [mood, setMood] = useState<1 | 2 | 3 | 4 | 5 | null>(null);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setWater(log?.waterMl ?? 0);
    setSteps(log?.steps ?? 0);
    setSleep(log?.sleepHours ?? 7);
    setMood(log?.mood ?? null);
    setNotes(log?.notes ?? "");
  }, [open, log]);

  const save = async () => {
    await upsertDailyLog(date, { waterMl: water, steps, sleepHours: sleep, mood, notes: notes.trim() || undefined });
    haptic("success");
    onOpenChange(false);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Daily log"
      description="Water, steps, sleep, mood and notes."
      height="full"
      footer={
        <Button block size="lg" onClick={save}>
          Save
        </Button>
      }
    >
      <div className="grid gap-4 py-2">
        <Field label="Water" hint={profile ? `target ${formatMl(profile.waterTargetMl)}` : undefined}>
          <div className="card p-4" style={focus === "water" ? { outline: "2px solid var(--color-water)" } : undefined}>
            <div className="flex items-center gap-3">
              <Droplets className="size-5 text-water" />
              <Stepper value={water} onChange={setWater} step={250} min={0} max={10000} unit="ml" />
            </div>
            <div className="mt-3 flex gap-2">
              {[250, 500, 750].map((v) => (
                <button key={v} className="h-9 flex-1 rounded-[10px] bg-elevated text-[13px] font-semibold active:scale-95" onClick={() => setWater((w) => w + v)}>
                  +{v} ml
                </button>
              ))}
            </div>
          </div>
        </Field>
        <Field label="Steps" hint={profile ? `target ${profile.stepTarget.toLocaleString("en-IN")}` : undefined}>
          <div className="card flex items-center gap-3 p-4" style={focus === "steps" ? { outline: "2px solid var(--color-accent)" } : undefined}>
            <Footprints className="size-5 text-accent" />
            <Stepper value={steps} onChange={setSteps} step={500} min={0} max={60000} />
          </div>
        </Field>
        <Field label="Sleep">
          <div className="card flex items-center gap-3 p-4" style={focus === "sleep" ? { outline: "2px solid var(--color-fibre)" } : undefined}>
            <Moon className="size-5 text-fibre" />
            <Stepper value={sleep} onChange={setSleep} step={0.5} min={0} max={16} unit="h" dp={1} />
          </div>
        </Field>
        <Field label="Mood & energy">
          <div className="grid grid-cols-5 gap-2">
            {MOODS.map((m) => (
              <button key={m.v} type="button" onClick={() => setMood(mood === m.v ? null : m.v)} className={cn("flex flex-col items-center gap-1 rounded-[14px] py-2.5 transition-colors active:scale-95", mood === m.v ? "bg-accent text-black" : "bg-card text-muted")}>
                <span className="text-[22px] leading-none">{m.emoji}</span>
                <span className="text-[10.5px] font-medium">{m.label}</span>
              </button>
            ))}
          </div>
        </Field>
        <Field label="Notes" hint="hunger, cravings, soreness…">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Slept badly, very hungry by 4 pm, knee felt fine on squats…" className="min-h-[80px]" />
        </Field>
      </div>
    </Sheet>
  );
}
