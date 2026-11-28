"use client";

import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Ban, Beef, BookOpen, Brain, ChefHat, Check, Circle, Coffee, Droplets, Dumbbell, Flame, Footprints, Heart, HeartPulse, Leaf, Moon, Pill, Plus, Scale, Smile, Sun, Timer, Trash2, Zap, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Card, SectionTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Field, Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Bar } from "@/components/ui/progress";
import { ConfirmDialog } from "@/components/ui/dialog";
import { DateNav } from "@/components/ui/date-nav";
import { db } from "@/lib/db";
import { put, remove } from "@/lib/db/repo";
import { useHabits, useHabitLogs, useToday } from "@/lib/hooks/use-data";
import { useDayStatus } from "@/lib/hooks/use-day-status";
import { autoHabitValue, AUTO_HINTS } from "@/lib/habits/auto";
import { HABIT_ICONS } from "@/lib/data/habits";
import type { Habit, HabitLog } from "@/lib/types";
import { lastNDays, WEEKDAYS_SHORT, dayOfWeek } from "@/lib/dates";
import { cn, pct } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

const ICONS: Record<string, LucideIcon> = { Scale, Dumbbell, HeartPulse, Beef, Flame, Droplets, Footprints, Moon, ChefHat, Pill, BookOpen, Sun, Heart, Brain, Coffee, Ban, Timer, Smile, Leaf };
function HabitIcon({ name, className }: { name: string; className?: string }) {
  const Cmp = ICONS[name] ?? Circle;
  return <Cmp className={className} />;
}

export function Habits() {
  const today = useToday();
  const [date, setDate] = useState(today);
  const habits = useHabits();
  const allHabits = useLiveQuery(() => db.habits.orderBy("order").toArray(), []) ?? [];
  const logs = useHabitLogs(date);
  const status = useDayStatus(date);
  const [range, setRange] = useState<"7" | "30">("7");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<string>("Sun");
  const [confirmDel, setConfirmDel] = useState<Habit | null>(null);

  const days = useMemo(() => lastNDays(Number(range)), [range]);
  const rangeLogs = useLiveQuery(() => db.habit_logs.where("date").between(days[0], days[days.length - 1], true, true).toArray(), [days[0], days.length]) ?? [];

  useEffect(() => {
    if (formOpen) {
      setName(editing?.name ?? "");
      setIcon(editing?.icon ?? "Sun");
    }
  }, [formOpen, editing]);

  const isToday = date === today;
  const valueFor = (h: Habit): boolean => {
    const auto = isToday ? autoHabitValue(h.autoKey, status) : null;
    if (auto !== null) return auto;
    return logs.find((l) => l.habitId === h.id)?.completed ?? false;
  };
  const doneCount = habits.filter(valueFor).length;

  const toggle = async (h: Habit) => {
    const isAuto = isToday && autoHabitValue(h.autoKey, status) !== null;
    if (isAuto) {
      toast(AUTO_HINTS[h.autoKey as Exclude<typeof h.autoKey, null>] ?? "This habit updates automatically.");
      return;
    }
    const existing = logs.find((l) => l.habitId === h.id);
    haptic(existing?.completed ? "light" : "success");
    await put<HabitLog>("habit_logs", { id: existing?.id, createdAt: existing?.createdAt, date, habitId: h.id, completed: !(existing?.completed ?? false) });
  };

  const completion = (h: Habit) => {
    const hl = rangeLogs.filter((l) => l.habitId === h.id && l.completed).length;
    return pct(hl, days.length);
  };
  const overall = habits.length ? rangeLogs.filter((l) => l.completed && habits.some((h) => h.id === l.habitId)).length / (habits.length * days.length) : 0;

  const saveHabit = async () => {
    if (!name.trim()) return;
    await put<Habit>("habits", { id: editing?.id, createdAt: editing?.createdAt, name: name.trim(), icon, autoKey: editing?.autoKey ?? null, isActive: true, order: editing?.order ?? allHabits.length });
    toast.success(editing ? "Habit updated" : "Habit added");
    setFormOpen(false);
    setEditing(null);
  };

  return (
    <Page
      title="Habits"
      back="/more"
      right={
        <Button
          size="icon"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          aria-label="Add habit"
        >
          <Plus />
        </Button>
      }
    >
      <div className="grid gap-3">
        <DateNav date={date} onChange={setDate} />
        <Card className="p-5">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Completed</p>
              <p className="stat-lg tabular">
                {doneCount}
                <span className="text-[15px] font-medium text-muted"> / {habits.length}</span>
              </p>
            </div>
            <p className="text-[13px] text-muted">{doneCount === habits.length && habits.length ? "Perfect day 🎯" : `${habits.length - doneCount} to go`}</p>
          </div>
          <Bar value={pct(doneCount, habits.length)} className="mt-3" />
        </Card>

        <Card className="divide-y divide-line/70 p-0">
          {habits.map((h) => {
            const v = valueFor(h);
            const auto = isToday && h.autoKey && autoHabitValue(h.autoKey, status) !== null;
            return (
              <div key={h.id} className="flex items-center gap-3 px-4 py-3">
                <button
                  onClick={() => toggle(h)}
                  className={cn("grid size-10 shrink-0 place-items-center rounded-full border-2 transition-all active:scale-90", v ? "border-accent bg-accent text-black" : "border-muted-2 text-transparent")}
                  aria-label={v ? "Completed" : "Not completed"}
                >
                  <Check className="size-5" strokeWidth={3} />
                </button>
                <button
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  onClick={() => {
                    setEditing(h);
                    setFormOpen(true);
                  }}
                >
                  <HabitIcon name={h.icon} className={cn("size-[18px] shrink-0", v ? "text-accent" : "text-muted")} />
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-[15px] font-medium", v && "text-fg")}>{h.name}</p>
                    <p className="truncate text-[11.5px] text-muted">
                      {auto ? (
                        <span className="inline-flex items-center gap-1">
                          <Zap className="size-3 text-accent" /> auto
                        </span>
                      ) : (
                        "tap circle to toggle"
                      )}
                      {" · "}
                      {Math.round(completion(h))}% last {range}d
                    </p>
                  </div>
                </button>
              </div>
            );
          })}
        </Card>

        <SectionTitle action={<Segmented value={range} onChange={setRange} options={[{ value: "7", label: "Week" }, { value: "30", label: "Month" }]} size="sm" className="w-40" />}>Consistency</SectionTitle>
        <Card className="p-4">
          <p className="text-[12px] text-muted">
            Overall <span className="font-semibold text-fg tabular">{Math.round(overall * 100)}%</span> of habits completed over the last {range} days
          </p>
          <Bar value={overall * 100} className="mt-2" />
          <div className="mt-4 overflow-x-auto">
            <div className="grid gap-1" style={{ gridTemplateColumns: `minmax(90px, 1fr) repeat(${Math.min(days.length, 30)}, 10px)` }}>
              <span />
              {days.map((d) => (
                <span key={d} className="text-center text-[8px] text-muted-2">
                  {range === "7" ? WEEKDAYS_SHORT[dayOfWeek(d)][0] : ""}
                </span>
              ))}
              {habits.map((h) => (
                <HabitRow key={h.id} habit={h} days={days} logs={rangeLogs} />
              ))}
            </div>
          </div>
        </Card>
      </div>

      <Sheet
        open={formOpen}
        onOpenChange={(o) => {
          setFormOpen(o);
          if (!o) setEditing(null);
        }}
        title={editing ? "Edit habit" : "New habit"}
        description={editing?.autoKey ? AUTO_HINTS[editing.autoKey] : "Manual habits are ticked by you each day."}
        footer={
          <div className="flex gap-2">
            {editing ? (
              <Button variant="danger" size="lg" onClick={() => setConfirmDel(editing)}>
                <Trash2 />
              </Button>
            ) : null}
            <Button block size="lg" onClick={saveHabit} disabled={!name.trim()}>
              Save
            </Button>
          </div>
        }
      >
        <div className="grid gap-4 py-2">
          <Field label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. 10 min stretching" />
          </Field>
          <Field label="Icon">
            <div className="grid grid-cols-6 gap-2">
              {HABIT_ICONS.map((ic) => (
                <button key={ic} onClick={() => setIcon(ic)} className={cn("grid aspect-square place-items-center rounded-[12px] bg-elevated", icon === ic && "bg-accent text-black")} aria-label={ic}>
                  <HabitIcon name={ic} className="size-5" />
                </button>
              ))}
            </div>
          </Field>
        </div>
      </Sheet>
      <ConfirmDialog
        open={!!confirmDel}
        onOpenChange={(o) => !o && setConfirmDel(null)}
        title="Delete habit?"
        description="Its history will be removed."
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!confirmDel) return;
          const hl = await db.habit_logs.where("habitId").equals(confirmDel.id).toArray();
          for (const l of hl) await remove("habit_logs", l.id);
          await remove("habits", confirmDel.id);
          setFormOpen(false);
          setEditing(null);
        }}
      />
    </Page>
  );
}

function HabitRow({ habit, days, logs }: { habit: Habit; days: string[]; logs: HabitLog[] }) {
  return (
    <>
      <span className="truncate pr-2 text-[11px] text-muted">{habit.name}</span>
      {days.map((d) => {
        const done = logs.some((l) => l.habitId === habit.id && l.date === d && l.completed);
        return <span key={d} className={cn("size-[10px] rounded-[3px]", done ? "bg-accent" : "bg-elevated")} />;
      })}
    </>
  );
}
