"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Stepper } from "@/components/ui/stepper";
import { db } from "@/lib/db";
import { put, remove } from "@/lib/db/repo";
import type { WeightEntry } from "@/lib/types";
import { nowTimeHHMM, todayKey } from "@/lib/dates";
import { useLatestWeight } from "@/lib/hooks/use-data";
import { haptic } from "@/lib/haptics";

export function WeightSheet({ open, onOpenChange, date: initialDate, existing }: { open: boolean; onOpenChange: (o: boolean) => void; date?: string; existing?: WeightEntry }) {
  const latest = useLatestWeight();
  const [date, setDate] = useState(initialDate ?? todayKey());
  const [weight, setWeight] = useState(existing?.weightKg ?? latest?.weightKg ?? 80);
  const [time, setTime] = useState(existing?.time ?? nowTimeHHMM());
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDate(existing?.date ?? initialDate ?? todayKey());
    setWeight(existing?.weightKg ?? latest?.weightKg ?? 80);
    setTime(existing?.time ?? nowTimeHHMM());
    setNotes(existing?.notes ?? "");
  }, [open, existing, initialDate, latest?.weightKg]);

  const save = async () => {
    if (weight < 30 || weight > 300) {
      toast.error("Please enter a weight between 30 and 300 kg.");
      return;
    }
    setBusy(true);
    try {
      // One entry per day: editing today's entry replaces it.
      const sameDay = await db.weight_entries.where("date").equals(date).first();
      await put<WeightEntry>("weight_entries", { id: existing?.id ?? sameDay?.id, createdAt: existing?.createdAt ?? sameDay?.createdAt, date, weightKg: weight, time, notes: notes || undefined });
      haptic("success");
      toast.success(`Weight logged: ${weight.toFixed(1)} kg`);
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={existing ? "Edit weight" : "Log weight"}
      description="Weigh in the morning, after the bathroom, before eating."
      footer={
        <div className="flex gap-2">
          {existing ? (
            <Button
              variant="danger"
              onClick={async () => {
                await remove("weight_entries", existing.id);
                onOpenChange(false);
              }}
            >
              Delete
            </Button>
          ) : null}
          <Button block size="lg" onClick={save} loading={busy}>
            Save
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 py-2">
        <div className="card flex items-center justify-center py-5">
          <Stepper value={weight} onChange={setWeight} step={0.1} min={30} max={300} unit="kg" size="lg" dp={1} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <Input type="date" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Time">
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
        <Field label="Notes" hint="optional">
          <Textarea placeholder="Slept late, salty dinner, post-workout…" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-[72px]" />
        </Field>
        <p className="text-[12px] leading-snug text-muted-2">Daily weight swings of ±1 kg are normal (water, salt, glycogen). We use a 7-day rolling average so a single high reading is never treated as fat gain.</p>
      </div>
    </Sheet>
  );
}
