"use client";

import { useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { Stepper } from "@/components/ui/stepper";
import { Segmented } from "@/components/ui/segmented";
import { plateLoad, warmupSets } from "@/lib/workout/progression";
import { cn } from "@/lib/utils";

const PLATE_COLORS: Record<number, string> = { 25: "#ff5d5d", 20: "#5db2ff", 15: "#ffe34d", 10: "#7ddc6b", 5: "#ffffff", 2.5: "#8e8e95", 1.25: "#b48cff" };

export function PlateCalculator({ open, onOpenChange, initialWeight = 60, reps = 8 }: { open: boolean; onOpenChange: (o: boolean) => void; initialWeight?: number; reps?: number }) {
  const [weight, setWeight] = useState(initialWeight);
  const [bar, setBar] = useState<"20" | "15" | "10">("20");
  const load = plateLoad(weight, Number(bar));
  const warm = warmupSets(weight, reps);

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Plates & warm-up" description="Per-side loading for an Olympic bar, plus ramp-up sets.">
      <div className="grid gap-4 py-2">
        <div className="card flex flex-col items-center gap-3 p-4">
          <Stepper value={weight} onChange={setWeight} step={2.5} min={0} max={400} unit="kg" size="lg" dp={1} />
          <Segmented value={bar} onChange={setBar} options={[{ value: "20", label: "20 kg bar" }, { value: "15", label: "15 kg bar" }, { value: "10", label: "10 kg bar" }]} size="sm" />
        </div>
        <div className="card p-4">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Per side</p>
          {load.perSide.length ? (
            <div className="mt-3 flex items-end gap-1.5">
              {load.perSide.map((p, i) => (
                <div key={i} className="flex flex-col items-center gap-1">
                  <div className="w-7 rounded-[4px] border border-black/30" style={{ height: 24 + p * 2.2, background: PLATE_COLORS[p] ?? "#8e8e95" }} />
                  <span className="text-[11px] font-semibold tabular">{p}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[13px] text-muted">Empty bar.</p>
          )}
          <p className={cn("mt-3 text-[12.5px] text-muted", load.achieved !== weight && "text-warn")}>
            Total on bar: <span className="font-semibold text-fg tabular">{load.achieved} kg</span>
            {load.achieved !== weight ? ` (closest to ${weight} kg with standard plates)` : ""}
          </p>
        </div>
        {warm.length ? (
          <div className="card p-4">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Warm-up ramp</p>
            <div className="mt-2 grid gap-1.5">
              {warm.map((w) => (
                <div key={w.pct} className="flex items-center justify-between text-[14px]">
                  <span className="text-muted">{Math.round(w.pct * 100)}%</span>
                  <span className="font-semibold tabular">
                    {w.weightKg} kg × {w.reps}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-line/70 pt-1.5 text-[14px]">
                <span className="text-accent">Working</span>
                <span className="font-semibold tabular">
                  {weight} kg × {reps}
                </span>
              </div>
            </div>
            <p className="mt-2 text-[11.5px] text-muted-2">Rest 45–60 s between warm-up sets. Skip the ramp for isolation moves under 20 kg.</p>
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}
