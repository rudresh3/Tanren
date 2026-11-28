"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Scale } from "lucide-react";
import { Page } from "@/components/ui/page";
import { Card, EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { WeightSheet } from "@/components/sheets/weight-sheet";
import { useToday, useWeightEntries } from "@/lib/hooks/use-data";
import type { WeightEntry } from "@/lib/types";
import { prettyDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

export function WeightLog() {
  const today = useToday();
  const router = useRouter();
  const params = useSearchParams();
  const entries = useWeightEntries();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<WeightEntry | undefined>();

  useEffect(() => {
    if (params.get("action") === "add") {
      setOpen(true);
      router.replace("/progress/weight");
    }
  }, [params, router]);

  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <Page
      title="Weight log"
      back="/progress"
      right={
        <Button
          size="icon"
          onClick={() => {
            setEditing(undefined);
            setOpen(true);
          }}
          aria-label="Log weight"
        >
          <Plus />
        </Button>
      }
    >
      {sorted.length ? (
        <Card className="divide-y divide-line/70 p-0">
          {sorted.map((e, i) => {
            const prev = sorted[i + 1];
            const delta = prev ? e.weightKg - prev.weightKg : 0;
            return (
              <button
                key={e.id}
                onClick={() => {
                  setEditing(e);
                  setOpen(true);
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-elevated/60"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium">{prettyDate(e.date, true)}</p>
                  <p className="truncate text-[12px] text-muted">
                    {e.time ?? ""}
                    {e.notes ? ` · ${e.notes}` : ""}
                  </p>
                </div>
                {prev ? <span className={cn("text-[12px] tabular", delta < 0 ? "text-accent" : delta > 0 ? "text-warn" : "text-muted")}>{delta > 0 ? "+" : ""}{delta.toFixed(1)}</span> : null}
                <p className="w-20 text-right text-[17px] font-bold tabular">{e.weightKg.toFixed(1)} kg</p>
              </button>
            );
          })}
        </Card>
      ) : (
        <EmptyState icon={<Scale />} title="No weigh-ins yet" description="Log your weight every morning for the most reliable trend." action={<Button onClick={() => setOpen(true)}>Log weight</Button>} />
      )}
      <WeightSheet open={open} onOpenChange={setOpen} date={today} existing={editing} />
    </Page>
  );
}
