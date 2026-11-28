"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { BarsChart as BarsChartT, TrendChart as TrendChartT } from "@/components/charts/charts";

/**
 * Recharts is ~100 kB gzipped. Loading it lazily keeps first paint fast on pages that only
 * show a chart below the fold. A fixed-height placeholder avoids layout shift.
 */
function Placeholder({ height = 180 }: { height?: number }) {
  return <div className="w-full animate-pulse rounded-[12px] bg-elevated/60" style={{ height }} />;
}

export const TrendChart = dynamic<ComponentProps<typeof TrendChartT>>(() => import("@/components/charts/charts").then((m) => m.TrendChart), {
  ssr: false,
  loading: () => <Placeholder height={200} />,
});

export const BarsChart = dynamic<ComponentProps<typeof BarsChartT>>(() => import("@/components/charts/charts").then((m) => m.BarsChart), {
  ssr: false,
  loading: () => <Placeholder height={170} />,
});

export { Legend } from "@/components/charts/charts-legend";
