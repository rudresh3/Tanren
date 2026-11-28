"use client";

/** Tiny, dependency-free legend so pages don't pull Recharts in just to render it. */
export interface LegendSeries {
  key: string;
  name: string;
  color: string;
  dashed?: boolean;
}

export function Legend({ series }: { series: LegendSeries[] }) {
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
