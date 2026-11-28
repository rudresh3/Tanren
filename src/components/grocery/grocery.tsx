"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Check, Minus, Package, Plus, ShoppingCart, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Card, EmptyState, SectionTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Field, Input, Select } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Bar } from "@/components/ui/progress";
import { ConfirmDialog } from "@/components/ui/dialog";
import { BarsChart } from "@/components/charts/lazy";
import { db } from "@/lib/db";
import { groceryPurchaseSchema, type GroceryPurchaseForm } from "@/lib/schemas";
import { addPurchase, adjustRemaining, deleteItem, groceryKey, setShoppingList } from "@/lib/grocery/actions";
import { put } from "@/lib/db/repo";
import { useProfile, useToday } from "@/lib/hooks/use-data";
import type { GroceryItem, GroceryPurchase } from "@/lib/types";
import { lastNDays, monthKey, monthLabel, prettyDate, todayKey, weekStartKey, shiftDateKey } from "@/lib/dates";
import { cn, formatCurrency, formatNumber, pct, round } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

type Tab = "inventory" | "list" | "expenses";

const COMMON = ["Soya chunks", "Paneer", "Oats", "Whey protein", "Milk", "Curd", "Toor dal", "Moong dal", "Rajma", "Kabuli chana", "Brown rice", "Ragi flour", "Atta", "Tofu", "Peanuts", "Almonds", "Onion", "Tomato", "Vegetables"];

export function Grocery() {
  const params = useSearchParams();
  const router = useRouter();
  const profile = useProfile();
  const today = useToday();
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) || "inventory");
  const items = useLiveQuery(() => db.grocery_items.orderBy("name").toArray(), []) ?? [];
  const purchases = useLiveQuery(() => db.grocery_purchases.orderBy("date").reverse().toArray(), []) ?? [];
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [prefill, setPrefill] = useState<Partial<GroceryPurchaseForm> | null>(null);
  const [detail, setDetail] = useState<GroceryItem | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [newListName, setNewListName] = useState("");

  useEffect(() => {
    const t = params.get("tab") as Tab | null;
    if (t) setTab(t);
  }, [params]);

  const low = items.filter((i) => i.remaining <= i.lowStockThreshold && i.quantity > 0);
  const expiring = items.filter((i) => i.expiryDate && i.expiryDate <= shiftDateKey(today, 3) && i.remaining > 0);
  const list = items.filter((i) => i.onShoppingList);

  return (
    <Page
      title="Grocery"
      back="/more"
      right={
        <Button
          size="icon"
          onClick={() => {
            setPrefill(null);
            setPurchaseOpen(true);
          }}
          aria-label="Add purchase"
        >
          <Plus />
        </Button>
      }
    >
      <div className="grid gap-3">
        <Segmented value={tab} onChange={(v) => { setTab(v); router.replace(`/more/grocery?tab=${v}`); }} options={[{ value: "inventory", label: "Inventory" }, { value: "list", label: `List${list.length ? ` · ${list.length}` : ""}` }, { value: "expenses", label: "Expenses" }]} />

        {tab === "inventory" ? (
          <>
            {low.length || expiring.length ? (
              <Card className="grid gap-2 p-4">
                {low.length ? (
                  <div className="flex items-start gap-2 text-[13px]">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
                    <p>
                      <span className="font-semibold">Low stock:</span> {low.map((i) => i.name).join(", ")}
                      <button
                        className="ml-2 font-semibold text-accent"
                        onClick={async () => {
                          for (const i of low) await setShoppingList(i, true);
                          toast.success("Added to shopping list");
                        }}
                      >
                        Add all to list
                      </button>
                    </p>
                  </div>
                ) : null}
                {expiring.length ? (
                  <div className="flex items-start gap-2 text-[13px]">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" />
                    <p>
                      <span className="font-semibold">Expiring soon:</span> {expiring.map((i) => `${i.name} (${prettyDate(i.expiryDate!)})`).join(", ")}
                    </p>
                  </div>
                ) : null}
              </Card>
            ) : null}
            {items.filter((i) => i.quantity > 0 || i.remaining > 0).length ? (
              <Card className="divide-y divide-line/70 p-0">
                {items
                  .filter((i) => i.quantity > 0 || i.remaining > 0)
                  .map((i) => (
                    <button key={i.id} onClick={() => setDetail(i)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-elevated/60">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between">
                          <p className="truncate text-[15px] font-medium">{i.name}</p>
                          <p className="text-[12px] text-muted tabular">
                            {formatNumber(i.remaining)} / {formatNumber(i.quantity)} {i.unit}
                          </p>
                        </div>
                        <Bar value={pct(i.remaining, Math.max(i.quantity, i.remaining))} color={i.remaining <= i.lowStockThreshold ? "var(--color-warn)" : "var(--color-accent)"} height={4} className="mt-2" />
                        <p className="mt-1 text-[11.5px] text-muted tabular">
                          {i.costPerUnit ? `${formatCurrency(i.costPerUnit * (i.unit === "pcs" ? 1 : 1000), profile?.currency)} / ${i.unit === "pcs" ? "pc" : i.unit === "ml" ? "L" : "kg"}` : "no price yet"}
                          {i.expiryDate ? ` · expires ${prettyDate(i.expiryDate)}` : ""}
                        </p>
                      </div>
                    </button>
                  ))}
              </Card>
            ) : (
              <EmptyState icon={<Package />} title="Inventory is empty" description="Record a purchase to start tracking stock, prices and real recipe costs." action={<Button onClick={() => setPurchaseOpen(true)}>Add purchase</Button>} />
            )}
          </>
        ) : null}

        {tab === "list" ? (
          <>
            <div className="flex h-12 items-center gap-2 rounded-[14px] bg-card px-4 focus-within:ring-2 focus-within:ring-accent/50">
              <input
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                onKeyDown={async (e) => {
                  if (e.key === "Enter" && newListName.trim()) {
                    const key = groceryKey(newListName);
                    const existing = items.find((i) => i.key === key);
                    await put<GroceryItem>("grocery_items", { id: existing?.id, createdAt: existing?.createdAt, name: existing?.name ?? newListName.trim(), key, unit: existing?.unit ?? "g", quantity: existing?.quantity ?? 0, remaining: existing?.remaining ?? 0, costPerUnit: existing?.costPerUnit ?? 0, lowStockThreshold: existing?.lowStockThreshold ?? 100, expiryDate: existing?.expiryDate ?? null, linkedFoodIds: existing?.linkedFoodIds ?? [], onShoppingList: true, shoppingQty: existing?.shoppingQty ?? null });
                    setNewListName("");
                    haptic("success");
                  }
                }}
                placeholder="Add item to list…"
                className="h-full flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-2"
              />
              <Plus className="size-5 text-accent" />
            </div>
            {list.length ? (
              <Card className="divide-y divide-line/70 p-0">
                {list.map((i) => (
                  <div key={i.id} className="flex items-center gap-3 px-4 py-3">
                    <button
                      onClick={() => {
                        setPrefill({ name: i.name, quantity: i.shoppingQty ?? i.quantity ?? 500, unit: i.unit, date: todayKey() });
                        setPurchaseOpen(true);
                      }}
                      className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-muted-2 text-transparent active:scale-90"
                      aria-label="Bought"
                    >
                      <Check className="size-4" strokeWidth={3} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{i.name}</p>
                      <p className="text-[12px] text-muted tabular">
                        {i.shoppingQty ? `${formatNumber(i.shoppingQty)} ${i.unit}` : "any quantity"}
                        {i.costPerUnit && i.shoppingQty ? ` · ≈ ${formatCurrency(i.costPerUnit * i.shoppingQty, profile?.currency)}` : ""}
                      </p>
                    </div>
                    <button onClick={() => setShoppingList(i, false)} className="grid size-8 place-items-center rounded-full text-muted-2 active:bg-elevated" aria-label="Remove">
                      <Minus className="size-4" />
                    </button>
                  </div>
                ))}
              </Card>
            ) : (
              <EmptyState icon={<ShoppingCart />} title="Shopping list is empty" description="Generate one from Meal prep, add low-stock items, or type an item above." />
            )}
            {list.length ? (
              <p className="px-1 text-[12px] text-muted">
                Estimated total: <span className="font-semibold text-fg tabular">{formatCurrency(list.reduce((a, i) => a + (i.costPerUnit && i.shoppingQty ? i.costPerUnit * i.shoppingQty : 0), 0), profile?.currency)}</span> (items with known prices). Tap the circle when you buy an item to record the price.
              </p>
            ) : null}
          </>
        ) : null}

        {tab === "expenses" ? <Expenses purchases={purchases} /> : null}
      </div>

      <PurchaseSheet open={purchaseOpen} onOpenChange={setPurchaseOpen} prefill={prefill} />

      <Sheet open={!!detail} onOpenChange={(o) => !o && setDetail(null)} title={detail?.name} description={detail ? `${formatNumber(detail.remaining)} ${detail.unit} remaining` : ""}>
        {detail ? <ItemDetail item={detail} purchases={purchases.filter((p) => p.itemId === detail.id)} onBuy={() => { setPrefill({ name: detail.name, quantity: detail.quantity || 500, unit: detail.unit, date: todayKey() }); setDetail(null); setPurchaseOpen(true); }} onDelete={() => setConfirmDel(true)} /> : null}
      </Sheet>
      <ConfirmDialog
        open={confirmDel}
        onOpenChange={setConfirmDel}
        title="Delete item and its purchases?"
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          if (detail) await deleteItem(detail);
          setDetail(null);
        }}
      />
    </Page>
  );
}

function ItemDetail({ item: initial, purchases, onBuy, onDelete }: { item: GroceryItem; purchases: GroceryPurchase[]; onBuy: () => void; onDelete: () => void }) {
  const item = useLiveQuery(() => db.grocery_items.get(initial.id), [initial.id]) ?? initial;
  const profile = useProfile();
  const step = item.unit === "pcs" ? 1 : 50;
  return (
    <div className="grid gap-3 py-1">
      <div className="card flex items-center justify-between p-4">
        <button onClick={() => adjustRemaining(item, -step)} className="grid size-11 place-items-center rounded-[12px] bg-elevated active:scale-95" aria-label="Use some">
          <Minus className="size-5" />
        </button>
        <div className="text-center">
          <p className="text-[28px] font-bold tabular">
            {formatNumber(item.remaining)} <span className="text-[14px] font-medium text-muted">{item.unit}</span>
          </p>
          <p className="text-[11px] text-muted">remaining · low at {item.lowStockThreshold} {item.unit}</p>
        </div>
        <button onClick={() => adjustRemaining(item, step)} className="grid size-11 place-items-center rounded-[12px] bg-elevated active:scale-95" aria-label="Add some">
          <Plus className="size-5" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => setShoppingList(item, !item.onShoppingList)}>
          <ShoppingCart /> {item.onShoppingList ? "On list ✓" : "Add to list"}
        </Button>
        <Button onClick={onBuy}>
          <Plus /> Record purchase
        </Button>
      </div>
      <div>
        <p className="mb-2 px-1 text-[12px] font-semibold uppercase tracking-wide text-muted">Purchases</p>
        {purchases.length ? (
          <div className="card divide-y divide-line/70 p-0">
            {purchases.map((p) => (
              <div key={p.id} className="flex items-center justify-between px-4 py-2.5 text-[13.5px]">
                <div>
                  <p>{prettyDate(p.date, true)}</p>
                  <p className="text-[12px] text-muted">{p.store || "—"}</p>
                </div>
                <div className="text-right tabular">
                  <p className="font-semibold">{formatCurrency(p.price, profile?.currency)}</p>
                  <p className="text-[12px] text-muted">
                    {formatNumber(p.quantity)} {p.unit} · {formatCurrency((p.price / p.quantity) * (p.unit === "pcs" ? 1 : 1000), profile?.currency)}/{p.unit === "pcs" ? "pc" : p.unit === "ml" ? "L" : "kg"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="card px-4 py-4 text-center text-[13px] text-muted">No purchases recorded.</p>
        )}
      </div>
      <Button variant="danger" onClick={onDelete}>
        <Trash2 /> Delete item
      </Button>
    </div>
  );
}

export function PurchaseSheet({ open, onOpenChange, prefill }: { open: boolean; onOpenChange: (o: boolean) => void; prefill?: Partial<GroceryPurchaseForm> | null }) {
  const form = useForm<GroceryPurchaseForm>({ resolver: zodResolver(groceryPurchaseSchema), defaultValues: { name: "", quantity: 1000, unit: "g", price: 0, store: "", date: todayKey(), expiryDate: "" } });
  useEffect(() => {
    if (open) form.reset({ name: "", quantity: 1000, unit: "g", price: 0, store: "", date: todayKey(), expiryDate: "", ...prefill });
  }, [open, prefill, form]);
  const { register, formState: { errors }, watch } = form;
  const [q, p, u] = [Number(watch("quantity")), Number(watch("price")), watch("unit")];
  const perUnit = q > 0 && p > 0 ? (p / q) * (u === "pcs" ? 1 : 1000) : 0;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Record purchase"
      description="Adds stock to inventory and updates the live price used in recipe costs."
      footer={
        <Button
          block
          size="lg"
          onClick={form.handleSubmit(async (v) => {
            await addPurchase(v);
            haptic("success");
            toast.success(`${v.name} added to inventory`);
            onOpenChange(false);
          })}
        >
          Save purchase
        </Button>
      }
    >
      <div className="grid gap-4 py-2">
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {COMMON.map((c) => (
            <button key={c} type="button" onClick={() => form.setValue("name", c)} className="h-8 shrink-0 rounded-full bg-elevated px-3 text-[12.5px] font-medium active:scale-95">
              {c}
            </button>
          ))}
        </div>
        <Field label="Ingredient">
          <Input {...register("name")} error={errors.name?.message} placeholder="e.g. Soya chunks" />
        </Field>
        <div className="grid grid-cols-[1fr_100px] gap-3">
          <Field label="Quantity">
            <Input type="number" {...register("quantity")} error={errors.quantity?.message} />
          </Field>
          <Field label="Unit">
            <Select {...register("unit")}>
              <option value="g">g</option>
              <option value="ml">ml</option>
              <option value="pcs">pcs</option>
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price paid">
            <Input type="number" step="0.5" prefix="₹" {...register("price")} error={errors.price?.message} />
          </Field>
          <Field label="Store">
            <Input {...register("store")} placeholder="Optional" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Purchase date">
            <Input type="date" max={todayKey()} {...register("date")} />
          </Field>
          <Field label="Expiry">
            <Input type="date" {...register("expiryDate")} />
          </Field>
        </div>
        {perUnit ? (
          <p className="rounded-[12px] bg-elevated px-3 py-2 text-[12.5px] text-muted">
            = <span className="font-semibold text-fg">{formatCurrency(perUnit)}</span> per {u === "pcs" ? "piece" : u === "ml" ? "litre" : "kg"}
          </p>
        ) : null}
      </div>
    </Sheet>
  );
}

function Expenses({ purchases }: { purchases: GroceryPurchase[] }) {
  const profile = useProfile();
  const today = useToday();
  const weekStart = weekStartKey();
  const thisMonth = monthKey(today);
  const supplementCost = useLiveQuery(async () => {
    const all = await db.supplements.toArray();
    return all.filter((s) => s.isActive).reduce((a, s) => a + (s.servingsPerPack ? (s.cost / s.servingsPerPack) * s.dailyQuantity * 30 : 0), 0);
  }, []) ?? 0;
  const last30 = lastNDays(30);
  const entries = useLiveQuery(() => db.meal_entries.where("date").between(last30[0], last30[29], true, true).toArray(), [last30[0]]) ?? [];

  const weekSpend = purchases.filter((p) => p.date >= weekStart).reduce((a, p) => a + p.price, 0);
  const monthSpend = purchases.filter((p) => monthKey(p.date) === thisMonth).reduce((a, p) => a + p.price, 0);
  const budget = profile?.weeklyBudget ?? 0;

  const monthly = useMemo(() => {
    const months: string[] = [];
    const d = new Date();
    for (let i = 5; i >= 0; i--) {
      const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
      months.push(`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`);
    }
    return months.map((m) => ({ label: monthLabel(m).slice(0, 3), spend: round(purchases.filter((p) => monthKey(p.date) === m).reduce((a, p) => a + p.price, 0)) }));
  }, [purchases]);

  // Meal-cost analytics (informational — purchases are the real expense; meals are not double counted)
  const daysLogged = new Set(entries.map((e) => e.date)).size;
  const mealCost = entries.reduce((a, e) => a + e.cost, 0);
  const protein = entries.reduce((a, e) => a + e.protein, 0);
  const mealsCount = new Set(entries.map((e) => `${e.date}-${e.mealType}`)).size;

  return (
    <div className="grid gap-3">
      <Card className="p-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-wide text-muted">This week</p>
            <p className="stat-lg tabular">{formatCurrency(weekSpend, profile?.currency)}</p>
          </div>
          <div className="text-right">
            <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Budget</p>
            <p className="text-[18px] font-semibold tabular">{formatCurrency(budget, profile?.currency)}</p>
          </div>
        </div>
        <Bar value={pct(weekSpend, budget)} color={weekSpend > budget ? "var(--color-danger)" : "var(--color-accent)"} className="mt-3" />
        <p className="mt-2 text-[12px] text-muted">{weekSpend > budget ? `${formatCurrency(weekSpend - budget, profile?.currency)} over budget` : `${formatCurrency(budget - weekSpend, profile?.currency)} left this week`}</p>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <Wallet className="size-5 text-accent" />
          <p className="mt-2 text-[20px] font-bold tabular">{formatCurrency(monthSpend, profile?.currency)}</p>
          <p className="text-[12px] text-muted">groceries · {monthLabel(thisMonth)}</p>
        </Card>
        <Card className="p-4">
          <Package className="size-5 text-fibre" />
          <p className="mt-2 text-[20px] font-bold tabular">{formatCurrency(supplementCost, profile?.currency)}</p>
          <p className="text-[12px] text-muted">supplements / month (est.)</p>
        </Card>
      </div>

      <Card className="p-4">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Monthly grocery spend</p>
        <BarsChart data={monthly} series={[{ key: "spend", name: "Spend", color: "var(--color-accent)" }]} height={150} formatter={(v) => formatCurrency(v, profile?.currency)} />
      </Card>

      <SectionTitle>Meal cost insights · last 30 days</SectionTitle>
      <Card className="grid grid-cols-3 gap-3 p-4">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-muted">Per day</p>
          <p className="text-[18px] font-bold tabular">{daysLogged ? formatCurrency(mealCost / daysLogged, profile?.currency) : "–"}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-muted">Per meal</p>
          <p className="text-[18px] font-bold tabular">{mealsCount ? formatCurrency(mealCost / mealsCount, profile?.currency) : "–"}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-muted">Per g protein</p>
          <p className="text-[18px] font-bold tabular">{protein ? formatCurrency(mealCost / protein, profile?.currency) : "–"}</p>
        </div>
        <p className="col-span-3 text-[11.5px] leading-snug text-muted-2">Computed from logged meals using your purchase prices (or default estimates). Informational only — your real spend is the purchases above, so nothing is double counted.</p>
      </Card>

      <SectionTitle>Recent purchases</SectionTitle>
      {purchases.length ? (
        <Card className="divide-y divide-line/70 p-0">
          {purchases.slice(0, 20).map((p) => (
            <div key={p.id} className="flex items-center justify-between px-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-medium">{p.itemName}</p>
                <p className="text-[12px] text-muted">
                  {prettyDate(p.date)} · {formatNumber(p.quantity)} {p.unit}
                  {p.store ? ` · ${p.store}` : ""}
                </p>
              </div>
              <p className={cn("text-[15px] font-semibold tabular")}>{formatCurrency(p.price, profile?.currency)}</p>
            </div>
          ))}
        </Card>
      ) : (
        <EmptyState icon={<Wallet />} title="No purchases yet" description="Record purchases to see weekly and monthly spending against your budget." />
      )}
    </div>
  );
}
