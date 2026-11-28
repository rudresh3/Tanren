"use client";

import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

export interface SegmentedProps<T extends string> {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string }>;
  className?: string;
  size?: "sm" | "md";
}

/** iOS-style segmented control. */
export function Segmented<T extends string>({ value, onChange, options, className, size = "md" }: SegmentedProps<T>) {
  return (
    <div className={cn("flex rounded-[12px] bg-elevated p-1", className)} role="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => {
              if (!active) {
                haptic("selection");
                onChange(o.value);
              }
            }}
            className={cn(
              "flex-1 rounded-[9px] font-semibold transition-all",
              size === "md" ? "h-9 text-[14px]" : "h-8 text-[13px]",
              active ? "bg-[#3a3a40] text-fg shadow-sm" : "text-muted"
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Chip({ active, children, onClick, className }: { active?: boolean; children: React.ReactNode; onClick?: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        haptic("selection");
        onClick?.();
      }}
      className={cn(
        "h-9 shrink-0 rounded-full px-4 text-[14px] font-medium transition-colors active:scale-95",
        active ? "bg-accent text-black" : "bg-elevated text-fg",
        className
      )}
    >
      {children}
    </button>
  );
}
