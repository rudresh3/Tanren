"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, Pencil, Plus, Search, Trash2, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Chip } from "@/components/ui/segmented";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Field, Input, Select } from "@/components/ui/input";
import { Card, EmptyState } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TrendChart } from "@/components/charts/lazy";
import { db } from "@/lib/db";
import { put, remove } from "@/lib/db/repo";
import { useExercises } from "@/lib/hooks/use-data";
import { exerciseSchema, type ExerciseForm } from "@/lib/schemas";
import { e1rm, saveExercise } from "@/lib/workout/actions";
import { MUSCLE_GROUP_LABELS } from "@/lib/data/exercises";
import type { Exercise, MuscleGroup, WorkoutSplit } from "@/lib/types";
import { shortDate } from "@/lib/dates";
import { formatNumber } from "@/lib/utils";
import { ExerciseGif } from "@/components/workout/exercise-anim";
import { MUSCLE_COLORS } from "@/lib/data/muscle-colors";

export function ExerciseDB() {
  const exercises = useExercises();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<MuscleGroup | "all">("all");
  const [detail, setDetail] = useState<Exercise | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return exercises.filter((e) => (group === "all" || e.muscleGroup === group) && (!t || e.name.toLowerCase().includes(t)));
  }, [exercises, q, group]);

  const grouped = useMemo(() => {
    const m = new Map<MuscleGroup, Exercise[]>();
    for (const e of list) m.set(e.muscleGroup, [...(m.get(e.muscleGroup) ?? []), e]);
    return [...m.entries()];
  }, [list]);

  return (
    <Page
      title="Exercises"
      subtitle={`${exercises.length} in database`}
      back="/workout"
      right={
        <Button
          size="icon"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          aria-label="Add exercise"
        >
          <Plus />
        </Button>
      }
    >
      <div className="grid gap-3">
        <div className="flex h-12 items-center gap-2 rounded-[14px] bg-card px-4 focus-within:ring-2 focus-within:ring-accent/50">
          <Search className="size-[18px] text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="h-full flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-2" />
        </div>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          <Chip active={group === "all"} onClick={() => setGroup("all")}>
            All
          </Chip>
          {(Object.keys(MUSCLE_GROUP_LABELS) as MuscleGroup[]).map((g) => (
            <Chip key={g} active={group === g} onClick={() => setGroup(g)}>
              {MUSCLE_GROUP_LABELS[g]}
            </Chip>
          ))}
        </div>
        {grouped.length ? (
          grouped.map(([g, list]) => (
            <section key={g}>
              <p className="mb-2 px-1 text-[12px] font-semibold uppercase tracking-wider text-muted">{MUSCLE_GROUP_LABELS[g]}</p>
              <Card className="divide-y divide-line/70 p-0">
                {list.map((e) => (
                  <button key={e.id} onClick={() => setDetail(e)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-elevated/60">
                    <ExerciseGif exerciseId={e.id} color={MUSCLE_COLORS[e.muscleGroup]} className="size-14 shrink-0 rounded-[14px]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{e.name}</p>
                      <p className="text-[12px] text-muted">
                        {e.equipment} · {e.defaultSets}×{e.defaultReps} · rest {e.defaultRestSec}s{e.isCustom ? " · custom" : ""}
                      </p>
                    </div>
                  </button>
                ))}
              </Card>
            </section>
          ))
        ) : (
          <EmptyState title="No exercises" description="Add a custom exercise with the + button." />
        )}
      </div>

      <Sheet open={!!detail} onOpenChange={(o) => !o && setDetail(null)} title={detail?.name} description={detail ? `${MUSCLE_GROUP_LABELS[detail.muscleGroup]} · ${detail.equipment}` : ""} height="tall">
        {detail ? <ExerciseGif exerciseId={detail.id} color={MUSCLE_COLORS[detail.muscleGroup]} className="mb-3 aspect-[4/3] w-full rounded-[20px]" priority /> : null}
        {detail ? <ExerciseHistory exercise={detail} /> : null}
        {detail ? (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setEditing(detail);
                setFormOpen(true);
                setDetail(null);
              }}
            >
              <Pencil /> Edit
            </Button>
            <Button variant="danger" onClick={() => setConfirmDel(true)}>
              <Trash2 /> Delete
            </Button>
          </div>
        ) : null}
      </Sheet>

      <ExerciseFormSheet open={formOpen} onOpenChange={setFormOpen} exercise={editing} />
      <ConfirmDialog
        open={confirmDel}
        onOpenChange={setConfirmDel}
        title="Delete exercise?"
        description="Past sets remain in history. The exercise is removed from your split and picker."
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!detail) return;
          await remove("exercises", detail.id);
          const splits = await db.workout_splits.toArray();
          for (const s of splits) {
            await put<WorkoutSplit>("workout_splits", { ...s, days: s.days.map((d) => ({ ...d, exerciseIds: d.exerciseIds.filter((x) => x !== detail.id) })) });
          }
          setDetail(null);
          toast.success("Exercise deleted");
        }}
      />
    </Page>
  );
}

export function ExerciseHistory({ exercise }: { exercise: Exercise }) {
  const sets = useLiveQuery(() => db.workout_sets.where("exerciseId").equals(exercise.id).and((s) => s.completed).toArray(), [exercise.id]) ?? [];
  const byDate = useMemo(() => {
    const m = new Map<string, typeof sets>();
    for (const s of sets) m.set(s.date, [...(m.get(s.date) ?? []), s]);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [sets]);
  const best = sets.reduce<(typeof sets)[number] | null>((a, s) => (!a || e1rm(s.weightKg, s.reps) > e1rm(a.weightKg, a.reps) ? s : a), null);
  const data = byDate.map(([date, list]) => {
    const top = list.reduce((a, s) => (e1rm(s.weightKg, s.reps) > e1rm(a.weightKg, a.reps) ? s : a), list[0]);
    return { label: shortDate(date), e1rm: e1rm(top.weightKg, top.reps), top: top.weightKg, volume: list.reduce((a, s) => a + s.reps * s.weightKg, 0) };
  });
  return (
    <div className="grid gap-3 py-1">
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-[14px] bg-card p-3">
          <p className="text-[11px] uppercase tracking-wide text-muted">Sessions</p>
          <p className="text-[20px] font-bold tabular">{byDate.length}</p>
        </div>
        <div className="rounded-[14px] bg-card p-3">
          <p className="text-[11px] uppercase tracking-wide text-muted">Best set</p>
          <p className="text-[20px] font-bold tabular">{best ? `${best.weightKg}×${best.reps}` : "–"}</p>
        </div>
        <div className="rounded-[14px] bg-card p-3">
          <p className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-muted">
            <Trophy className="size-3 text-accent" /> e1RM
          </p>
          <p className="text-[20px] font-bold tabular">{best ? `${e1rm(best.weightKg, best.reps)}` : "–"}</p>
        </div>
      </div>
      {data.length >= 2 ? (
        <div className="rounded-[14px] bg-card p-3">
          <p className="mb-1 text-[12px] font-semibold text-muted">Estimated 1RM over time (kg)</p>
          <TrendChart data={data} series={[{ key: "e1rm", name: "e1RM", color: "var(--color-accent)", dot: true }]} height={160} formatter={(v) => `${v} kg`} />
        </div>
      ) : (
        <p className="rounded-[14px] bg-card px-4 py-6 text-center text-[13px] text-muted">Log this exercise in two or more sessions to see a trend.</p>
      )}
      {byDate.length ? (
        <div className="rounded-[14px] bg-card p-3">
          <p className="mb-2 text-[12px] font-semibold text-muted">Recent</p>
          <div className="grid gap-1.5">
            {[...byDate]
              .reverse()
              .slice(0, 6)
              .map(([date, list]) => (
                <div key={date} className="flex items-center justify-between text-[13px]">
                  <span className="text-muted">{shortDate(date)}</span>
                  <span className="tabular">{list.sort((a, b) => a.setIndex - b.setIndex).map((s) => (s.weightKg > 0 ? `${s.weightKg}×${s.reps}` : `${s.reps}`)).join("  ")}</span>
                  <span className="w-16 text-right text-muted tabular">{formatNumber(list.reduce((a, s) => a + s.reps * s.weightKg, 0))} kg</span>
                </div>
              ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ExerciseFormSheet({ open, onOpenChange, exercise }: { open: boolean; onOpenChange: (o: boolean) => void; exercise?: Exercise | null }) {
  const form = useForm<ExerciseForm>({ resolver: zodResolver(exerciseSchema), defaultValues: { name: "", muscleGroup: "chest", equipment: "Dumbbells", defaultSets: 3, defaultReps: 10, defaultRestSec: 90 } });
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [removeMedia, setRemoveMedia] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const existingMedia = useLiveQuery(async () => (exercise ? await db.exercise_media.get(exercise.id) : undefined), [exercise?.id]);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    form.reset(exercise ? { name: exercise.name, muscleGroup: exercise.muscleGroup, equipment: exercise.equipment, defaultSets: exercise.defaultSets ?? 3, defaultReps: exercise.defaultReps ?? 10, defaultRestSec: exercise.defaultRestSec ?? 90 } : undefined);
    setMediaFile(null);
    setRemoveMedia(false);
  }, [open, exercise, form]);

  useEffect(() => {
    const blob = mediaFile ?? (!removeMedia ? existingMedia?.blob : undefined);
    if (!blob) {
      setPreviewUrl(null);
      return;
    }
    const u = URL.createObjectURL(blob);
    setPreviewUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [mediaFile, existingMedia, removeMedia]);

  const { register, control, formState: { errors } } = form;
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={exercise ? "Edit exercise" : "New exercise"}
      footer={
        <Button
          block
          size="lg"
          onClick={form.handleSubmit(async (v) => {
            const saved = await saveExercise({ ...v, muscleGroup: v.muscleGroup as MuscleGroup, isCustom: exercise?.isCustom ?? true, secondary: exercise?.secondary, isBodyweight: exercise?.isBodyweight, isTimed: exercise?.isTimed }, exercise ?? undefined);
            if (mediaFile) await db.exercise_media.put({ id: saved.id, blob: mediaFile, mime: mediaFile.type, createdAt: new Date().toISOString() });
            else if (removeMedia) await db.exercise_media.delete(saved.id);
            toast.success(exercise ? "Exercise updated" : "Exercise added");
            onOpenChange(false);
          })}
        >
          Save
        </Button>
      }
    >
      <div className="grid gap-4 py-2">
        <Field label="Name">
          <Input {...register("name")} error={errors.name?.message} placeholder="e.g. Incline cable fly" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Muscle group">
            <Controller
              control={control}
              name="muscleGroup"
              render={({ field }) => (
                <Select value={field.value} onChange={field.onChange}>
                  {(Object.keys(MUSCLE_GROUP_LABELS) as MuscleGroup[]).map((g) => (
                    <option key={g} value={g}>
                      {MUSCLE_GROUP_LABELS[g]}
                    </option>
                  ))}
                </Select>
              )}
            />
          </Field>
          <Field label="Equipment">
            <Input {...register("equipment")} error={errors.equipment?.message} />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Sets">
            <Input type="number" {...register("defaultSets")} error={errors.defaultSets?.message} />
          </Field>
          <Field label="Reps">
            <Input type="number" {...register("defaultReps")} error={errors.defaultReps?.message} />
          </Field>
          <Field label="Rest">
            <Input type="number" suffix="s" {...register("defaultRestSec")} error={errors.defaultRestSec?.message} />
          </Field>
        </div>

        <Field label="Demo GIF or image" hint="stays on this device">
          <input
            ref={fileRef}
            type="file"
            accept="image/gif,image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (f.size > 6 * 1024 * 1024) {
                toast.error("Keep it under 6 MB — a short GIF or a single photo works best.");
              } else {
                setMediaFile(f);
                setRemoveMedia(false);
              }
              e.target.value = "";
            }}
          />
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => fileRef.current?.click()} className="relative size-20 shrink-0 overflow-hidden rounded-[16px] bg-elevated active:scale-95" aria-label="Choose demo media">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="" className="size-full object-cover" />
              ) : (
                <ImagePlus className="absolute inset-0 m-auto size-6 text-muted" />
              )}
            </button>
            <div className="min-w-0 flex-1 text-[12.5px] leading-snug text-muted">
              {previewUrl ? (
                <>
                  <p className="text-fg">{mediaFile ? mediaFile.name : "Current demo"}</p>
                  <div className="mt-1.5 flex gap-2">
                    <button type="button" onClick={() => fileRef.current?.click()} className="font-semibold text-accent">
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMediaFile(null);
                        setRemoveMedia(true);
                      }}
                      className="font-semibold text-danger"
                    >
                      Remove
                    </button>
                  </div>
                </>
              ) : (
                <p>Add your own GIF (e.g. recorded on your phone and converted) or a photo. Built-in exercises already have demos; this is for custom ones or to override.</p>
              )}
            </div>
          </div>
        </Field>
      </div>
    </Sheet>
  );
}
