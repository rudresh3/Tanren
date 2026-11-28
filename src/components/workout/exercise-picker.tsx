"use client";

import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { MUSCLE_COLORS } from "@/lib/data/muscle-colors";
import { ExerciseGif } from "@/components/workout/exercise-anim";
import { Sheet } from "@/components/ui/sheet";
import { Chip } from "@/components/ui/segmented";
import { useExercises } from "@/lib/hooks/use-data";
import { MUSCLE_GROUP_LABELS } from "@/lib/data/exercises";
import type { Exercise, MuscleGroup } from "@/lib/types";
import { haptic } from "@/lib/haptics";

export function ExercisePicker({ open, onOpenChange, onPick, exclude = [], preferGroups = [] }: { open: boolean; onOpenChange: (o: boolean) => void; onPick: (e: Exercise) => void; exclude?: string[]; preferGroups?: MuscleGroup[] }) {
  const exercises = useExercises();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<MuscleGroup | "all">(preferGroups[0] ?? "all");

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return exercises
      .filter((e) => !exclude.includes(e.id))
      .filter((e) => group === "all" || e.muscleGroup === group || e.secondary?.includes(group))
      .filter((e) => !t || e.name.toLowerCase().includes(t) || e.equipment.toLowerCase().includes(t));
  }, [exercises, q, group, exclude]);

  const groups = Object.keys(MUSCLE_GROUP_LABELS) as MuscleGroup[];

  return (
    <Sheet open={open} onOpenChange={onOpenChange} height="full" title="Add exercise">
      <div className="flex h-12 items-center gap-2 rounded-[14px] bg-elevated px-4 focus-within:ring-2 focus-within:ring-accent/50">
        <Search className="size-[18px] text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exercises" className="h-full flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-2" />
      </div>
      <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1">
        <Chip active={group === "all"} onClick={() => setGroup("all")}>
          All
        </Chip>
        {groups.map((g) => (
          <Chip key={g} active={group === g} onClick={() => setGroup(g)}>
            {MUSCLE_GROUP_LABELS[g]}
          </Chip>
        ))}
      </div>
      <div className="mt-3 grid gap-1.5 pb-6">
        {list.map((e) => (
          <button
            key={e.id}
            onClick={() => {
              haptic("success");
              onPick(e);
              onOpenChange(false);
            }}
            className="flex items-center gap-3 rounded-[16px] bg-elevated/60 px-3 py-3 text-left active:scale-[0.99] active:bg-elevated"
          >
            <ExerciseGif exerciseId={e.id} color={MUSCLE_COLORS[e.muscleGroup]} className="size-14 shrink-0 rounded-[14px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold">{e.name}</p>
              <p className="truncate text-[12px] text-muted">
                {MUSCLE_GROUP_LABELS[e.muscleGroup]} · {e.equipment}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-card px-2.5 py-1 text-[11.5px] font-semibold text-muted tabular">
              {e.defaultSets}×{e.defaultReps}
            </span>
            <div className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-black">
              <Plus className="size-4" />
            </div>
          </button>
        ))}
        {!list.length ? <p className="py-10 text-center text-[14px] text-muted">No exercises match.</p> : null}
      </div>
    </Sheet>
  );
}
