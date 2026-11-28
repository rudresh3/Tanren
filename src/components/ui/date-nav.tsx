"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { prettyDate, shiftDateKey, todayKey } from "@/lib/dates";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

export function DateNav({ date, onChange, className, allowFuture = false }: { date: string; onChange: (d: string) => void; className?: string; allowFuture?: boolean }) {
  const isToday = date === todayKey();
  const canForward = allowFuture || !isToday;
  return (
    <div className={cn("flex items-center justify-between rounded-[14px] bg-card px-1 py-1", className)}>
      <button
        className="grid size-10 place-items-center rounded-[12px] text-muted active:bg-elevated"
        onClick={() => {
          haptic("selection");
          onChange(shiftDateKey(date, -1));
        }}
        aria-label="Previous day"
      >
        <ChevronLeft className="size-5" />
      </button>
      <button
        className="h-10 rounded-[12px] px-3 text-[15px] font-semibold active:bg-elevated"
        onClick={() => {
          haptic("selection");
          onChange(todayKey());
        }}
      >
        {prettyDate(date)}
        {!isToday ? <span className="ml-2 text-[12px] font-medium text-accent">Today</span> : null}
      </button>
      <button
        className={cn("grid size-10 place-items-center rounded-[12px] text-muted active:bg-elevated", !canForward && "opacity-30")}
        disabled={!canForward}
        onClick={() => {
          haptic("selection");
          onChange(shiftDateKey(date, 1));
        }}
        aria-label="Next day"
      >
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}
