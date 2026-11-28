"use client";

import { Minus, Plus } from "lucide-react";
import { cn, round } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 100000,
  unit,
  className,
  size = "md",
  dp = 0,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
  dp?: number;
}) {
  const set = (v: number) => {
    haptic("selection");
    onChange(round(Math.min(max, Math.max(min, v)), dp));
  };
  const btn = size === "lg" ? "size-12 rounded-[14px]" : size === "md" ? "size-10 rounded-[12px]" : "size-8 rounded-[10px]";
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <button type="button" className={cn("grid place-items-center bg-elevated active:scale-95", btn)} onClick={() => set(value - step)} aria-label="Decrease">
        <Minus className="size-4" />
      </button>
      <div className={cn("min-w-[72px] text-center font-bold tabular", size === "lg" ? "text-[26px]" : size === "md" ? "text-[18px]" : "text-[15px]")}>
        <input
          type="number"
          inputMode="decimal"
          value={value}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            if (!Number.isNaN(v)) onChange(round(Math.min(max, Math.max(min, v)), dp));
          }}
          className="w-[72px] bg-transparent text-center outline-none"
        />
        {unit ? <span className="ml-0.5 text-[13px] font-medium text-muted">{unit}</span> : null}
      </div>
      <button type="button" className={cn("grid place-items-center bg-elevated active:scale-95", btn)} onClick={() => set(value + step)} aria-label="Increase">
        <Plus className="size-4" />
      </button>
    </div>
  );
}
