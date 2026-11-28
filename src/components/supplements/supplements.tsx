"use client";

import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Check, Pill, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Card, EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Chip } from "@/components/ui/segmented";
import { Bar } from "@/components/ui/progress";
import { ConfirmDialog } from "@/components/ui/dialog";
import { db } from "@/lib/db";
import { put, remove } from "@/lib/db/repo";
import { supplementSchema, type SupplementForm } from "@/lib/schemas";
import { SUPPLEMENT_PRESETS } from "@/lib/data/habits";
import { useProfile, useSupplementLogs, useSupplements, useToday } from "@/lib/hooks/use-data";
import type { Supplement, SupplementLog } from "@/lib/types";
import { todayKey } from "@/lib/dates";
import { cn, formatCurrency, pct, round } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

export function Supplements() {
  const today = useToday();
  const profile = useProfile();
  const supplements = useSupplements();
  const logs = useSupplementLogs(today);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Supplement | null>(null);
  const [confirmDel, setConfirmDel] = useState<Supplement | null>(null);
  const monthSpend = useLiveQuery(async () => {
    const all = await db.supplements.toArray();
    return all.filter((s) => s.isActive).reduce((a, s) => a + (s.servingsPerPack ? (s.cost / s.servingsPerPack) * s.dailyQuantity * 30 : 0), 0);
  }, []) ?? 0;

  const form = useForm<SupplementForm>({ resolver: zodResolver(supplementSchema), defaultValues: { name: "", brand: "", servingSize: "per label", dailyQuantity: 1, servingsPerPack: 30, cost: 0, remainingServings: 30, purchaseDate: todayKey(), notes: "" } });

  useEffect(() => {
    if (!formOpen) return;
    form.reset(
      editing
        ? { name: editing.name, brand: editing.brand ?? "", servingSize: editing.servingSize, dailyQuantity: editing.dailyQuantity, servingsPerPack: editing.servingsPerPack ?? 0, cost: editing.cost, remainingServings: editing.remainingServings, purchaseDate: editing.purchaseDate ?? "", notes: editing.notes ?? "" }
        : { name: "", brand: "", servingSize: "per label", dailyQuantity: 1, servingsPerPack: 30, cost: 0, remainingServings: 30, purchaseDate: todayKey(), notes: "" }
    );
  }, [formOpen, editing, form]);

  const taken = (s: Supplement) => logs.find((l) => l.supplementId === s.id)?.taken ?? false;
  const takenCount = supplements.filter(taken).length;

  const toggle = async (s: Supplement) => {
    const existing = logs.find((l) => l.supplementId === s.id);
    const next = !(existing?.taken ?? false);
    haptic(next ? "success" : "light");
    await put<SupplementLog>("supplement_logs", { id: existing?.id, createdAt: existing?.createdAt, date: today, supplementId: s.id, taken: next });
    // keep stock in sync with today's intake
    const delta = next ? -s.dailyQuantity : s.dailyQuantity;
    await put<Supplement>("supplements", { ...s, remainingServings: Math.max(0, round(s.remainingServings + delta, 1)) });
  };

  const save = async (v: SupplementForm) => {
    await put<Supplement>("supplements", {
      id: editing?.id,
      createdAt: editing?.createdAt,
      name: v.name,
      brand: v.brand || undefined,
      servingSize: v.servingSize,
      dailyQuantity: v.dailyQuantity,
      servingsPerPack: v.servingsPerPack || null,
      cost: v.cost,
      remainingServings: v.remainingServings,
      purchaseDate: v.purchaseDate || null,
      notes: v.notes || undefined,
      isActive: true,
    });
    toast.success(editing ? "Supplement updated" : "Supplement added");
    setFormOpen(false);
    setEditing(null);
  };

  return (
    <Page
      title="Supplements"
      back="/more"
      right={
        <Button
          size="icon"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          aria-label="Add supplement"
        >
          <Plus />
        </Button>
      }
    >
      <div className="grid gap-3">
        <div className="flex items-start gap-2 rounded-[14px] bg-card px-4 py-3 text-[12.5px] leading-snug text-muted">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-warn" />
          Tanren does not recommend supplements or dosages. Enter the routine you already follow and use the serving size on your product label or your clinician&apos;s advice.
        </div>

        {supplements.length ? (
          <>
            <Card className="p-4">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Today</p>
                  <p className="stat-lg tabular">
                    {takenCount}
                    <span className="text-[15px] font-medium text-muted"> / {supplements.length}</span>
                  </p>
                </div>
                <p className="text-right text-[12px] text-muted">
                  ≈ {formatCurrency(monthSpend, profile?.currency)} / month
                  <br />
                  at current usage
                </p>
              </div>
              <Bar value={pct(takenCount, supplements.length)} className="mt-3" />
            </Card>
            <Card className="divide-y divide-line/70 p-0">
              {supplements.map((s) => {
                const t = taken(s);
                const daysLeft = s.dailyQuantity > 0 ? Math.floor(s.remainingServings / s.dailyQuantity) : null;
                const low = daysLeft !== null && daysLeft <= 7;
                const perServing = s.servingsPerPack ? s.cost / s.servingsPerPack : 0;
                return (
                  <div key={s.id} className="flex items-center gap-3 px-4 py-3">
                    <button onClick={() => toggle(s)} className={cn("grid size-10 shrink-0 place-items-center rounded-full border-2 active:scale-90", t ? "border-accent bg-accent text-black" : "border-muted-2 text-transparent")} aria-label={t ? "Taken" : "Not taken"}>
                      <Check className="size-5" strokeWidth={3} />
                    </button>
                    <button
                      className="min-w-0 flex-1 text-left"
                      onClick={() => {
                        setEditing(s);
                        setFormOpen(true);
                      }}
                    >
                      <p className="truncate text-[15px] font-medium">
                        {s.name}
                        {s.brand ? <span className="text-muted"> · {s.brand}</span> : null}
                      </p>
                      <p className="truncate text-[12px] text-muted">
                        {s.dailyQuantity} × {s.servingSize}/day · {perServing ? `${formatCurrency(perServing * s.dailyQuantity, profile?.currency)}/day` : ""}
                      </p>
                      <p className={cn("text-[11.5px] tabular", low ? "text-warn" : "text-muted-2")}>
                        {s.remainingServings} servings left{daysLeft !== null ? ` · ≈ ${daysLeft} days` : ""}
                        {low ? " · reorder soon" : ""}
                      </p>
                    </button>
                  </div>
                );
              })}
            </Card>
          </>
        ) : (
          <EmptyState icon={<Pill />} title="No supplements added" description="Track what you already take, stock levels and cost per day." action={<Button onClick={() => setFormOpen(true)}>Add supplement</Button>} />
        )}
      </div>

      <Sheet
        open={formOpen}
        onOpenChange={(o) => {
          setFormOpen(o);
          if (!o) setEditing(null);
        }}
        height="full"
        title={editing ? "Edit supplement" : "Add supplement"}
        footer={
          <div className="flex gap-2">
            {editing ? (
              <Button variant="danger" size="lg" onClick={() => setConfirmDel(editing)}>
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
          {!editing ? (
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
              {SUPPLEMENT_PRESETS.map((p) => (
                <Chip key={p.name} onClick={() => form.setValue("name", p.name)}>
                  {p.name}
                </Chip>
              ))}
            </div>
          ) : null}
          <Field label="Product name">
            <Input {...form.register("name")} error={form.formState.errors.name?.message} placeholder="e.g. Whey protein" />
          </Field>
          <Field label="Brand">
            <Input {...form.register("brand")} placeholder="Optional" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Serving size" hint="from label">
              <Input {...form.register("servingSize")} error={form.formState.errors.servingSize?.message} placeholder="1 scoop (30 g)" />
            </Field>
            <Field label="Servings / day">
              <Input type="number" step="0.5" {...form.register("dailyQuantity")} error={form.formState.errors.dailyQuantity?.message} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Pack cost">
              <Input type="number" prefix="₹" {...form.register("cost")} error={form.formState.errors.cost?.message} />
            </Field>
            <Field label="Servings / pack">
              <Input type="number" {...form.register("servingsPerPack")} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Remaining servings">
              <Input type="number" {...form.register("remainingServings")} error={form.formState.errors.remainingServings?.message} />
            </Field>
            <Field label="Purchased on">
              <Input type="date" {...form.register("purchaseDate")} />
            </Field>
          </div>
          <Field label="Notes">
            <Textarea {...form.register("notes")} className="min-h-[64px]" placeholder="Timing, with food, etc." />
          </Field>
        </div>
      </Sheet>
      <ConfirmDialog
        open={!!confirmDel}
        onOpenChange={(o) => !o && setConfirmDel(null)}
        title="Remove supplement?"
        destructive
        confirmLabel="Remove"
        onConfirm={async () => {
          if (!confirmDel) return;
          const sl = await db.supplement_logs.where("supplementId").equals(confirmDel.id).toArray();
          for (const l of sl) await remove("supplement_logs", l.id);
          await remove("supplements", confirmDel.id);
          setFormOpen(false);
          setEditing(null);
        }}
      />
    </Page>
  );
}
