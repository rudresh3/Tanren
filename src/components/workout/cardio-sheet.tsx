"use client";

import { useEffect, useMemo, useState } from "react";
import { Flame, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Chip } from "@/components/ui/segmented";
import { Stepper } from "@/components/ui/stepper";
import { put, remove } from "@/lib/db/repo";
import { useLatestWeight, useProfile } from "@/lib/hooks/use-data";
import { CARDIO_KINDS, cardioKcal } from "@/lib/workout/cardio";
import type { CardioKind, CardioLog } from "@/lib/types";
import { todayKey } from "@/lib/dates";
import { haptic } from "@/lib/haptics";
import { round } from "@/lib/utils";

export function CardioSheet({
  open,
  onOpenChange,
  date: initialDate,
  existing,
  defaults,
  sessionId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  date?: string;
  existing?: CardioLog | null;
  /** Pre-fill (e.g. the day's planned finisher). */
  defaults?: { kind: CardioKind; minutes: number } | null;
  /** Link to the strength session this cardio followed. */
  sessionId?: string | null;
  onSaved?: (log: CardioLog) => void;
}) {
  const profile = useProfile();
  const latest = useLatestWeight();
  const weightKg = latest?.weightKg ?? profile?.startWeightKg ?? 70;
  const [kind, setKind] = useState<CardioKind>("walk");
  const [minutes, setMinutes] = useState(30);
  const [distance, setDistance] = useState<number>(0);
  const [hr, setHr] = useState<number>(0);
  const [date, setDate] = useState(initialDate ?? todayKey());
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setKind(existing?.kind ?? defaults?.kind ?? "walk");
    setMinutes(existing?.minutes ?? defaults?.minutes ?? 30);
    setDistance(existing?.distanceKm ?? 0);
    setHr(existing?.avgHr ?? 0);
    setDate(existing?.date ?? initialDate ?? todayKey());
    setNotes(existing?.notes ?? "");
  }, [open, existing, initialDate, defaults]);

  const meta = CARDIO_KINDS.find((k) => k.kind === kind)!;
  const kcal = useMemo(() => cardioKcal(kind, minutes, weightKg), [kind, minutes, weightKg]);
  const pace = meta.distance && distance > 0 && minutes > 0 ? round(minutes / distance, 1) : null;

  const save = async () => {
    if (minutes <= 0) return toast.error("Enter how long you went for.");
    const log = await put<CardioLog>("cardio_logs", {
      id: existing?.id,
      createdAt: existing?.createdAt,
      date,
      kind,
      minutes,
      distanceKm: meta.distance && distance > 0 ? distance : null,
      avgHr: hr > 0 ? hr : null,
      kcal,
      notes: notes.trim() || undefined,
      startedAt: existing?.startedAt ?? new Date().toISOString(),
      sessionId: existing?.sessionId ?? sessionId ?? null,
    });
    haptic("success");
    toast.success(`${meta.label} logged · ≈ ${kcal} kcal`);
    onSaved?.(log);
    onOpenChange(false);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      height="full"
      title={existing ? "Edit cardio" : sessionId ? "Cardio finisher" : "Log cardio"}
      description={sessionId ? "Treadmill, bike or any cardio after your strength work." : "Walks, runs, cycling and machine sessions."}
      footer={
        <div className="flex gap-2">
          {existing ? (
            <Button
              variant="danger"
              size="lg"
              onClick={async () => {
                await remove("cardio_logs", existing.id);
                onOpenChange(false);
              }}
              aria-label="Delete"
            >
              <Trash2 />
            </Button>
          ) : null}
          <Button block size="lg" onClick={save}>
            Save
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 py-2">
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {CARDIO_KINDS.map((k) => (
            <Chip key={k.kind} active={kind === k.kind} onClick={() => setKind(k.kind)}>
              {k.label}
            </Chip>
          ))}
        </div>

        <div className="card p-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Duration</p>
          <Stepper value={minutes} onChange={setMinutes} step={1} min={1} max={600} unit="min" size="lg" />
          <div className="mt-3 flex gap-1.5">
            {[10, 12, 15, 20, 30].map((m) => (
              <button key={m} onClick={() => setMinutes(m)} className="h-8 flex-1 rounded-[10px] bg-elevated text-[12.5px] font-semibold tabular text-muted active:text-fg">
                {m}
              </button>
            ))}
          </div>
        </div>

        {meta.distance ? (
          <div className="card p-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Distance</p>
            <Stepper value={distance} onChange={setDistance} step={0.1} min={0} max={200} unit="km" dp={1} />
            {pace ? (
              <p className="mt-2 text-center text-[12px] text-muted tabular">
                Pace {Math.floor(pace)}:{String(Math.round((pace % 1) * 60)).padStart(2, "0")} /km
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Avg heart rate" hint="optional">
            <Input type="number" suffix="bpm" value={hr || ""} onChange={(e) => setHr(Number(e.target.value) || 0)} placeholder="–" />
          </Field>
          <Field label="Date">
            <Input type="date" max={todayKey()} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>

        <div className="flex items-center gap-3 rounded-[14px] bg-accent-soft px-4 py-3">
          <Flame className="size-5 text-accent" />
          <div className="flex-1">
            <p className="text-[15px] font-bold text-accent tabular">≈ {kcal} kcal</p>
            <p className="text-[11.5px] text-muted">
              {meta.met} MET × {weightKg} kg × {round(minutes / 60, 2)} h — an estimate. Planned cardio is already inside your calorie target; this doesn&apos;t add food back.
            </p>
          </div>
        </div>

        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Incline, speed, how it felt…" className="min-h-[64px]" />
      </div>
    </Sheet>
  );
}
