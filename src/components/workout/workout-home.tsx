"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { BookOpen, Check, Flame, HeartPulse, History, Moon, Play, Settings2, Sparkles } from "lucide-react";
import { CardioSheet } from "@/components/workout/cardio-sheet";
import { cardioLabel } from "@/lib/workout/cardio";
import { finisherFor } from "@/lib/workout/load";
import type { CardioLog } from "@/lib/types";
import { prettyDate } from "@/lib/dates";
import { Page } from "@/components/ui/page";
import { Card, ListGroup, ListRow, SectionTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { db } from "@/lib/db";
import { useActiveSplit, useExercises, useSessionsForDate, useToday } from "@/lib/hooks/use-data";
import { startSession, sessionVolume } from "@/lib/workout/actions";
import { MUSCLE_GROUP_LABELS, RECOVERY_GUIDE, WARMUP_GUIDE } from "@/lib/data/exercises";
import { dayOfWeek, lastNDays, weekStartKey, shiftDateKey, WEEKDAYS_SHORT } from "@/lib/dates";
import { cn, formatNumber } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import { ExerciseGif } from "@/components/workout/exercise-anim";
import { ExerciseDemoSheet } from "@/components/workout/exercise-demo-sheet";
import { MUSCLE_COLORS } from "@/lib/data/muscle-colors";
import type { Exercise } from "@/lib/types";

export function WorkoutHome() {
  const today = useToday();
  const router = useRouter();
  const split = useActiveSplit();
  const exercises = useExercises();
  const sessions = useSessionsForDate(today);
  const [guideOpen, setGuideOpen] = useState<"warmup" | "recovery" | null>(null);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState<Exercise | null>(null);
  const [cardioOpen, setCardioOpen] = useState(false);
  const [cardioEdit, setCardioEdit] = useState<CardioLog | null>(null);

  const weekStart = weekStartKey();
  const weekDays = Array.from({ length: 7 }, (_, i) => shiftDateKey(weekStart, i));
  const weekSessions = useLiveQuery(() => db.workout_sessions.where("date").between(weekDays[0], weekDays[6], true, true).toArray(), [weekStart]) ?? [];
  const weekSets = useLiveQuery(() => db.workout_sets.where("date").between(weekDays[0], weekDays[6], true, true).toArray(), [weekStart]) ?? [];
  const weekCardio = useLiveQuery(() => db.cardio_logs.where("date").between(weekDays[0], weekDays[6], true, true).reverse().sortBy("date"), [weekStart]) ?? [];
  const last28 = lastNDays(28);
  const sessions28 = useLiveQuery(() => db.workout_sessions.where("date").between(last28[0], last28[27], true, true).and((s) => s.completed).count(), [last28[0]]) ?? 0;

  const splitDay = split?.days.find((d) => d.day === dayOfWeek(today));
  const active = sessions.find((s) => !s.completed);
  const done = sessions.find((s) => s.completed);
  const exById = new Map(exercises.map((e) => [e.id, e]));
  const weekVolume = sessionVolume(weekSets);
  const weekDone = weekSessions.filter((s) => s.completed).length;
  const plannedThisWeek = split?.days.filter((d) => !d.isRest).length ?? 0;

  // Cardio finisher: every completed session on a day the split plans one should have a cardio log.
  const todayFinisher = finisherFor(splitDay);
  const todayCardio = weekCardio.filter((c) => c.date === today);
  const finisherDates = [...new Set(weekSessions.filter((s) => s.completed).map((s) => s.date))].filter((date) => finisherFor(split?.days.find((d) => d.day === dayOfWeek(date))));
  const finishersDone = finisherDates.filter((date) => weekCardio.some((c) => c.date === date)).length;
  const finishersMissed = finisherDates.length - finishersDone;
  const [finisherMode, setFinisherMode] = useState(false);

  const begin = async () => {
    if (!splitDay) return;
    setBusy(true);
    try {
      const s = await startSession(today, splitDay);
      haptic("success");
      router.push(`/workout/session/${s.id}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page
      title="Workout"
      right={
        <Link href="/workout/history" className="grid size-10 place-items-center rounded-full bg-card active:scale-95" aria-label="History">
          <History className="size-5" />
        </Link>
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
        {/* Week strip */}
        <Card className="p-3">
          <div className="grid grid-cols-7 gap-1">
            {weekDays.map((d) => {
              const sd = split?.days.find((x) => x.day === dayOfWeek(d));
              const s = weekSessions.find((x) => x.date === d && x.completed);
              const isToday = d === today;
              const past = d < today;
              return (
                <div key={d} className="flex flex-col items-center gap-1.5">
                  <span className={cn("text-[10.5px] font-semibold uppercase", isToday ? "text-accent" : "text-muted")}>{WEEKDAYS_SHORT[dayOfWeek(d)]}</span>
                  <div
                    className={cn(
                      "grid size-9 place-items-center rounded-full text-[12px] font-bold",
                      s ? "bg-accent text-black" : sd?.isRest ? "bg-elevated text-muted-2" : past ? "bg-elevated text-danger/70" : isToday ? "ring-2 ring-accent text-fg" : "bg-elevated text-muted"
                    )}
                  >
                    {s ? <Check className="size-4" strokeWidth={3} /> : sd?.isRest ? <Moon className="size-3.5" /> : d.slice(-2).replace(/^0/, "")}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-line/70 pt-3 text-[12.5px] text-muted">
            <span>
              <span className="font-semibold text-fg tabular">{weekDone}</span> / {plannedThisWeek} sessions this week
            </span>
            <span>
              Volume <span className="font-semibold text-fg tabular">{formatNumber(weekVolume)}</span> kg
            </span>
          </div>
        </Card>

        {/* Today */}
        <Card className="min-w-0 overflow-hidden p-5">
          <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Today</p>
          <h2 className="mt-1 text-[24px] font-bold tracking-tight">{splitDay?.title ?? "No split configured"}</h2>
          {splitDay && !splitDay.isRest ? (
            <>
              <p className="mt-1 text-[13px] text-muted">{splitDay.muscleGroups.map((g) => MUSCLE_GROUP_LABELS[g]).join(" · ")}</p>
              <div className="no-scrollbar -mx-5 mt-4 flex gap-2.5 overflow-x-auto px-5 pb-1">
                {splitDay.exerciseIds.map((id, i) => {
                  const e = exById.get(id);
                  if (!e) return null;
                  return (
                    <button key={id} onClick={() => setDemo(e)} className="w-[132px] shrink-0 text-left active:scale-[0.97]">
                      <div className="relative overflow-hidden rounded-[16px]">
                        <ExerciseGif exerciseId={e.id} color={MUSCLE_COLORS[e.muscleGroup]} className="aspect-square w-full" />
                        <span className="absolute left-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-black/70 text-[11px] font-bold text-white backdrop-blur">{i + 1}</span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[12.5px] font-semibold leading-tight">{e.name}</p>
                      <p className="text-[11px] text-muted tabular">
                        {e.defaultSets} × {e.defaultReps}
                      </p>
                    </button>
                  );
                })}
              </div>
              <div className="mt-4">
                {done ? (
                  <>
                    <Button block size="lg" variant="subtle" onClick={() => router.push(`/workout/session/${done.id}`)}>
                      <Check /> Completed · view session
                    </Button>
                    {todayFinisher && !todayCardio.length ? (
                      <div className="mt-2 flex items-center gap-3 rounded-[14px] bg-warn/10 px-3.5 py-3 ring-1 ring-warn/30">
                        <HeartPulse className="size-5 shrink-0 text-warn" />
                        <div className="min-w-0 flex-1">
                          <p className="text-[13.5px] font-semibold">Cardio finisher not logged</p>
                          <p className="text-[12px] text-muted">
                            Planned {todayFinisher.minutes} min {cardioLabel(todayFinisher.kind).toLowerCase()}
                          </p>
                        </div>
                        <Button size="sm" onClick={() => { setCardioEdit(null); setFinisherMode(true); setCardioOpen(true); }}>
                          Log now
                        </Button>
                      </div>
                    ) : todayCardio.length ? (
                      <p className="mt-2 flex items-center gap-1.5 px-1 text-[12.5px] text-muted">
                        <HeartPulse className="size-3.5 text-accent" /> Cardio done · {todayCardio.map((c) => `${cardioLabel(c.kind)} ${c.minutes} min`).join(", ")}
                      </p>
                    ) : null}
                  </>
                ) : active ? (
                  <Button block size="lg" onClick={() => router.push(`/workout/session/${active.id}`)}>
                    <Play /> Continue workout
                  </Button>
                ) : (
                  <Button block size="lg" onClick={begin} loading={busy} hapticKind="medium">
                    <Play /> Start workout
                  </Button>
                )}
              </div>
            </>
          ) : splitDay?.isRest ? (
            <div className="mt-3 rounded-[14px] bg-elevated px-4 py-3 text-[13.5px] leading-snug text-muted">
              Rest day. A 20–40 minute walk, stretching and a full night&apos;s sleep do more for progress than an extra session.
              {!done && !active ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="mt-2 -ml-2 text-accent"
                  onClick={async () => {
                    const s = await startSession(today, { title: "Extra session", muscleGroups: [], exerciseIds: [] });
                    router.push(`/workout/session/${s.id}`);
                  }}
                >
                  Train anyway →
                </Button>
              ) : null}
            </div>
          ) : (
            <Button className="mt-3" variant="secondary" onClick={() => router.push("/workout/split")}>
              Set up your split
            </Button>
          )}
        </Card>

        {/* Cardio */}
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Cardio · this week</p>
              <p className="mt-0.5 text-[22px] font-bold tabular">
                {weekCardio.reduce((a, c) => a + c.minutes, 0)} <span className="text-[13px] font-medium text-muted">min</span>
                <span className="ml-2 text-[13px] font-medium text-muted tabular">≈ {formatNumber(weekCardio.reduce((a, c) => a + c.kcal, 0))} kcal</span>
              </p>
            </div>
            <Button size="sm" variant="subtle" onClick={() => { setCardioEdit(null); setFinisherMode(false); setCardioOpen(true); }}>
              <HeartPulse /> Log cardio
            </Button>
          </div>
          {finisherDates.length ? (
            <div className="mt-3 flex items-center gap-2 text-[12.5px]">
              <span className="rounded-full bg-accent-soft px-2.5 py-1 font-semibold text-accent tabular">{finishersDone} finisher{finishersDone === 1 ? "" : "s"} done</span>
              {finishersMissed ? <span className="rounded-full bg-warn/15 px-2.5 py-1 font-semibold text-warn tabular">{finishersMissed} missed</span> : <span className="text-muted">none missed this week</span>}
            </div>
          ) : null}
          {weekCardio.length ? (
            <div className="mt-3 grid gap-1.5">
              {weekCardio.slice(0, 4).map((c) => (
                <button key={c.id} onClick={() => { setCardioEdit(c); setCardioOpen(true); }} className="flex items-center justify-between rounded-[10px] bg-elevated/60 px-3 py-2 text-left text-[13px] active:bg-elevated">
                  <span className="truncate">
                    {cardioLabel(c.kind)}
                    <span className="text-muted"> · {prettyDate(c.date)}</span>
                  </span>
                  <span className="shrink-0 text-muted tabular">
                    {c.minutes} min{c.distanceKm ? ` · ${c.distanceKm} km` : ""} · {c.kcal} kcal
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[12.5px] text-muted">Walks, runs, cycling and machine sessions. Calories are MET-based estimates and don&apos;t change your food targets.</p>
          )}
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4">
            <Flame className="size-5 text-accent" />
            <p className="mt-2 text-[24px] font-bold tabular">{sessions28}</p>
            <p className="text-[12px] text-muted">workouts · last 28 days</p>
          </Card>
          <Card className="p-4" onClick={() => setGuideOpen("warmup")}>
            <Sparkles className="size-5 text-warn" />
            <p className="mt-2 text-[15px] font-semibold">Warm-up</p>
            <p className="text-[12px] text-muted">& recovery guide</p>
          </Card>
        </div>

        <SectionTitle>Manage</SectionTitle>
        <ListGroup>
          <ListRow icon={<Settings2 />} title="Weekly split" subtitle={split?.name ?? "Default"} onClick={() => router.push("/workout/split")} />
          <ListRow icon={<BookOpen />} title="Exercise database" subtitle={`${exercises.length} exercises`} onClick={() => router.push("/workout/exercises")} />
          <ListRow icon={<History />} title="History & records" subtitle="Sessions, volume, PRs" onClick={() => router.push("/workout/history")} />
          <ListRow icon={<Play />} title="Exercise demos" subtitle="Choose GIF style · offline cache" onClick={() => router.push("/workout/demos")} />
        </ListGroup>
      </div>

      <ExerciseDemoSheet exercise={demo} onClose={() => setDemo(null)} />
      <CardioSheet open={cardioOpen} onOpenChange={setCardioOpen} date={today} existing={cardioEdit} defaults={finisherMode ? todayFinisher : null} sessionId={finisherMode ? done?.id ?? null : null} />

      <Sheet open={guideOpen !== null} onOpenChange={(o) => !o && setGuideOpen(null)} title="Warm-up & recovery">
        <div className="grid gap-4 py-2">
          <div>
            <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-accent">Before every session</p>
            <ol className="grid gap-2 text-[14px] leading-snug text-muted">
              {WARMUP_GUIDE.map((g, i) => (
                <li key={i} className="flex gap-2">
                  <span className="font-bold text-fg">{i + 1}.</span>
                  {g}
                </li>
              ))}
            </ol>
          </div>
          <div>
            <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-accent">Recovery</p>
            <ul className="grid gap-2 text-[14px] leading-snug text-muted">
              {RECOVERY_GUIDE.map((g, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent" />
                  {g}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-[12px] text-muted-2">General guidance only. Stop and seek professional advice for sharp pain, dizziness or chest discomfort.</p>
        </div>
      </Sheet>
    </Page>
  );
}
