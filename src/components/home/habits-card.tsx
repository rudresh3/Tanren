"use client";

import Link from "next/link";
import { Check, Zap } from "lucide-react";
import { toast } from "sonner";
import { Card, SectionTitle } from "@/components/ui/card";
import { Bar } from "@/components/ui/progress";
import { HabitIcon } from "@/components/habits/habit-icon";
import { put } from "@/lib/db/repo";
import { useHabitLogs, useHabits } from "@/lib/hooks/use-data";
import { autoHabitValue, AUTO_HINTS } from "@/lib/habits/auto";
import type { DayStatusSnapshot } from "@/lib/hooks/use-day-status";
import type { Habit, HabitLog } from "@/lib/types";
import { cn, pct } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

/**
 * Today's habit checklist on the Home screen — the same rows as More → Habits, so nobody has to
 * remember the feature exists. Auto habits tick themselves; manual ones toggle here.
 */
export function HabitsCard({ date, status, className, style }: { date: string; status: DayStatusSnapshot; className?: string; style?: React.CSSProperties }) {
  const habits = useHabits();
  const logs = useHabitLogs(date);
  if (!habits.length) return null;

  const valueFor = (h: Habit): boolean => {
    const auto = autoHabitValue(h.autoKey, status);
    if (auto !== null) return auto;
    return logs.find((l) => l.habitId === h.id)?.completed ?? false;
  };
  const done = habits.filter(valueFor).length;

  const toggle = async (h: Habit) => {
    if (autoHabitValue(h.autoKey, status) !== null) {
      toast(AUTO_HINTS[h.autoKey as Exclude<Habit["autoKey"], null>] ?? "This habit updates automatically.");
      return;
    }
    const existing = logs.find((l) => l.habitId === h.id);
    haptic(existing?.completed ? "light" : "success");
    await put<HabitLog>("habit_logs", { id: existing?.id, createdAt: existing?.createdAt, date, habitId: h.id, completed: !(existing?.completed ?? false) });
  };

  return (
    <section className={className} style={style}>
      <SectionTitle
        action={
          <Link href="/more/habits" className="-my-2 -mr-2 px-2 py-2.5 text-[13px] font-semibold text-accent">
            All habits
          </Link>
        }
      >
        Today&apos;s habits
      </SectionTitle>
      <Card className="p-4">
        <div className="flex items-baseline justify-between">
          <p className="text-[15px] font-bold tabular">
            {done} <span className="text-[13px] font-medium text-muted">/ {habits.length} done</span>
          </p>
          <p className="text-[12.5px] text-muted">{done === habits.length ? "Perfect day 🎯" : `${habits.length - done} to go`}</p>
        </div>
        <Bar value={pct(done, habits.length)} className="mt-2.5" height={4} />
        <div className="mt-3 grid grid-cols-2 gap-2">
          {habits.map((h) => {
            const v = valueFor(h);
            const auto = autoHabitValue(h.autoKey, status) !== null;
            return (
              <button
                key={h.id}
                onClick={() => toggle(h)}
                className={cn("flex min-w-0 items-center gap-2.5 rounded-[14px] px-3 py-2.5 text-left transition-all active:scale-[0.98]", v ? "bg-accent-soft" : "bg-elevated/70")}
                aria-pressed={v}
                aria-label={`${h.name}${v ? " — done" : ""}`}
              >
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border-2", v ? "border-accent bg-accent text-on-accent" : "border-muted-2 text-transparent")}>
                  <Check className="size-4" strokeWidth={3} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-[13px] font-semibold leading-tight", v ? "text-fg" : "text-muted")}>{h.name}</span>
                  <span className="flex items-center gap-1 text-[10.5px] text-muted-2">
                    <HabitIcon name={h.icon} className="size-3" />
                    {auto ? (
                      <>
                        <Zap className="size-2.5 text-accent" /> auto
                      </>
                    ) : (
                      "tap to tick"
                    )}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </Card>
    </section>
  );
}
