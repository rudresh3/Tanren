"use client";

import { memo, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowDown, ArrowUp, Check, ChevronDown, ChevronLeft, Clock, Disc3, Dumbbell, Flame, HeartPulse, Minus, MoreHorizontal, Plus, Timer, Trash2, Trophy, TrendingUp, X } from "lucide-react";
import { CardioSheet } from "@/components/workout/cardio-sheet";
import { cardioLabel } from "@/lib/workout/cardio";
import { finisherFor } from "@/lib/workout/load";
import { dayOfWeek } from "@/lib/dates";
import { useActiveSplit } from "@/lib/hooks/use-data";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/card";
import { ProgressRing } from "@/components/ui/progress";
import { ExercisePicker } from "@/components/workout/exercise-picker";
import { PlateCalculator } from "@/components/workout/plate-calculator";
import { db } from "@/lib/db";
import { put } from "@/lib/db/repo";
import { useExercises } from "@/lib/hooks/use-data";
import { useElapsed, useRestTimer } from "@/lib/hooks/use-timer";
import { addExerciseToSession, addSet, deleteSession, e1rm, finishSession, previousSets, removeExerciseFromSession, removeSet, sessionVolume, toggleSetComplete, updateSet } from "@/lib/workout/actions";
import { suggestNext } from "@/lib/workout/progression";
import { MUSCLE_GROUP_LABELS } from "@/lib/data/exercises";
import type { Exercise, WorkoutSession, WorkoutSet } from "@/lib/types";
import { cn, formatDuration, formatNumber, round } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import { MUSCLE_COLORS } from "@/lib/data/muscle-colors";
import { ExerciseGif } from "@/components/workout/exercise-anim";
import { ExerciseDemoSheet } from "@/components/workout/exercise-demo-sheet";

export { MUSCLE_COLORS };

export function Session({ id }: { id: string }) {
  const router = useRouter();
  const session = useLiveQuery(() => db.workout_sessions.get(id), [id]);
  const sets = useLiveQuery(() => db.workout_sets.where("sessionId").equals(id).toArray(), [id]) ?? [];
  const exercises = useExercises();
  const exById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const elapsed = useElapsed(session?.startedAt, !session?.completed);
  const rest = useRestTimer();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [menuEx, setMenuEx] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [prev, setPrev] = useState<Record<string, WorkoutSet[]>>({});
  const [plates, setPlates] = useState<{ weight: number; reps: number } | null>(null);
  const [editing, setEditing] = useState<WorkoutSet | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [prSetIds, setPrSetIds] = useState<string[]>([]);
  const [demo, setDemo] = useState<Exercise | null>(null);
  const [cardioOpen, setCardioOpen] = useState(false);
  const split = useActiveSplit();
  const sessionCardio = useLiveQuery(() => db.cardio_logs.where("date").equals(session?.date ?? "").toArray(), [session?.date]) ?? [];

  const orderKey = session?.exerciseOrder.join(",");
  useEffect(() => {
    if (!session) return;
    Promise.all(session.exerciseOrder.map(async (exId) => [exId, await previousSets(exId, session.date, session.id)] as const)).then((pairs) => setPrev(Object.fromEntries(pairs)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderKey, session?.date, session?.id]);

  if (session === undefined) return <div className="min-h-dvh" />;
  if (!session)
    return (
      <div className="px-4 pt-16">
        <EmptyState title="Session not found" action={<Button onClick={() => router.push("/workout")}>Back</Button>} />
      </div>
    );

  const readOnly = session.completed;
  const completedSets = sets.filter((s) => s.completed);
  const volume = sessionVolume(sets);
  const progressPct = sets.length ? (completedSets.length / sets.length) * 100 : 0;
  const duration = session.completed && session.endedAt ? Math.floor((new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime()) / 1000) : elapsed;
  const doneExercises = session.exerciseOrder.filter((exId) => {
    const ss = sets.filter((s) => s.exerciseId === exId);
    return ss.length > 0 && ss.every((s) => s.completed);
  }).length;
  // The first exercise with an unfinished set is "current" — it gets the highlight.
  const currentExId = session.exerciseOrder.find((exId) => sets.some((s) => s.exerciseId === exId && !s.completed));
  const allStrengthDone = sets.length > 0 && completedSets.length === sets.length;
  const finisher = finisherFor(split?.days.find((d) => d.day === dayOfWeek(session.date)));
  const cardioPending = !!finisher && sessionCardio.length === 0;

  const onToggle = async (s: WorkoutSet) => {
    const res = await toggleSetComplete(s);
    if (!s.completed) {
      haptic("medium");
      if (res.isPR && s.weightKg > 0) {
        haptic("success");
        setPrSetIds((ids) => [...ids, s.id]);
        toast(`New PR · ${exById.get(s.exerciseId)?.name}`, { description: `${s.weightKg} kg × ${s.reps} (e1RM ${e1rm(s.weightKg, s.reps)} kg)`, icon: <Trophy className="size-4 text-accent" /> });
      }
      if (!readOnly && s.restSec > 0) rest.start(s.restSec);
      // Auto-collapse an exercise once every set is done
      const remaining = sets.filter((x) => x.exerciseId === s.exerciseId && !x.completed && x.id !== s.id);
      if (!remaining.length) setTimeout(() => setCollapsed((c) => ({ ...c, [s.exerciseId]: true })), 450);
    } else {
      setPrSetIds((ids) => ids.filter((x) => x !== s.id));
    }
  };

  const moveExercise = (exId: string, dir: -1 | 1) => {
    const idx = session.exerciseOrder.indexOf(exId);
    const j = idx + dir;
    if (j < 0 || j >= session.exerciseOrder.length) return;
    const o = [...session.exerciseOrder];
    [o[idx], o[j]] = [o[j], o[idx]];
    put<WorkoutSession>("workout_sessions", { ...session, exerciseOrder: o });
    haptic("selection");
  };

  return (
    <div className="min-h-dvh pb-[calc(var(--tabbar-h)+var(--sab)+120px)]">
      {/* ---------------------------------------------------------------- Sticky compact bar */}
      <header className="glass safe-top sticky top-0 z-30 border-b border-line/50 px-4 pb-2.5">
        <div className="flex items-center gap-2">
          <button onClick={() => router.push("/workout")} className="-ml-2 grid size-9 place-items-center rounded-full text-accent active:bg-elevated" aria-label="Back">
            <ChevronLeft className="size-6" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-bold leading-tight">{session.title}</p>
            <p className="flex items-center gap-1 text-[12px] text-muted tabular">
              {!readOnly ? <span className="size-1.5 animate-pulse rounded-full bg-accent" /> : null}
              {formatDuration(duration)} · {completedSets.length}/{sets.length} sets
            </p>
          </div>
          {!readOnly ? (
            <Button size="sm" onClick={() => setFinishOpen(true)} hapticKind="medium">
              Finish
            </Button>
          ) : (
            <span className="flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-[12px] font-semibold text-accent">
              <Check className="size-3.5" strokeWidth={3} /> Done
            </span>
          )}
        </div>
        <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-elevated">
          <div className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out" style={{ width: `${progressPct}%` }} />
        </div>
      </header>

      <main className="grid gap-3 px-4 pt-4">
        {/* ---------------------------------------------------------------- Hero */}
        <section className="card relative overflow-hidden p-5 animate-fade-up">
          <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-accent/10 blur-3xl" />
          <div className="flex items-center gap-5">
            <ProgressRing value={progressPct} size={112} stroke={10}>
              <div className="text-center">
                <p className="text-[26px] font-extrabold leading-none tabular">{Math.round(progressPct)}%</p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-muted">{readOnly ? "complete" : "done"}</p>
              </div>
            </ProgressRing>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap gap-1.5">
                {session.muscleGroups.length ? (
                  session.muscleGroups.map((g) => (
                    <span key={g} className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ background: `${MUSCLE_COLORS[g]}1f`, color: MUSCLE_COLORS[g] }}>
                      {MUSCLE_GROUP_LABELS[g]}
                    </span>
                  ))
                ) : (
                  <span className="rounded-full bg-elevated px-2.5 py-1 text-[11px] font-semibold text-muted">Custom session</span>
                )}
              </div>
              <p className="mt-3 text-[32px] font-extrabold leading-none tracking-tight tabular">{formatDuration(duration)}</p>
              <p className="mt-1 text-[12px] text-muted">
                {readOnly ? "Total time" : "Elapsed"} · {doneExercises}/{session.exerciseOrder.length} exercises
              </p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2">
            <HeroStat icon={<Dumbbell className="size-4" />} label="Volume" value={`${formatNumber(volume)}`} unit="kg" />
            <HeroStat icon={<Flame className="size-4" />} label="Sets" value={`${completedSets.length}`} unit={`/${sets.length}`} />
            <HeroStat icon={<Trophy className="size-4" />} label="PRs" value={`${prSetIds.length}`} accent={prSetIds.length > 0} />
          </div>
        </section>

        {/* ---------------------------------------------------------------- Exercises */}
        {session.exerciseOrder.length === 0 ? (
          <EmptyState icon={<Dumbbell />} title="No exercises yet" description="Add the exercises you're doing today." action={<Button onClick={() => setPickerOpen(true)}>Add exercise</Button>} />
        ) : null}

        {session.exerciseOrder.map((exId, idx) => {
          const ex = exById.get(exId);
          if (!ex) return null;
          const exSets = sets.filter((s) => s.exerciseId === exId).sort((a, b) => a.setIndex - b.setIndex);
          return (
            <ExerciseCard
              key={exId}
              index={idx + 1}
              exercise={ex}
              sets={exSets}
              prev={prev[exId] ?? []}
              readOnly={readOnly}
              isCurrent={!readOnly && exId === currentExId}
              collapsed={!!collapsed[exId]}
              prSetIds={prSetIds}
              onToggleCollapse={() => setCollapsed((c) => ({ ...c, [exId]: !c[exId] }))}
              onToggle={onToggle}
              onEdit={setEditing}
              onAddSet={() => {
                haptic("light");
                addSet(session, exId);
              }}
              onMenu={() => setMenuEx(exId)}
              onDemo={() => {
                haptic("light");
                setDemo(ex);
              }}
              onPlates={(w, r) => setPlates({ weight: w, reps: r })}
              onApplySuggestion={async (w, r) => {
                for (const s of exSets) if (!s.completed) await updateSet(s, { weightKg: w, reps: r });
                haptic("success");
                toast.success(`Sets updated to ${w > 0 ? `${w} kg × ` : ""}${r}`, { duration: 1400 });
              }}
            />
          );
        })}

        {!readOnly ? (
          <button
            onClick={() => setPickerOpen(true)}
            className="flex items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-line py-5 text-[15px] font-semibold text-muted transition-colors active:border-accent active:text-accent"
          >
            <Plus className="size-5" /> Add exercise
          </button>
        ) : null}

        {/* ---------------------------------------------------------------- Cardio finisher */}
        {finisher || sessionCardio.length ? (
          <section className={cn("card p-4", !readOnly && !sessionCardio.length && allStrengthDone && "ring-1 ring-water/50")}>
            <div className="flex items-center gap-3">
              <div className={cn("grid size-11 shrink-0 place-items-center rounded-[14px]", sessionCardio.length ? "bg-accent text-on-accent" : "bg-water/15 text-water")}>{sessionCardio.length ? <Check className="size-5" strokeWidth={3} /> : <HeartPulse className="size-5" />}</div>
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-bold leading-tight">Cardio finisher</p>
                <p className="text-[12px] text-muted">
                  {sessionCardio.length
                    ? sessionCardio.map((c) => `${cardioLabel(c.kind)} · ${c.minutes} min${c.distanceKm ? ` · ${c.distanceKm} km` : ""} · ≈${c.kcal} kcal`).join(" · ")
                    : finisher
                      ? `Planned: ${finisher.minutes} min ${cardioLabel(finisher.kind).toLowerCase()} after the last set`
                      : "Not planned today"}
                </p>
              </div>
              {!readOnly ? (
                <Button size="sm" variant={sessionCardio.length ? "secondary" : "primary"} onClick={() => setCardioOpen(true)}>
                  {sessionCardio.length ? "Add more" : "Log cardio"}
                </Button>
              ) : null}
            </div>
            {!readOnly && !sessionCardio.length && allStrengthDone ? <p className="mt-3 rounded-[12px] bg-water/10 px-3 py-2 text-[12.5px] text-water">Strength done — hop on the treadmill or bike now. Finishing without cardio counts as a missed finisher.</p> : null}
          </section>
        ) : null}

        {session.notes ? (
          <div className="card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Notes</p>
            <p className="mt-1 text-[14px] leading-snug">{session.notes}</p>
          </div>
        ) : null}

        {readOnly ? (
          <Button variant="danger" block onClick={() => setConfirmDel(true)}>
            <Trash2 /> Delete session
          </Button>
        ) : null}
      </main>

      {/* ---------------------------------------------------------------- Floating rest timer */}
      {rest.running ? <RestTimer remaining={rest.remaining} total={rest.total} onAdjust={rest.adjust} onSkip={rest.stop} /> : null}

      {/* ---------------------------------------------------------------- Sheets */}
      <ExercisePicker open={pickerOpen} onOpenChange={setPickerOpen} exclude={session.exerciseOrder} preferGroups={session.muscleGroups} onPick={(e) => addExerciseToSession(session, e.id)} />
      {plates ? <PlateCalculator key={`${plates.weight}-${plates.reps}`} open onOpenChange={(o) => !o && setPlates(null)} initialWeight={plates.weight} reps={plates.reps} /> : null}

      <ExerciseDemoSheet exercise={demo} onClose={() => setDemo(null)} />
      <CardioSheet open={cardioOpen} onOpenChange={setCardioOpen} date={session.date} defaults={finisher} sessionId={session.id} />

      <SetEditor
        set={editing}
        exercise={editing ? exById.get(editing.exerciseId) : undefined}
        previous={editing ? (prev[editing.exerciseId] ?? [])[editing.setIndex] : undefined}
        canDelete={!!editing && sets.filter((s) => s.exerciseId === editing.exerciseId).length > 1}
        onClose={() => setEditing(null)}
      />

      <Sheet open={menuEx !== null} onOpenChange={(o) => !o && setMenuEx(null)} title={menuEx ? exById.get(menuEx)?.name : ""} description="Only affects this workout — your split stays the same.">
        <div className="grid gap-2 py-2">
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              size="lg"
              onClick={() => {
                if (menuEx) moveExercise(menuEx, -1);
                setMenuEx(null);
              }}
            >
              <ArrowUp /> Move up
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => {
                if (menuEx) moveExercise(menuEx, 1);
                setMenuEx(null);
              }}
            >
              <ArrowDown /> Move down
            </Button>
          </div>
          <Button
            variant="danger"
            size="lg"
            block
            onClick={async () => {
              if (menuEx) await removeExerciseFromSession(session, menuEx);
              setMenuEx(null);
            }}
          >
            <Trash2 /> Remove from this workout
          </Button>
        </div>
      </Sheet>

      <FinishSheet
        open={finishOpen}
        onOpenChange={setFinishOpen}
        duration={elapsed}
        volume={volume}
        completed={completedSets.length}
        total={sets.length}
        prs={prSetIds.length}
        cardioPending={cardioPending}
        cardioSummary={sessionCardio.length ? sessionCardio.map((c) => `${cardioLabel(c.kind)} ${c.minutes} min`).join(", ") : null}
        onLogCardio={() => setCardioOpen(true)}
        perExercise={session.exerciseOrder
          .map((exId) => {
            const ex = exById.get(exId);
            const done = sets.filter((s) => s.exerciseId === exId && s.completed);
            return ex ? { name: ex.name, color: MUSCLE_COLORS[ex.muscleGroup], sets: done.length, best: done.reduce<WorkoutSet | null>((a, s) => (!a || e1rm(s.weightKg, s.reps) > e1rm(a.weightKg, a.reps) ? s : a), null) } : null;
          })
          .filter((x): x is NonNullable<typeof x> => x !== null)}
        notes={notes}
        setNotes={setNotes}
        onSave={async () => {
          await finishSession(session, notes || undefined);
          rest.stop();
          toast.success("Workout saved. Great session.");
          setFinishOpen(false);
          router.push("/workout");
        }}
      />

      <ConfirmDialog
        open={confirmDel}
        onOpenChange={setConfirmDel}
        title="Delete this session?"
        description="All sets from this workout will be removed from your history."
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          await deleteSession(session);
          router.replace("/workout/history");
        }}
      />
    </div>
  );
}

/* ====================================================================== Hero stat */
function HeroStat({ icon, label, value, unit, accent }: { icon: React.ReactNode; label: string; value: string; unit?: string; accent?: boolean }) {
  return (
    <div className={cn("rounded-[14px] px-3 py-2.5", accent ? "bg-accent text-black" : "bg-elevated")}>
      <div className={cn("flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide", accent ? "text-black/70" : "text-muted")}>
        {icon}
        {label}
      </div>
      <p className="mt-1 text-[19px] font-bold leading-none tabular">
        {value}
        {unit ? <span className={cn("ml-0.5 text-[12px] font-medium", accent ? "text-black/60" : "text-muted")}>{unit}</span> : null}
      </p>
    </div>
  );
}

/* ====================================================================== Exercise card */
function ExerciseCard({
  index,
  exercise,
  sets,
  prev,
  readOnly,
  isCurrent,
  collapsed,
  prSetIds,
  onToggleCollapse,
  onToggle,
  onEdit,
  onAddSet,
  onMenu,
  onDemo,
  onPlates,
  onApplySuggestion,
}: {
  onDemo: () => void;
  index: number;
  exercise: Exercise;
  sets: WorkoutSet[];
  prev: WorkoutSet[];
  readOnly: boolean;
  isCurrent: boolean;
  collapsed: boolean;
  prSetIds: string[];
  onToggleCollapse: () => void;
  onToggle: (s: WorkoutSet) => void;
  onEdit: (s: WorkoutSet) => void;
  onAddSet: () => void;
  onMenu: () => void;
  onPlates: (weight: number, reps: number) => void;
  onApplySuggestion: (weight: number, reps: number) => void;
}) {
  const color = MUSCLE_COLORS[exercise.muscleGroup];
  const unit = exercise.isTimed ? "sec" : "reps";
  const done = sets.filter((s) => s.completed).length;
  const allDone = sets.length > 0 && done === sets.length;
  const anyDone = done > 0;
  const nextSet = sets.find((s) => !s.completed);
  const suggestion = !readOnly && !exercise.isTimed ? suggestNext(exercise, prev) : null;
  const isBarbell = /barbell|bench press|squat|deadlift|row|hip thrust|skull/i.test(`${exercise.equipment} ${exercise.name}`);
  const exVolume = round(sets.filter((s) => s.completed).reduce((a, s) => a + s.reps * s.weightKg, 0));
  const bestPrev = prev.reduce<WorkoutSet | null>((a, s) => (!a || e1rm(s.weightKg, s.reps) > e1rm(a.weightKg, a.reps) ? s : a), null);

  return (
    <section
      className={cn("card overflow-hidden p-0 transition-shadow animate-fade-up", isCurrent && "ring-1 ring-accent/50", allDone && !readOnly && "opacity-90")}
      style={isCurrent ? { boxShadow: "0 0 0 1px rgba(198,255,69,0.25), 0 12px 40px rgba(198,255,69,0.08)" } : undefined}
    >
      {/* Hero demo for the exercise you're on right now */}
      {isCurrent && !collapsed ? (
        <button onClick={onDemo} className="relative block w-full" aria-label={`Show ${exercise.name} demo`}>
          <ExerciseGif exerciseId={exercise.id} color={color} className="aspect-[16/11] w-full" rounded={false} priority />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#171719] to-transparent" />
          <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-accent backdrop-blur">
            <span className="size-1.5 animate-pulse rounded-full bg-accent" /> Now
          </span>
          <span className="absolute right-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">Tap for form</span>
        </button>
      ) : null}

      {/* Header */}
      <div className={cn("flex items-center gap-3 px-4", isCurrent && !collapsed ? "pt-1" : "pt-4")}>
        {!(isCurrent && !collapsed) ? (
          <button onClick={onDemo} className="relative size-14 shrink-0 overflow-hidden rounded-[16px] active:scale-95" aria-label={`Show ${exercise.name} demo`}>
            <ExerciseGif exerciseId={exercise.id} color={color} className="size-full" />
            <span className="absolute bottom-1 left-1 grid size-5 place-items-center rounded-full text-[10.5px] font-extrabold" style={{ background: allDone ? "var(--color-accent)" : color, color: "#000" }}>
              {allDone ? <Check className="size-3" strokeWidth={3.5} /> : index}
            </span>
          </button>
        ) : null}
        <button onClick={onToggleCollapse} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={!collapsed}>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-bold leading-tight">{exercise.name}</p>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-muted">
              <span className="size-1.5 shrink-0 rounded-full" style={{ background: color }} />
              {MUSCLE_GROUP_LABELS[exercise.muscleGroup]} · {exercise.equipment}
            </p>
          </div>
          <ChevronDown className={cn("size-5 shrink-0 text-muted-2 transition-transform", collapsed && "-rotate-90")} />
        </button>
        {!readOnly ? (
          <div className="flex items-center">
            {isBarbell && nextSet ? (
              <button onClick={() => onPlates(nextSet.weightKg, nextSet.reps)} className="grid size-9 place-items-center rounded-full text-muted active:bg-elevated" aria-label="Plates & warm-up">
                <Disc3 className="size-[18px]" />
              </button>
            ) : null}
            <button onClick={onMenu} className="grid size-9 place-items-center rounded-full text-muted active:bg-elevated" aria-label="Options">
              <MoreHorizontal className="size-5" />
            </button>
          </div>
        ) : null}
      </div>

      {/* Set progress segments */}
      <div className="mt-3 flex gap-1 px-4">
        {sets.map((s) => (
          <div key={s.id} className="h-1.5 flex-1 rounded-full transition-colors duration-300" style={{ background: s.completed ? "var(--color-accent)" : s.id === nextSet?.id && isCurrent ? `${color}66` : "#26262a" }} />
        ))}
      </div>
      <div className="mt-1.5 flex items-center justify-between px-4 text-[11px] text-muted tabular">
        <span>
          {done}/{sets.length} sets{exVolume ? ` · ${formatNumber(exVolume)} kg` : ""}
        </span>
        <span>{bestPrev ? `Last best ${bestPrev.weightKg > 0 ? `${bestPrev.weightKg}×` : ""}${bestPrev.reps}` : "First time"}</span>
      </div>

      {collapsed ? (
        <div className="h-4" />
      ) : (
        <div className="px-3 pb-3 pt-3 animate-fade-in">
          {/* Progression suggestion */}
          {suggestion && !anyDone ? (
            <button onClick={() => onApplySuggestion(suggestion.weightKg, suggestion.reps)} className="mb-3 flex w-full items-center gap-3 rounded-[14px] bg-accent-soft px-3 py-2.5 text-left active:scale-[0.99]">
              <div className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-black">
                <TrendingUp className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-bold text-accent">
                  Try {suggestion.weightKg > 0 ? `${suggestion.weightKg} kg × ` : ""}
                  {suggestion.reps}
                </p>
                <p className="truncate text-[11.5px] text-muted">{suggestion.note}</p>
              </div>
              <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold text-black">Apply</span>
            </button>
          ) : null}

          {/* Column headers */}
          <div className="grid grid-cols-[36px_1fr_1fr_1fr_48px] items-center gap-2 px-1 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-2">
            <span className="text-center">Set</span>
            <span>Previous</span>
            <span className="text-center">kg</span>
            <span className="text-center">{unit}</span>
            <span />
          </div>

          <div className="grid gap-1.5">
            {sets.map((s, i) => (
              <SetRow
                key={s.id}
                n={i + 1}
                set={s}
                previous={prev[i]}
                isNext={isCurrent && s.id === nextSet?.id}
                isPR={prSetIds.includes(s.id)}
                readOnly={readOnly}
                color={color}
                onToggle={() => onToggle(s)}
                onEdit={() => onEdit(s)}
              />
            ))}
          </div>

          {!readOnly ? (
            <div className="mt-2.5 flex items-center gap-2">
              <button onClick={onAddSet} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] bg-elevated text-[13.5px] font-semibold text-fg active:scale-[0.98]">
                <Plus className="size-4" /> Add set
              </button>
              <label className="flex h-10 items-center gap-1.5 rounded-[12px] bg-elevated px-3 text-[12.5px] text-muted">
                <Timer className="size-4 shrink-0" />
                <select
                  value={sets[0]?.restSec ?? 90}
                  onChange={(e) => sets.forEach((x) => updateSet(x, { restSec: Number(e.target.value) }))}
                  className="h-full appearance-none bg-transparent pr-1 text-[16px] font-semibold text-fg outline-none"
                  aria-label="Rest time"
                >
                  {[0, 30, 45, 60, 90, 120, 150, 180, 240].map((v) => (
                    <option key={v} value={v}>
                      {v ? `${v}s rest` : "No rest"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

/* ====================================================================== Set row */
const SetRow = memo(function SetRow({ n, set, previous, isNext, isPR, readOnly, color, onToggle, onEdit }: { n: number; set: WorkoutSet; previous?: WorkoutSet; isNext: boolean; isPR: boolean; readOnly: boolean; color: string; onToggle: () => void; onEdit: () => void }) {
  const done = set.completed;
  return (
    <div
      className={cn(
        "grid grid-cols-[36px_1fr_1fr_1fr_48px] items-center gap-2 rounded-[14px] px-1 py-1.5 transition-all duration-300",
        done ? "bg-accent/[0.12]" : isNext ? "bg-elevated" : "bg-elevated/40"
      )}
      style={isNext && !done ? { boxShadow: `inset 0 0 0 1px ${color}55` } : undefined}
    >
      <div className="flex justify-center">
        <span className={cn("grid size-7 place-items-center rounded-full text-[12.5px] font-bold tabular", done ? "bg-accent text-black" : isNext ? "text-black" : "bg-card text-muted")} style={isNext && !done ? { background: color } : undefined}>
          {isPR ? <Trophy className="size-3.5" /> : n}
        </span>
      </div>
      <span className="truncate text-[12.5px] text-muted-2 tabular">{previous ? (previous.weightKg > 0 ? `${previous.weightKg} × ${previous.reps}` : `${previous.reps}`) : "—"}</span>
      <ValueCell value={set.weightKg} readOnly={readOnly || done} onClick={onEdit} done={done} />
      <ValueCell value={set.reps} readOnly={readOnly || done} onClick={onEdit} done={done} />
      <button
        onClick={onToggle}
        disabled={readOnly}
        className={cn(
          "mx-auto grid size-10 place-items-center rounded-[12px] transition-all duration-200 active:scale-90",
          done ? "bg-accent text-black shadow-[0_4px_16px_rgba(198,255,69,0.35)]" : "bg-card text-muted-2 ring-1 ring-line"
        )}
        aria-label={done ? "Mark incomplete" : "Mark complete"}
      >
        <Check className={cn("size-5 transition-transform", done && "scale-110")} strokeWidth={3} />
      </button>
    </div>
  );
});

function ValueCell({ value, readOnly, onClick, done }: { value: number; readOnly: boolean; onClick: () => void; done: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={readOnly && !done}
      className={cn("h-10 rounded-[10px] text-center text-[17px] font-bold tabular transition-colors", done ? "text-fg" : "bg-card text-fg active:bg-[#2a2a2e]")}
    >
      {value}
    </button>
  );
}

/* ====================================================================== Set editor sheet */
function SetEditor({ set, exercise, previous, canDelete, onClose }: { set: WorkoutSet | null; exercise?: Exercise; previous?: WorkoutSet; canDelete: boolean; onClose: () => void }) {
  const [weight, setWeight] = useState(0);
  const [reps, setReps] = useState(0);
  const [restSec, setRestSec] = useState(90);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!set) return;
    setWeight(set.weightKg);
    setReps(set.reps);
    setRestSec(set.restSec);
    setNote(set.notes ?? "");
  }, [set]);

  if (!set || !exercise) return null;
  const unit = exercise.isTimed ? "sec" : "reps";
  const est = e1rm(weight, reps);

  const save = async (complete?: boolean) => {
    await updateSet(set, { weightKg: weight, reps, restSec, notes: note.trim() || undefined, ...(complete ? { completed: true } : {}) });
    haptic(complete ? "success" : "light");
    onClose();
  };

  return (
    <Sheet
      open={!!set}
      onOpenChange={(o) => !o && onClose()}
      title={`Set ${set.setIndex + 1}`}
      description={exercise.name}
      footer={
        <div className="flex gap-2">
          {canDelete ? (
            <Button
              variant="danger"
              size="lg"
              onClick={async () => {
                await removeSet(set);
                haptic("warning");
                onClose();
              }}
              aria-label="Delete set"
            >
              <Trash2 />
            </Button>
          ) : null}
          <Button variant="secondary" size="lg" className="flex-1" onClick={() => save(false)}>
            Save
          </Button>
          {!set.completed ? (
            <Button size="lg" className="flex-1" onClick={() => save(true)}>
              <Check /> Save & done
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="grid gap-3 py-2">
        {previous ? (
          <button
            onClick={() => {
              setWeight(previous.weightKg);
              setReps(previous.reps);
              haptic("selection");
            }}
            className="flex items-center justify-between rounded-[14px] bg-elevated px-4 py-2.5 text-[13px] active:scale-[0.99]"
          >
            <span className="flex items-center gap-2 text-muted">
              <Clock className="size-4" /> Last time
            </span>
            <span className="font-semibold tabular">
              {previous.weightKg > 0 ? `${previous.weightKg} kg × ` : ""}
              {previous.reps} {unit} <span className="ml-1 text-[11px] font-medium text-accent">use</span>
            </span>
          </button>
        ) : null}

        <BigStepper label="Weight" unit="kg" value={weight} onChange={setWeight} step={2.5} dp={1} quick={[-5, -2.5, 2.5, 5, 10]} />
        <BigStepper label={exercise.isTimed ? "Duration" : "Reps"} unit={unit} value={reps} onChange={(v) => setReps(Math.round(v))} step={1} dp={0} quick={exercise.isTimed ? [-15, 15, 30] : [-2, -1, 1, 2]} />

        <div className="card p-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Rest after this set</p>
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
            {[0, 45, 60, 90, 120, 180, 240].map((v) => (
              <button key={v} onClick={() => setRestSec(v)} className={cn("h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold transition-colors", restSec === v ? "bg-accent text-black" : "bg-elevated text-muted")}>
                {v ? (v >= 60 ? `${v / 60}${v % 60 ? `:${String(v % 60).padStart(2, "0")}` : ""} min` : `${v}s`) : "Off"}
              </button>
            ))}
          </div>
        </div>

        <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note — form cue, RPE, pain…" className="min-h-[60px]" />

        {weight > 0 && reps > 0 && !exercise.isTimed ? (
          <p className="text-center text-[12px] text-muted">
            Estimated 1RM <span className="font-semibold text-fg tabular">{est} kg</span> · volume {formatNumber(weight * reps)} kg
          </p>
        ) : null}
      </div>
    </Sheet>
  );
}

function BigStepper({ label, unit, value, onChange, step, dp, quick }: { label: string; unit: string; value: number; onChange: (v: number) => void; step: number; dp: number; quick: number[] }) {
  const set = (v: number) => {
    haptic("selection");
    onChange(round(Math.max(0, v), dp));
  };
  return (
    <div className="card p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-2 flex items-center justify-between gap-3">
        <button onClick={() => set(value - step)} className="grid size-14 shrink-0 place-items-center rounded-[16px] bg-elevated active:scale-90" aria-label={`Decrease ${label}`}>
          <Minus className="size-6" />
        </button>
        <div className="flex min-w-0 flex-1 items-baseline justify-center gap-1">
          <input
            type="number"
            inputMode="decimal"
            value={value}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              onChange(Number.isNaN(v) ? 0 : round(Math.max(0, v), dp));
            }}
            className="w-full min-w-0 bg-transparent text-center text-[44px] font-extrabold leading-none tracking-tight tabular outline-none"
          />
          <span className="shrink-0 text-[14px] font-medium text-muted">{unit}</span>
        </div>
        <button onClick={() => set(value + step)} className="grid size-14 shrink-0 place-items-center rounded-[16px] bg-accent text-black active:scale-90" aria-label={`Increase ${label}`}>
          <Plus className="size-6" />
        </button>
      </div>
      <div className="mt-3 flex gap-1.5">
        {quick.map((q) => (
          <button key={q} onClick={() => set(value + q)} className="h-8 flex-1 rounded-[10px] bg-elevated text-[12.5px] font-semibold tabular text-muted active:bg-[#2a2a2e] active:text-fg">
            {q > 0 ? "+" : ""}
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ====================================================================== Floating rest timer */
function RestTimer({ remaining, total, onAdjust, onSkip }: { remaining: number; total: number; onAdjust: (d: number) => void; onSkip: () => void }) {
  const pct = total ? (remaining / total) * 100 : 0;
  const almost = remaining <= 10;
  return (
    <div className="fixed inset-x-0 z-40 mx-auto max-w-lg px-4 animate-pop" style={{ bottom: "calc(var(--tabbar-h) + var(--sab) + 12px)" }}>
      <div className="glass flex items-center gap-3 rounded-[22px] border border-line/70 p-2.5 pr-3 shadow-[0_12px_40px_rgba(0,0,0,0.55)]">
        <ProgressRing value={pct} size={54} stroke={5} color={almost ? "var(--color-warn)" : "var(--color-accent)"}>
          <Timer className={cn("size-5", almost ? "text-warn" : "text-accent")} />
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-semibold uppercase tracking-widest text-muted">Rest</p>
          <p className={cn("text-[28px] font-extrabold leading-none tabular", almost && "text-warn")}>{formatDuration(remaining)}</p>
        </div>
        <button onClick={() => onAdjust(-15)} className="grid h-10 w-12 place-items-center rounded-[12px] bg-elevated text-[12.5px] font-bold tabular active:scale-90" aria-label="Minus 15 seconds">
          −15
        </button>
        <button onClick={() => onAdjust(15)} className="grid h-10 w-12 place-items-center rounded-[12px] bg-elevated text-[12.5px] font-bold tabular active:scale-90" aria-label="Plus 15 seconds">
          +15
        </button>
        <button onClick={onSkip} className="grid size-10 place-items-center rounded-[12px] bg-accent text-black active:scale-90" aria-label="Skip rest">
          <X className="size-5" />
        </button>
      </div>
    </div>
  );
}

/* ====================================================================== Finish summary */
function FinishSheet({
  open,
  onOpenChange,
  duration,
  volume,
  completed,
  total,
  prs,
  cardioPending,
  cardioSummary,
  onLogCardio,
  perExercise,
  notes,
  setNotes,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  duration: number;
  volume: number;
  completed: number;
  total: number;
  prs: number;
  cardioPending: boolean;
  cardioSummary: string | null;
  onLogCardio: () => void;
  perExercise: Array<{ name: string; color: string; sets: number; best: WorkoutSet | null }>;
  notes: string;
  setNotes: (s: string) => void;
  onSave: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      height="tall"
      title="Finish workout"
      description={completed < total ? `${total - completed} unticked set${total - completed === 1 ? "" : "s"} will be discarded.` : "Every planned set completed."}
      footer={
        <Button
          block
          size="lg"
          hapticKind="success"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onSave();
            } finally {
              setBusy(false);
            }
          }}
        >
          <Check /> Save workout
        </Button>
      }
    >
      <div className="grid gap-3 py-2">
        <div className="card relative overflow-hidden p-5 text-center">
          <div className="pointer-events-none absolute inset-x-0 -top-16 mx-auto size-40 rounded-full bg-accent/15 blur-3xl" />
          <div className="mx-auto grid size-14 place-items-center rounded-full bg-accent text-black">
            <Trophy className="size-7" />
          </div>
          <p className="mt-3 text-[22px] font-extrabold tracking-tight">{completed === 0 ? "Nothing ticked yet" : prs > 0 ? `${prs} new PR${prs === 1 ? "" : "s"}!` : "Solid session"}</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <SummaryStat label="Time" value={formatDuration(duration)} />
            <SummaryStat label="Sets" value={`${completed}/${total}`} />
            <SummaryStat label="Volume" value={`${formatNumber(volume)}`} unit="kg" />
          </div>
        </div>

        {cardioPending ? (
          <div className="flex items-center gap-3 rounded-[16px] bg-water/10 p-3.5 ring-1 ring-water/40">
            <HeartPulse className="size-5 shrink-0 text-water" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold">Cardio finisher not logged</p>
              <p className="text-[12px] text-muted">Saving now counts it as missed for today.</p>
            </div>
            <Button size="sm" onClick={onLogCardio}>
              Log cardio
            </Button>
          </div>
        ) : cardioSummary ? (
          <div className="flex items-center gap-3 rounded-[16px] bg-accent-soft p-3.5">
            <HeartPulse className="size-5 shrink-0 text-accent" />
            <p className="text-[13.5px]">
              <span className="font-semibold">Cardio done</span> · {cardioSummary}
            </p>
          </div>
        ) : null}

        {perExercise.length ? (
          <div className="card divide-y divide-line/70 p-0">
            {perExercise.map((e) => (
              <div key={e.name} className="flex items-center gap-3 px-4 py-3">
                <span className="size-2 shrink-0 rounded-full" style={{ background: e.color }} />
                <p className="min-w-0 flex-1 truncate text-[14px] font-medium">{e.name}</p>
                <p className="shrink-0 text-[12.5px] text-muted tabular">
                  {e.sets} set{e.sets === 1 ? "" : "s"}
                  {e.best ? ` · best ${e.best.weightKg > 0 ? `${e.best.weightKg}×` : ""}${e.best.reps}` : ""}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        <Textarea placeholder="How did it feel? Energy, pain, what to change next time…" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
    </Sheet>
  );
}

function SummaryStat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-[14px] bg-elevated px-2 py-2.5">
      <p className="text-[18px] font-bold leading-none tabular">
        {value}
        {unit ? <span className="ml-0.5 text-[11px] font-medium text-muted">{unit}</span> : null}
      </p>
      <p className="mt-1 text-[10.5px] font-semibold uppercase tracking-wide text-muted">{label}</p>
    </div>
  );
}
