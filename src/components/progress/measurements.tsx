"use client";

import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Ruler, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Card, EmptyState, SectionTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Chip } from "@/components/ui/segmented";
import { TrendChart } from "@/components/charts/lazy";
import { db } from "@/lib/db";
import { put, remove } from "@/lib/db/repo";
import { measurementSchema } from "@/lib/schemas";
import type { BodyMeasurement } from "@/lib/types";
import { prettyDate, shortDate, todayKey } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

type Key = "waistCm" | "chestCm" | "armsCm" | "thighsCm" | "hipsCm" | "bodyFatPct";
const FIELDS: Array<{ key: Key; label: string; unit: string; hint: string }> = [
  { key: "waistCm", label: "Waist", unit: "cm", hint: "At navel, relaxed, after exhaling" },
  { key: "chestCm", label: "Chest", unit: "cm", hint: "Nipple line, relaxed" },
  { key: "armsCm", label: "Arms", unit: "cm", hint: "Flexed, widest point" },
  { key: "thighsCm", label: "Thighs", unit: "cm", hint: "Widest point, standing" },
  { key: "hipsCm", label: "Hips", unit: "cm", hint: "Widest point" },
  { key: "bodyFatPct", label: "Body fat", unit: "%", hint: "Optional — calipers / scale estimate" },
];

type FormValues = {
  date: string;
  waistCm?: number | "";
  chestCm?: number | "";
  armsCm?: number | "";
  thighsCm?: number | "";
  hipsCm?: number | "";
  bodyFatPct?: number | "";
  notes?: string;
};

export function Measurements() {
  const entries = useLiveQuery(() => db.body_measurements.orderBy("date").toArray(), []) ?? [];
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BodyMeasurement | null>(null);
  const [metric, setMetric] = useState<Key>("waistCm");

  const form = useForm<FormValues>({ resolver: zodResolver(measurementSchema), defaultValues: { date: todayKey(), notes: "" } });

  useEffect(() => {
    if (!open) return;
    form.reset(
      editing
        ? { date: editing.date, waistCm: editing.waistCm ?? "", chestCm: editing.chestCm ?? "", armsCm: editing.armsCm ?? "", thighsCm: editing.thighsCm ?? "", hipsCm: editing.hipsCm ?? "", bodyFatPct: editing.bodyFatPct ?? "", notes: editing.notes ?? "" }
        : { date: todayKey(), waistCm: "", chestCm: "", armsCm: "", thighsCm: "", hipsCm: "", bodyFatPct: "", notes: "" }
    );
  }, [open, editing, form]);

  const first = entries[0];
  const latest = entries[entries.length - 1];
  const chart = useMemo(() => entries.filter((e) => e[metric] != null).map((e) => ({ label: shortDate(e.date), value: e[metric] as number })), [entries, metric]);
  const f = FIELDS.find((x) => x.key === metric)!;

  const save = async (v: FormValues) => {
    const num = (x: number | "" | undefined) => (x === "" || x === undefined ? null : Number(x));
    await put<BodyMeasurement>("body_measurements", {
      id: editing?.id,
      createdAt: editing?.createdAt,
      date: v.date,
      waistCm: num(v.waistCm),
      chestCm: num(v.chestCm),
      armsCm: num(v.armsCm),
      thighsCm: num(v.thighsCm),
      hipsCm: num(v.hipsCm),
      bodyFatPct: num(v.bodyFatPct),
      notes: v.notes || undefined,
    });
    haptic("success");
    toast.success("Measurements saved");
    setOpen(false);
  };

  return (
    <Page
      title="Measurements"
      back="/progress"
      right={
        <Button
          size="icon"
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
          aria-label="Add"
        >
          <Plus />
        </Button>
      }
    >
      <div className="grid gap-3">
        {latest ? (
          <Card className="grid grid-cols-3 gap-y-4 p-5">
            {FIELDS.map((fl) => {
              const cur = latest[fl.key];
              const start = first?.[fl.key];
              const delta = cur != null && start != null && first !== latest ? (cur as number) - (start as number) : null;
              return (
                <div key={fl.key}>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted">{fl.label}</p>
                  <p className="text-[20px] font-bold tabular">
                    {cur ?? "–"}
                    <span className="ml-0.5 text-[11px] font-medium text-muted">{cur != null ? fl.unit : ""}</span>
                  </p>
                  {delta !== null ? <p className={cn("text-[11px] tabular", delta < 0 ? "text-accent" : delta > 0 ? "text-warn" : "text-muted")}>{delta > 0 ? "+" : ""}{delta.toFixed(1)} since start</p> : null}
                </div>
              );
            })}
          </Card>
        ) : (
          <EmptyState icon={<Ruler />} title="No measurements yet" description="Tape measurements catch changes the scale misses. Measure every 1–2 weeks, same time of day." action={<Button onClick={() => setOpen(true)}>Add measurements</Button>} />
        )}

        {entries.length >= 1 ? (
          <Card className="p-4">
            <div className="no-scrollbar -mx-1 mb-2 flex gap-2 overflow-x-auto px-1">
              {FIELDS.map((fl) => (
                <Chip key={fl.key} active={metric === fl.key} onClick={() => setMetric(fl.key)} className="h-8 px-3 text-[13px]">
                  {fl.label}
                </Chip>
              ))}
            </div>
            {chart.length >= 2 ? <TrendChart data={chart} series={[{ key: "value", name: f.label, color: "var(--color-accent)", dot: true }]} height={160} formatter={(v) => `${v} ${f.unit}`} /> : <p className="py-6 text-center text-[13px] text-muted">Two or more {f.label.toLowerCase()} entries needed for a chart.</p>}
          </Card>
        ) : null}

        {entries.length ? (
          <section>
            <SectionTitle>History</SectionTitle>
            <Card className="divide-y divide-line/70 p-0">
              {[...entries].reverse().map((e) => (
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
                    <p className="truncate text-[12px] text-muted tabular">
                      {FIELDS.filter((fl) => e[fl.key] != null)
                        .map((fl) => `${fl.label} ${e[fl.key]}${fl.unit}`)
                        .join(" · ")}
                    </p>
                  </div>
                </button>
              ))}
            </Card>
          </section>
        ) : null}
      </div>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        height="full"
        title={editing ? "Edit measurements" : "Add measurements"}
        description="Leave fields blank to skip them."
        footer={
          <div className="flex gap-2">
            {editing ? (
              <Button
                variant="danger"
                size="lg"
                onClick={async () => {
                  await remove("body_measurements", editing.id);
                  setOpen(false);
                }}
              >
                <Trash2 />
              </Button>
            ) : null}
            <Button block size="lg" onClick={form.handleSubmit(save)}>
              Save
            </Button>
          </div>
        }
      >
        <div className="grid gap-4 py-2">
          <Field label="Date">
            <Input type="date" max={todayKey()} {...form.register("date")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            {FIELDS.map((fl) => (
              <Field key={fl.key} label={fl.label}>
                <Input type="number" step="0.1" suffix={fl.unit} placeholder="–" {...form.register(fl.key)} error={form.formState.errors[fl.key]?.message as string | undefined} />
                <p className="mt-1 px-1 text-[11px] text-muted-2">{fl.hint}</p>
              </Field>
            ))}
          </div>
          <Field label="Notes">
            <Textarea {...form.register("notes")} className="min-h-[64px]" placeholder="Optional" />
          </Field>
        </div>
      </Sheet>
    </Page>
  );
}
