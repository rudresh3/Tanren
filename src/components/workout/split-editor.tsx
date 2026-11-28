"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Moon, Plus, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Stepper } from "@/components/ui/stepper";
import { ConfirmDialog } from "@/components/ui/dialog";
import { ExercisePicker } from "@/components/workout/exercise-picker";
import { put } from "@/lib/db/repo";
import { recomputeAutoTargets } from "@/lib/db/seed";
import { DEFAULT_FINISHER, finisherFor } from "@/lib/workout/load";
import { CARDIO_KINDS } from "@/lib/workout/cardio";
import { useActiveSplit, useExercises, useToday } from "@/lib/hooks/use-data";
import { DEFAULT_SPLIT_DAYS, MUSCLE_GROUP_LABELS } from "@/lib/data/exercises";
import type { MuscleGroup, SplitDay, WorkoutSplit } from "@/lib/types";
import { WEEKDAYS, WEEKDAYS_SHORT, dayOfWeek } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function SplitEditor() {
  const split = useActiveSplit();
  const exercises = useExercises();
  const today = useToday();
  const [day, setDay] = useState(dayOfWeek(today));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const exById = new Map(exercises.map((e) => [e.id, e]));

  if (!split) return <Page title="Weekly split" back="/workout">{null}</Page>;

  const d: SplitDay = split.days.find((x) => x.day === day) ?? { day, title: "Rest", muscleGroups: [], exerciseIds: [], isRest: true };
  const finisher = finisherFor(d);

  const saveDay = async (nd: SplitDay) => {
    const days = split.days.some((x) => x.day === nd.day) ? split.days.map((x) => (x.day === nd.day ? nd : x)) : [...split.days, nd];
    await put<WorkoutSplit>("workout_splits", { ...split, days });
    // Training days and finisher minutes feed the calorie model — keep auto targets in step.
    await recomputeAutoTargets();
  };

  const move = (idx: number, dir: -1 | 1) => {
    const ids = [...d.exerciseIds];
    const j = idx + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    haptic("selection");
    saveDay({ ...d, exerciseIds: ids });
  };

  return (
    <Page
      title="Weekly split"
      subtitle={split.name}
      back="/workout"
      right={
        <Button size="icon" variant="secondary" onClick={() => setConfirmReset(true)} aria-label="Reset to default">
          <RotateCcw />
        </Button>
      }
    >
      <div className="grid gap-3">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {DAY_ORDER.map((dd) => {
            const sd = split.days.find((x) => x.day === dd);
            return (
              <Chip key={dd} active={dd === day} onClick={() => setDay(dd)}>
                {WEEKDAYS_SHORT[dd]}
                {sd?.isRest ? <Moon className="ml-1 inline size-3" /> : null}
              </Chip>
            );
          })}
        </div>

        <Card className="grid gap-4 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[12px] font-medium uppercase tracking-wide text-muted">{WEEKDAYS[day]}</p>
              <p className="text-[15px] font-semibold">Rest day</p>
            </div>
            <Switch checked={d.isRest} onCheckedChange={(v) => saveDay({ ...d, isRest: v, title: v ? "Complete Rest" : d.title === "Complete Rest" ? "Workout" : d.title })} />
          </div>
          {!d.isRest ? (
            <>
              <div>
                <p className="mb-2 text-[12px] font-medium uppercase tracking-wide text-muted">Session title</p>
                <Input value={d.title} onChange={(e) => saveDay({ ...d, title: e.target.value })} placeholder="e.g. Chest + Triceps" />
              </div>
              <div className="rounded-[14px] bg-elevated/60 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Cardio finisher</p>
                    <p className="text-[12px] text-muted-2">After the last set · already counted in your calorie target</p>
                  </div>
                  <Switch checked={finisher !== null} onCheckedChange={(v) => saveDay({ ...d, cardio: v ? { ...DEFAULT_FINISHER } : null })} />
                </div>
                {finisher ? (
                  <div className="mt-3 grid gap-3">
                    <Stepper value={finisher.minutes} onChange={(m) => saveDay({ ...d, cardio: { ...finisher, minutes: m } })} step={1} min={5} max={60} unit="min" size="sm" />
                    <div className="flex flex-wrap gap-2">
                      {CARDIO_KINDS.map((k) => (
                        <Chip key={k.kind} active={finisher.kind === k.kind} onClick={() => saveDay({ ...d, cardio: { ...finisher, kind: k.kind } })} className="h-8 px-3 text-[13px]">
                          {k.label}
                        </Chip>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
              <div>
                <p className="mb-2 text-[12px] font-medium uppercase tracking-wide text-muted">Muscle groups</p>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(MUSCLE_GROUP_LABELS) as MuscleGroup[]).map((g) => (
                    <Chip key={g} active={d.muscleGroups.includes(g)} onClick={() => saveDay({ ...d, muscleGroups: d.muscleGroups.includes(g) ? d.muscleGroups.filter((x) => x !== g) : [...d.muscleGroups, g] })} className="h-8 px-3 text-[13px]">
                      {MUSCLE_GROUP_LABELS[g]}
                    </Chip>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </Card>

        {!d.isRest ? (
          <>
            <Card className="p-0">
              {d.exerciseIds.length ? (
                <div className="divide-y divide-line/70">
                  {d.exerciseIds.map((id, i) => {
                    const e = exById.get(id);
                    return (
                      <div key={id} className="flex items-center gap-2 px-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px] font-medium">{e?.name ?? "Missing exercise"}</p>
                          {e ? (
                            <p className="text-[12px] text-muted">
                              {MUSCLE_GROUP_LABELS[e.muscleGroup]} · {e.defaultSets}×{e.defaultReps}
                            </p>
                          ) : null}
                        </div>
                        <button onClick={() => move(i, -1)} className={cn("grid size-8 place-items-center rounded-full text-muted active:bg-elevated", i === 0 && "opacity-30")} aria-label="Move up">
                          <ArrowUp className="size-4" />
                        </button>
                        <button onClick={() => move(i, 1)} className={cn("grid size-8 place-items-center rounded-full text-muted active:bg-elevated", i === d.exerciseIds.length - 1 && "opacity-30")} aria-label="Move down">
                          <ArrowDown className="size-4" />
                        </button>
                        <button
                          onClick={() => {
                            haptic("warning");
                            saveDay({ ...d, exerciseIds: d.exerciseIds.filter((x) => x !== id) });
                          }}
                          className="grid size-8 place-items-center rounded-full text-danger active:bg-elevated"
                          aria-label="Remove"
                        >
                          <X className="size-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="px-4 py-6 text-center text-[13.5px] text-muted">No exercises yet for {WEEKDAYS[day]}.</p>
              )}
            </Card>
            <Button variant="secondary" size="lg" block onClick={() => setPickerOpen(true)}>
              <Plus /> Add exercise
            </Button>
          </>
        ) : null}
        <p className="px-1 text-[12px] text-muted-2">Changes apply to future sessions. Each workout is still fully editable on the day — add or drop exercises without touching the split. Training days and finisher minutes also feed your calorie target.</p>
      </div>

      <ExercisePicker open={pickerOpen} onOpenChange={setPickerOpen} exclude={d.exerciseIds} preferGroups={d.muscleGroups} onPick={(e) => saveDay({ ...d, exerciseIds: [...d.exerciseIds, e.id] })} />
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset to default split?"
        description="Mon Chest+Triceps · Tue Back+Biceps+Abs · Wed Legs · Thu Shoulders+Arms+Abs · Fri Rest · Sat Chest+Back+Shoulders · Sun Legs+Arms"
        confirmLabel="Reset"
        onConfirm={async () => {
          await put<WorkoutSplit>("workout_splits", { ...split, days: DEFAULT_SPLIT_DAYS });
          await recomputeAutoTargets();
          toast.success("Split reset to default");
        }}
      />
    </Page>
  );
}
