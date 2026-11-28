"use client";

import { Info } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { ExerciseGif } from "@/components/workout/exercise-anim";
import { EXERCISE_GIFS } from "@/lib/data/exercise-media";
import { MUSCLE_COLORS } from "@/lib/data/muscle-colors";
import { MUSCLE_GROUP_LABELS, WARMUP_GUIDE } from "@/lib/data/exercises";
import type { Exercise } from "@/lib/types";

/** Full-size looping demo for one exercise, with target muscles and defaults. */
export function ExerciseDemoSheet({ exercise, onClose }: { exercise: Exercise | null; onClose: () => void }) {
  if (!exercise) return null;
  const color = MUSCLE_COLORS[exercise.muscleGroup];
  const approx = EXERCISE_GIFS[exercise.id]?.approx;
  const hasGif = !!EXERCISE_GIFS[exercise.id];
  return (
    <Sheet open={!!exercise} onOpenChange={(o) => !o && onClose()} title={exercise.name} description={`${MUSCLE_GROUP_LABELS[exercise.muscleGroup]} · ${exercise.equipment}`} height="tall">
      <div className="grid gap-3 py-2">
        <ExerciseGif exerciseId={exercise.id} color={color} className="aspect-square w-full rounded-[22px]" priority />
        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-full px-3 py-1 text-[12px] font-semibold" style={{ background: `${color}22`, color }}>
            {MUSCLE_GROUP_LABELS[exercise.muscleGroup]} · primary
          </span>
          {(exercise.secondary ?? []).map((g) => (
            <span key={g} className="rounded-full bg-elevated px-3 py-1 text-[12px] font-medium text-muted">
              {MUSCLE_GROUP_LABELS[g]}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            ["Sets", exercise.defaultSets ?? 3],
            [exercise.isTimed ? "Seconds" : "Reps", exercise.defaultReps ?? 10],
            ["Rest", `${exercise.defaultRestSec ?? 90}s`],
          ].map(([l, v]) => (
            <div key={String(l)} className="rounded-[14px] bg-elevated py-2.5 text-center">
              <p className="text-[18px] font-bold tabular">{v}</p>
              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted">{l}</p>
            </div>
          ))}
        </div>
        <div className="card p-4">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Form cues</p>
          <ul className="mt-2 grid gap-1.5 text-[13.5px] leading-snug">
            <li>Control the lowering phase for 2–3 seconds; don&apos;t drop the weight.</li>
            <li>Keep the target muscle tense — stop 1–2 reps short of form breaking.</li>
            <li>Exhale on the effort, inhale on the way back.</li>
            {exercise.notes ? <li className="text-accent">{exercise.notes}</li> : null}
          </ul>
          <p className="mt-3 text-[11.5px] text-muted-2">First lift of the day? {WARMUP_GUIDE[2]}</p>
        </div>
        {hasGif ? (
          <p className="flex gap-2 px-1 text-[11px] leading-snug text-muted-2">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            {approx ? "Closest available demo for this movement. " : ""}Animation stored in the app (from ExerciseGymGifsDB; rights belong to the original authors).
          </p>
        ) : null}
      </div>
    </Sheet>
  );
}
