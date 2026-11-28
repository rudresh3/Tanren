"use client";

import { useMemo, useState } from "react";
import { Copy, Heart, Pencil, Plus, ScanBarcode, Search, Trash2, X } from "lucide-react";
import { BarcodeSheet } from "@/components/nutrition/barcode-sheet";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Chip } from "@/components/ui/segmented";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { ConfirmDialog } from "@/components/ui/dialog";
import { SourceBadge, EmptyState } from "@/components/ui/card";
import { FoodFormSheet } from "@/components/nutrition/food-form-sheet";
import { useFoods, useProfile } from "@/lib/hooks/use-data";
import { remove } from "@/lib/db/repo";
import { toggleFavouriteFood } from "@/lib/nutrition/actions";
import { FOOD_CATEGORY_LABELS, SOURCE_LABELS } from "@/lib/data/foods";
import type { Food, FoodCategory } from "@/lib/types";
import { costPerGramProtein, macrosFromFood } from "@/lib/calc/nutrition";
import { cn, formatCurrency } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

export function FoodDatabase() {
  const foods = useFoods();
  const profile = useProfile();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<FoodCategory | "all" | "custom">("all");
  const [kind, setKind] = useState<"all" | "dish" | "raw">("all");
  const [sort, setSort] = useState<"name" | "protein_value" | "protein_density">("name");
  const [detail, setDetail] = useState<Food | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formFood, setFormFood] = useState<Food | null>(null);
  const [dup, setDup] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return foods
      .filter((f) => (cat === "all" ? true : cat === "custom" ? f.isCustom : f.category === cat))
      .filter((f) => (kind === "all" ? true : kind === "raw" ? f.isRaw : !f.isRaw))
      .filter((f) => !t || f.name.toLowerCase().includes(t) || f.nameLocal?.toLowerCase().includes(t))
      .sort((a, b) => {
        if (sort === "name") return a.name.localeCompare(b.name);
        const ma = macrosFromFood(a, a.servingGrams);
        const mb = macrosFromFood(b, b.servingGrams);
        if (sort === "protein_density") return mb.protein / Math.max(1, mb.kcal) - ma.protein / Math.max(1, ma.kcal);
        const ca = ma.protein >= 3 ? costPerGramProtein(a.costPerServing, ma.protein) : Infinity;
        const cb = mb.protein >= 3 ? costPerGramProtein(b.costPerServing, mb.protein) : Infinity;
        return ca - cb;
      });
  }, [foods, q, cat, kind, sort]);

  const cats = useMemo(() => {
    const present = new Set(foods.map((f) => f.category));
    return (Object.keys(FOOD_CATEGORY_LABELS) as FoodCategory[]).filter((c) => present.has(c));
  }, [foods]);

  const openNew = () => {
    setFormFood(null);
    setDup(false);
    setFormOpen(true);
  };

  return (
    <Page
      title="Food database"
      subtitle={`${foods.length} foods`}
      back="/nutrition"
      right={
        <>
          <Button size="icon" variant="secondary" onClick={() => setScanOpen(true)} aria-label="Scan barcode">
            <ScanBarcode />
          </Button>
          <Button size="icon" onClick={openNew} aria-label="Add food">
            <Plus />
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <div className="flex h-12 items-center gap-2 rounded-[14px] bg-card px-4 focus-within:ring-2 focus-within:ring-accent/50">
          <Search className="size-[18px] text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search foods" className="h-full flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-2" />
          {q ? (
            <button onClick={() => setQ("")} className="text-muted">
              <X className="size-4" />
            </button>
          ) : null}
        </div>
        <div className="flex gap-2">
          {(
            [
              ["all", "All"],
              ["dish", "Dishes"],
              ["raw", "Ingredients"],
            ] as Array<[typeof kind, string]>
          ).map(([k, l]) => (
            <button key={k} onClick={() => setKind(k)} className={cn("rounded-full px-3 py-1.5 text-[13px] font-medium", kind === k ? "bg-accent-soft text-accent" : "bg-card text-muted")}>
              {l}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {(
            [
              ["name", "A–Z"],
              ["protein_value", "₹ per g protein"],
              ["protein_density", "Protein density"],
            ] as Array<[typeof sort, string]>
          ).map(([k, l]) => (
            <button key={k} onClick={() => setSort(k)} className={cn("rounded-full px-3 py-1.5 text-[12.5px] font-medium", sort === k ? "bg-accent text-black" : "bg-card text-muted")}>
              {l}
            </button>
          ))}
        </div>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          <Chip active={cat === "all"} onClick={() => setCat("all")}>
            All
          </Chip>
          <Chip active={cat === "custom"} onClick={() => setCat("custom")}>
            Custom
          </Chip>
          {cats.map((c) => (
            <Chip key={c} active={cat === c} onClick={() => setCat(c)}>
              {FOOD_CATEGORY_LABELS[c]}
            </Chip>
          ))}
        </div>

        {list.length ? (
          <div className="card divide-y divide-line/70 p-0">
            {list.map((f) => {
              const m = macrosFromFood(f, f.servingGrams);
              return (
                <button
                  key={f.id}
                  onClick={() => {
                    haptic("light");
                    setDetail(f);
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-elevated/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[15px] font-medium">{f.name}</p>
                      <SourceBadge source={f.source} />
                    </div>
                    <p className="text-[12px] text-muted tabular">
                      {f.servingLabel} · {m.kcal} kcal · <span className="text-protein">{m.protein}g P</span> · {m.carbs}g C · {m.fat}g F
                    </p>
                  </div>
                  {sort === "protein_value" && m.protein >= 3 ? <span className="shrink-0 text-[12px] font-semibold text-accent tabular">{formatCurrency(costPerGramProtein(f.costPerServing, m.protein), profile?.currency)}/g</span> : null}
                  {sort === "protein_density" && m.kcal > 0 ? <span className="shrink-0 text-[12px] font-semibold text-accent tabular">{Math.round((m.protein * 4 * 100) / m.kcal)}% P</span> : null}
                  {f.isFavourite ? <Heart className="size-4 fill-danger text-danger" /> : null}
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyState title="No foods found" description="Try a different search or add a custom food." action={<Button onClick={openNew}>Add custom food</Button>} />
        )}

        <p className="px-1 text-[12px] leading-snug text-muted-2">
          <span className="font-semibold text-muted">Verified</span> values come from IFCT 2017 (NIN/ICMR) or USDA FoodData Central. <span className="font-semibold text-muted">Estimates</span> are computed from a typical home recipe and depend on oil and portion size. <span className="font-semibold text-muted">Label</span> values vary by brand. Tap any food to edit it.
        </p>
      </div>

      {/* Detail sheet */}
      <Sheet open={!!detail} onOpenChange={(o) => !o && setDetail(null)} title={detail?.name} description={detail ? `${FOOD_CATEGORY_LABELS[detail.category]} · ${detail.isRaw ? "Ingredient (raw)" : "Prepared dish"}` : ""}>
        {detail ? <FoodDetail food={detail} currency={profile?.currency} /> : null}
        {detail ? (
          <div className="mt-4 grid grid-cols-4 gap-2">
            <Button variant="secondary" onClick={() => toggleFavouriteFood(detail).then(() => setDetail({ ...detail, isFavourite: !detail.isFavourite }))}>
              <Heart className={cn(detail.isFavourite && "fill-danger text-danger")} />
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setFormFood(detail);
                setDup(false);
                setFormOpen(true);
                setDetail(null);
              }}
            >
              <Pencil />
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setFormFood(detail);
                setDup(true);
                setFormOpen(true);
                setDetail(null);
              }}
            >
              <Copy />
            </Button>
            <Button variant="danger" onClick={() => setConfirmDel(true)}>
              <Trash2 />
            </Button>
          </div>
        ) : null}
      </Sheet>

      <FoodFormSheet open={formOpen} onOpenChange={setFormOpen} food={formFood} duplicate={dup} />
      <BarcodeSheet open={scanOpen} onOpenChange={setScanOpen} onFood={(f) => setDetail(f)} />
      <ConfirmDialog
        open={confirmDel}
        onOpenChange={setConfirmDel}
        title="Delete this food?"
        description="Past diary entries keep their logged values. The food will no longer appear in search."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!detail) return;
          await remove("foods", detail.id);
          setDetail(null);
          toast.success("Food deleted");
        }}
      />
    </Page>
  );
}

export function FoodDetail({ food, currency }: { food: Food; currency?: string }) {
  const m = macrosFromFood(food, food.servingGrams);
  const cpp = costPerGramProtein(food.costPerServing, m.protein);
  return (
    <div className="grid gap-3 py-1">
      <div className="grid grid-cols-5 gap-1 rounded-[14px] bg-elevated p-3 text-center">
        {[
          ["kcal", m.kcal, "text-fg"],
          ["Protein", `${m.protein}g`, "text-protein"],
          ["Carbs", `${m.carbs}g`, "text-carbs"],
          ["Fat", `${m.fat}g`, "text-fat"],
          ["Fibre", `${m.fibre}g`, "text-fibre"],
        ].map(([l, v, c]) => (
          <div key={l as string}>
            <p className={cn("text-[16px] font-bold tabular", c as string)}>{v}</p>
            <p className="text-[10px] uppercase tracking-wide text-muted">{l}</p>
          </div>
        ))}
      </div>
      <p className="text-center text-[12px] text-muted">
        per {food.servingLabel} ({food.servingGrams} g) · per 100 g: {food.per100.kcal} kcal, {food.per100.protein}g P
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-[14px] bg-card p-3">
          <p className="text-[11px] uppercase tracking-wide text-muted">Cost / serving</p>
          <p className="text-[18px] font-bold tabular">{formatCurrency(food.costPerServing, currency)}</p>
        </div>
        <div className="rounded-[14px] bg-card p-3">
          <p className="text-[11px] uppercase tracking-wide text-muted">Cost / g protein</p>
          <p className="text-[18px] font-bold tabular">{cpp ? formatCurrency(cpp, currency) : "–"}</p>
        </div>
      </div>
      <div className="rounded-[14px] bg-card p-3">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Data source</p>
          <SourceBadge source={food.source} />
        </div>
        <p className="mt-1 text-[13px]">{food.sourceRef ?? SOURCE_LABELS[food.source].hint}</p>
        <p className="mt-0.5 text-[12px] text-muted">{SOURCE_LABELS[food.source].hint}</p>
      </div>
      {food.ingredients?.length ? (
        <div className="rounded-[14px] bg-card p-3">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Ingredients</p>
          <p className="mt-1 text-[13.5px] leading-snug">{food.ingredients.join(", ")}</p>
        </div>
      ) : null}
      {food.preparation ? (
        <div className="rounded-[14px] bg-card p-3">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Preparation</p>
          <p className="mt-1 text-[13.5px] leading-snug">{food.preparation}</p>
        </div>
      ) : null}
    </div>
  );
}
