"use client";

import { cn, clamp } from "@/lib/utils";

export interface RingProps {
  value: number; // 0..100
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: React.ReactNode;
  className?: string;
  rounded?: boolean;
}

export function ProgressRing({ value, size = 180, stroke = 14, color = "var(--color-accent)", track = "#26262a", children, className, rounded = true }: RingProps) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = clamp(value, 0, 100);
  const offset = c - (v / 100) * c;
  return (
    <div className={cn("relative inline-grid place-items-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap={rounded ? "round" : "butt"}
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="ring-progress"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function Bar({ value, color = "var(--color-accent)", className, height = 6 }: { value: number; color?: string; className?: string; height?: number }) {
  return (
    <div className={cn("w-full overflow-hidden rounded-full bg-[#26262a]", className)} style={{ height }}>
      <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${clamp(value, 0, 100)}%`, background: color }} />
    </div>
  );
}

export function MacroBar({ label, value, target, color, unit = "g" }: { label: string; value: number; target: number; color: string; unit?: string }) {
  const p = target ? (value / target) * 100 : 0;
  const over = value > target && target > 0;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-[13px] font-medium text-muted">{label}</span>
        <span className={cn("text-[13px] tabular", over ? "text-warn" : "text-fg")}>
          <span className="font-semibold">{Math.round(value)}</span>
          <span className="text-muted"> / {Math.round(target)}{unit}</span>
        </span>
      </div>
      <Bar value={p} color={over ? "var(--color-warn)" : color} />
    </div>
  );
}
