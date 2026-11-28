"use client";

import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/utils";

const AXIS = { fontSize: 10.5, fill: "#8e8e95" } as const;
const GRID = "#232326";

type TooltipPayload = Array<{ name?: string; value?: number | string; color?: string; dataKey?: string | number }>;

export function ChartTooltip({ active, payload, label, formatter, labelFormatter }: { active?: boolean; payload?: TooltipPayload; label?: string | number; formatter?: (v: number, key: string) => string; labelFormatter?: (l: string | number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[12px] border border-line bg-elevated px-3 py-2 shadow-xl">
      <p className="mb-1 text-[11px] font-medium text-muted">{labelFormatter ? labelFormatter(label ?? "") : label}</p>
      {payload
        .filter((p) => p.value !== undefined && p.value !== null)
        .map((p, i) => (
          <div key={i} className="flex items-center gap-2 text-[12.5px] tabular">
            <span className="size-2 rounded-full" style={{ background: p.color }} />
            <span className="text-muted">{p.name}</span>
            <span className="ml-auto font-semibold text-fg">{formatter ? formatter(Number(p.value), String(p.dataKey)) : p.value}</span>
          </div>
        ))}
    </div>
  );
}

export interface Series {
  key: string;
  name: string;
  color: string;
  type?: "line" | "area" | "bar";
  dashed?: boolean;
  dot?: boolean;
}

/**
 * Time-series chart. One y-axis only; multiple series share the same unit.
 * Default styling: 2px lines, recessive grid, no axis lines, hover crosshair + tooltip.
 */
export function TrendChart({
  data,
  series,
  height = 200,
  xKey = "label",
  yDomain,
  reference,
  formatter,
  className,
  unit,
}: {
  data: object[];
  series: Series[];
  height?: number;
  xKey?: string;
  yDomain?: [number | string, number | string];
  reference?: { value: number; label: string; color?: string };
  formatter?: (v: number, key: string) => string;
  className?: string;
  unit?: string;
}) {
  return (
    <div className={cn("w-full", className)} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="0" />
          <XAxis dataKey={xKey} tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} domain={yDomain ?? ["auto", "auto"]} width={54} tickFormatter={(v) => (unit ? `${v}${unit}` : String(v))} />
          <Tooltip content={<ChartTooltip formatter={formatter} />} cursor={{ stroke: "#3a3a40", strokeWidth: 1 }} />
          {reference ? <ReferenceLine y={reference.value} stroke={reference.color ?? "#5f5f66"} strokeDasharray="4 4" label={{ value: reference.label, position: "insideTopRight", fill: "#8e8e95", fontSize: 10 }} /> : null}
          {series.map((s) =>
            s.type === "area" ? (
              <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} fill={s.color} fillOpacity={0.12} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "#171719" }} connectNulls />
            ) : s.type === "bar" ? (
              <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={18} />
            ) : (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.name}
                stroke={s.color}
                strokeWidth={s.dashed ? 1.5 : 2}
                strokeDasharray={s.dashed ? "3 3" : undefined}
                dot={s.dot ? { r: 2.5, fill: s.color, strokeWidth: 0 } : false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "#171719" }}
                connectNulls
              />
            )
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BarsChart({
  data,
  series,
  height = 180,
  xKey = "label",
  reference,
  formatter,
  stacked,
  className,
}: {
  data: object[];
  series: Series[];
  height?: number;
  xKey?: string;
  reference?: { value: number; label: string; color?: string };
  formatter?: (v: number, key: string) => string;
  stacked?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("w-full", className)} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barCategoryGap={stacked ? "30%" : "25%"} barGap={2}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey={xKey} tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={20} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} width={54} />
          <Tooltip content={<ChartTooltip formatter={formatter} />} cursor={{ fill: "#232326", opacity: 0.5 }} />
          {reference ? <ReferenceLine y={reference.value} stroke={reference.color ?? "#5f5f66"} strokeDasharray="4 4" label={{ value: reference.label, position: "insideTopRight", fill: "#8e8e95", fontSize: 10 }} /> : null}
          {series.map((s, i) => (
            <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} stackId={stacked ? "a" : undefined} radius={stacked ? (i === series.length - 1 ? [4, 4, 0, 0] : 0) : [4, 4, 0, 0]} maxBarSize={22} stroke={stacked ? "#171719" : undefined} strokeWidth={stacked ? 2 : 0} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1">
      {series.map((s) => (
        <div key={s.key} className="flex items-center gap-1.5 text-[11.5px] text-muted">
          <span className="h-[2px] w-4 rounded-full" style={{ background: s.color, borderTop: s.dashed ? "2px dashed" : undefined }} />
          {s.name}
        </div>
      ))}
    </div>
  );
}
