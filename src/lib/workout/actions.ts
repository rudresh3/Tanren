import { db } from "@/lib/db";
import { put, remove } from "@/lib/db/repo";
import type { Exercise, SplitDay, WorkoutSession, WorkoutSet } from "@/lib/types";
import { nowIso, round } from "@/lib/utils";

/** Epley estimated 1RM — used for PR detection and progressive-overload trend. */
export function e1rm(weightKg: number, reps: number): number {
  if (reps <= 0 || weightKg <= 0) return 0;
  if (reps === 1) return weightKg;
  return round(weightKg * (1 + reps / 30), 1);
}

export function setVolume(s: Pick<WorkoutSet, "reps" | "weightKg">) {
  return s.reps * s.weightKg;
}

export async function previousSets(exerciseId: string, beforeDate: string, excludeSessionId?: string): Promise<WorkoutSet[]> {
  const sets = await db.workout_sets.where("exerciseId").equals(exerciseId).and((s) => s.completed && s.date < beforeDate && s.sessionId !== excludeSessionId).toArray();
  if (!sets.length) return [];
  const lastDate = sets.reduce((a, s) => (s.date > a ? s.date : a), "");
  return sets.filter((s) => s.date === lastDate).sort((a, b) => a.setIndex - b.setIndex);
}

export async function bestSet(exerciseId: string, excludeSessionId?: string): Promise<WorkoutSet | undefined> {
  const sets = await db.workout_sets.where("exerciseId").equals(exerciseId).and((s) => s.completed && s.sessionId !== excludeSessionId).toArray();
  let best: WorkoutSet | undefined;
  for (const s of sets) if (!best || e1rm(s.weightKg, s.reps) > e1rm(best.weightKg, best.reps)) best = s;
  return best;
}

/** Create a session for a split day, pre-filling sets from last performance or defaults. */
export async function startSession(date: string, splitDay: SplitDay | { title: string; muscleGroups: SplitDay["muscleGroups"]; exerciseIds: string[] }): Promise<WorkoutSession> {
  const session = await put<WorkoutSession>("workout_sessions", {
    date,
    title: splitDay.title,
    muscleGroups: splitDay.muscleGroups,
    startedAt: nowIso(),
    endedAt: null,
    completed: false,
    exerciseOrder: splitDay.exerciseIds,
  });
  for (const exId of splitDay.exerciseIds) await addExerciseToSession(session, exId, false);
  return session;
}

export async function addExerciseToSession(session: WorkoutSession, exerciseId: string, updateOrder = true): Promise<void> {
  const ex = await db.exercises.get(exerciseId);
  if (!ex) return;
  const prev = await previousSets(exerciseId, session.date, session.id);
  const count = prev.length || ex.defaultSets || 3;
  for (let i = 0; i < count; i++) {
    const p = prev[i] ?? prev[prev.length - 1];
    await put<WorkoutSet>("workout_sets", {
      sessionId: session.id,
      exerciseId,
      setIndex: i,
      reps: p?.reps ?? ex.defaultReps ?? 10,
      weightKg: p?.weightKg ?? 0,
      restSec: p?.restSec ?? ex.defaultRestSec ?? 90,
      completed: false,
      date: session.date,
    });
  }
  if (updateOrder && !session.exerciseOrder.includes(exerciseId)) {
    await put<WorkoutSession>("workout_sessions", { ...session, exerciseOrder: [...session.exerciseOrder, exerciseId] });
  }
}

export async function removeExerciseFromSession(session: WorkoutSession, exerciseId: string) {
  const sets = await db.workout_sets.where("sessionId").equals(session.id).and((s) => s.exerciseId === exerciseId).toArray();
  for (const s of sets) await remove("workout_sets", s.id);
  await put<WorkoutSession>("workout_sessions", { ...session, exerciseOrder: session.exerciseOrder.filter((e) => e !== exerciseId) });
}

export async function addSet(session: WorkoutSession, exerciseId: string) {
  const sets = await db.workout_sets.where("sessionId").equals(session.id).and((s) => s.exerciseId === exerciseId).sortBy("setIndex");
  const last = sets[sets.length - 1];
  await put<WorkoutSet>("workout_sets", {
    sessionId: session.id,
    exerciseId,
    setIndex: sets.length,
    reps: last?.reps ?? 10,
    weightKg: last?.weightKg ?? 0,
    restSec: last?.restSec ?? 90,
    completed: false,
    date: session.date,
  });
}

export async function updateSet(set: WorkoutSet, changes: Partial<WorkoutSet>) {
  await put<WorkoutSet>("workout_sets", { ...set, ...changes });
}

export async function removeSet(set: WorkoutSet) {
  await remove("workout_sets", set.id);
}

/** Toggle completion; returns PR info when a new estimated-1RM record is set. */
export async function toggleSetComplete(set: WorkoutSet): Promise<{ isPR: boolean; prevBest?: WorkoutSet }> {
  const completed = !set.completed;
  await put<WorkoutSet>("workout_sets", { ...set, completed });
  if (!completed || set.weightKg <= 0) return { isPR: false };
  const best = await bestSet(set.exerciseId, set.sessionId);
  const isPR = !best || e1rm(set.weightKg, set.reps) > e1rm(best.weightKg, best.reps);
  return { isPR, prevBest: best };
}

export async function finishSession(session: WorkoutSession, notes?: string) {
  await put<WorkoutSession>("workout_sessions", { ...session, completed: true, endedAt: nowIso(), notes: notes ?? session.notes });
  // Drop untouched sets so history stays clean
  const sets = await db.workout_sets.where("sessionId").equals(session.id).toArray();
  for (const s of sets) if (!s.completed) await remove("workout_sets", s.id);
}

export async function deleteSession(session: WorkoutSession) {
  const sets = await db.workout_sets.where("sessionId").equals(session.id).toArray();
  for (const s of sets) await remove("workout_sets", s.id);
  await remove("workout_sessions", session.id);
}

export function sessionVolume(sets: WorkoutSet[]): number {
  return round(sets.filter((s) => s.completed).reduce((a, s) => a + setVolume(s), 0));
}

export async function saveExercise(data: Omit<Exercise, "id" | "createdAt" | "updatedAt">, existing?: Exercise) {
  return put<Exercise>("exercises", { ...data, id: existing?.id, createdAt: existing?.createdAt });
}
