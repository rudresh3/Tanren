"use client";

import * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

export function Card({ className, children, onClick, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("card p-4", onClick && "pressable cursor-pointer", className)}
      onClick={
        onClick
          ? (e) => {
              haptic("light");
              onClick(e);
            }
          : undefined
      }
      {...props}
    >
      {children}
    </div>
  );
}

export function SectionTitle({ children, action, className }: { children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-3 flex items-end justify-between px-1", className)}>
      <h2 className="text-[17px] font-bold tracking-tight">{children}</h2>
      {action}
    </div>
  );
}

export function Stat({ label, value, unit, sub, className, tone }: { label: string; value: React.ReactNode; unit?: string; sub?: React.ReactNode; className?: string; tone?: "accent" | "muted" }) {
  return (
    <div className={cn("flex flex-col", className)}>
      <span className="text-[12px] font-medium uppercase tracking-wide text-muted">{label}</span>
      <span className={cn("mt-1 text-[26px] font-bold leading-none tracking-tight tabular", tone === "accent" && "text-accent")}>
        {value}
        {unit ? <span className="ml-1 text-[14px] font-medium text-muted">{unit}</span> : null}
      </span>
      {sub ? <span className="mt-1 text-[12px] text-muted">{sub}</span> : null}
    </div>
  );
}

/** iOS-style grouped list rows. */
export function ListGroup({ children, className, title }: { children: React.ReactNode; className?: string; title?: string }) {
  return (
    <div className={className}>
      {title ? <p className="mb-2 px-4 text-[12px] font-semibold uppercase tracking-wider text-muted">{title}</p> : null}
      <div className="card divide-y divide-line/70 overflow-hidden p-0">{children}</div>
    </div>
  );
}

export function ListRow({
  icon,
  title,
  subtitle,
  value,
  onClick,
  chevron = true,
  right,
  danger,
  className,
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  value?: React.ReactNode;
  onClick?: () => void;
  chevron?: boolean;
  right?: React.ReactNode;
  danger?: boolean;
  className?: string;
}) {
  const inner = (
    <>
      {icon ? <div className={cn("grid size-9 shrink-0 place-items-center rounded-[10px] bg-elevated text-fg [&_svg]:size-[18px]", danger && "text-danger")}>{icon}</div> : null}
      <div className="min-w-0 flex-1">
        <div className={cn("truncate text-[15px] font-medium", danger && "text-danger")}>{title}</div>
        {subtitle ? <div className="truncate text-[12.5px] text-muted">{subtitle}</div> : null}
      </div>
      {value !== undefined ? <div className="shrink-0 text-[15px] text-muted tabular">{value}</div> : null}
      {right}
      {onClick && chevron ? <ChevronRight className="size-4 shrink-0 text-muted-2" /> : null}
    </>
  );
  const classes = cn("flex w-full items-center gap-3 px-4 py-3 text-left", onClick && "active:bg-elevated/70 transition-colors", className);
  if (onClick) {
    return (
      <button
        type="button"
        onClick={() => {
          haptic("light");
          onClick();
        }}
        className={classes}
      >
        {inner}
      </button>
    );
  }
  return <div className={classes}>{inner}</div>;
}

export function EmptyState({ icon, title, description, action, className }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("card flex flex-col items-center px-6 py-10 text-center", className)}>
      {icon ? <div className="mb-3 grid size-14 place-items-center rounded-full bg-elevated text-muted [&_svg]:size-7">{icon}</div> : null}
      <h3 className="text-[16px] font-semibold">{title}</h3>
      {description ? <p className="mt-1 max-w-[260px] text-[13.5px] leading-snug text-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function SourceBadge({ source }: { source: "verified" | "estimate" | "label" | "user" }) {
  const map = {
    verified: "bg-accent-soft text-accent",
    estimate: "bg-warn/15 text-warn",
    label: "bg-info/15 text-info",
    user: "bg-elevated text-muted",
  } as const;
  const text = { verified: "Verified", estimate: "Estimate", label: "Label", user: "Custom" } as const;
  return <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide", map[source])}>{text[source]}</span>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-[12px] bg-elevated", className)} />;
}
