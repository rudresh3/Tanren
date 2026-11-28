"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, BookOpen, CalendarDays, Check, ChefHat, Copy, MoreHorizontal, Plus, SlidersHorizontal, Star, Utensils } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { DateNav } from "@/components/ui/date-nav";
import { Card, EmptyState, SectionTitle } from "@/components/ui/card";
import { ProgressRing, MacroBar } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { FoodPicker } from "@/components/nutrition/food-picker";
import { EntrySheet } from "@/components/nutrition/entry-sheet";
import { toggleMealDone } from "@/components/sheets/daily-log-sheet";
import { useMealEntries, useProfile, useToday } from "@/lib/hooks/use-data";
import { useDayStatus } from "@/lib/hooks/use-day-status";
import { copyYesterday, saveFavouriteMeal } from "@/lib/nutrition/actions";
import { ALL_MEAL_TYPES, MAIN_MEALS, defaultSlotForHour, defaultSlots, saveMealSlots, useMealSlots } from "@/lib/nutrition/slots";
import { MEAL_TYPE_LABELS } from "@/lib/data/foods";
import type { MealEntry, MealType } from "@/lib/types";
import { entriesToMacros } from "@/lib/calc/nutrition";
import { cn, formatCurrency, formatNumber, round } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

/** Per-main-meal protein target: daily target split over ~3.5 eating occasions, floored at 20 g. */
function proteinPerMealTarget(dailyProtein: number): number {
  return Math.max(20, Math.round(dailyProtein / 3.5 / 5) * 5);
}

const SLOT_HINTS: Partial<Record<MealType, string>> = {
  pre_workout: "Light & quick: banana, dates, a small whey shake or buttermilk 30–60 min before training.",
  post_workout: "Protein within an hour or two: whey, curd, sprouts, soya — pair with some carbs.",
};

export function Diary() {
  const today = useToday();
  const router = useRouter();
  const params = useSearchParams();
  const profile = useProfile();
  const slots = useMealSlots();
  const [date, setDate] = useState(today);
  const entries = useMealEntries(date);
  const s = useDayStatus(date);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [mealType, setMealType] = useState<MealType>("lunch");
  const [editing, setEditing] = useState<MealEntry | null>(null);
  const [menuMeal, setMenuMeal] = useState<MealType | null>(null);
  const [favName, setFavName] = useState("");
  const [favFor, setFavFor] = useState<MealType | null>(null);
  const [slotsOpen, setSlotsOpen] = useState(false);

  useEffect(() => {
    setMealType(defaultSlotForHour(new Date().getHours(), slots));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots.join(",")]);

  useEffect(() => {
    const action = params.get("action");
    const meal = params.get("meal") as MealType | null;
    if (meal && ALL_MEAL_TYPES.includes(meal)) setMealType(meal);
    if (action === "add") {
      setPickerOpen(true);
      router.replace("/nutrition");
    }
  }, [params, router]);

  const grouped = useMemo(() => {
    const g = Object.fromEntries(ALL_MEAL_TYPES.map((m) => [m, [] as MealEntry[]])) as Record<MealType, MealEntry[]>;
    for (const e of entries) (g[e.mealType] ?? (g[e.mealType] = [])).push(e);
    return g;
  }, [entries]);

  // Entries logged under a slot that's currently hidden still need to be visible.
  const visibleSlots = useMemo(() => {
    const extra = ALL_MEAL_TYPES.filter((m) => !slots.includes(m) && grouped[m]?.length);
    return [...slots, ...extra];
  }, [slots, grouped]);

  const done = s.log?.mealsDone ?? [];
  const goals = s.goals;
  const dayCost = entries.reduce((a, e) => a + e.cost, 0);
  const eatenCount = visibleSlots.filter((m) => done.includes(m)).length;

  return (
    <Page
      title="Nutrition"
      right={
        <>
          <Link href="/nutrition/foods" className="grid size-10 place-items-center rounded-full bg-card text-fg active:scale-95" aria-label="Food database">
            <BookOpen className="size-5" />
          </Link>
          <Link href="/nutrition/meal-prep" className="grid size-10 place-items-center rounded-full bg-card text-fg active:scale-95" aria-label="Meal prep">
            <ChefHat className="size-5" />
          </Link>
          <Link href="/nutrition/plans" className="grid size-10 place-items-center rounded-full bg-card text-fg active:scale-95" aria-label="Weekly plans">
            <CalendarDays className="size-5" />
          </Link>
        </>
      }
    >
      <div className="grid gap-3">
        <DateNav date={date} onChange={setDate} />

        {goals ? (
          <Card className="p-5">
            <div className="flex items-center gap-5">
              <ProgressRing value={s.caloriePct} size={112} stroke={10} color={s.remainingKcal < 0 ? "var(--color-warn)" : "var(--color-accent)"}>
                <div className="text-center">
                  <p className="text-[22px] font-bold leading-none tabular">{formatNumber(Math.abs(s.remainingKcal))}</p>
                  <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-muted">{s.remainingKcal >= 0 ? "kcal left" : "kcal over"}</p>
                </div>
              </ProgressRing>
              <div className="flex-1">
                <div className="mb-2 flex items-baseline justify-between text-[13px]">
                  <span className="text-muted">
                    {formatNumber(s.macros.kcal)} / {formatNumber(goals.calorieTarget)} kcal
                  </span>
                  <span className="text-muted tabular">{formatCurrency(dayCost, s.profile?.currency)}</span>
                </div>
                <div className="grid gap-2">
                  <MacroBar label="Protein" value={s.macros.protein} target={goals.proteinG} color="var(--color-protein)" />
                  <MacroBar label="Carbs" value={s.macros.carbs} target={goals.carbsG} color="var(--color-carbs)" />
                  <MacroBar label="Fat" value={s.macros.fat} target={goals.fatG} color="var(--color-fat)" />
                  <MacroBar label="Fibre" value={s.macros.fibre} target={goals.fibreG} color="var(--color-fibre)" />
                </div>
              </div>
            </div>
          </Card>
        ) : null}

        {/* Meals eaten strip */}
        <Card className="flex items-center gap-3 p-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar">
            {visibleSlots.map((mt) => {
              const isDone = done.includes(mt);
              return (
                <button
                  key={mt}
                  onClick={async () => {
                    const now = await toggleMealDone(date, mt);
                    haptic(now ? "success" : "light");
                  }}
                  className={cn("flex shrink-0 items-center gap-1.5 rounded-full py-1.5 pl-1.5 pr-3 text-[12px] font-semibold transition-colors active:scale-95", isDone ? "bg-accent text-on-accent" : "bg-elevated text-muted")}
                  aria-pressed={isDone}
                >
                  <span className={cn("grid size-5 place-items-center rounded-full border-2", isDone ? "border-on-accent/60 bg-on-accent text-accent" : "border-muted-2")}>{isDone ? <Check className="size-3" strokeWidth={3.5} /> : null}</span>
                  {MEAL_TYPE_LABELS[mt]}
                </button>
              );
            })}
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[15px] font-bold tabular">
              {eatenCount}
              <span className="text-[12px] font-medium text-muted">/{visibleSlots.length}</span>
            </p>
            <button onClick={() => setSlotsOpen(true)} className="flex items-center gap-1 text-[11px] font-semibold text-accent" aria-label="Edit meal slots">
              <SlidersHorizontal className="size-3" /> Slots
            </button>
          </div>
        </Card>

        {goals && entries.length > 0 ? (
          <Card className="p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Protein spread</p>
              <p className="text-[11.5px] text-muted">aim ≥ {proteinPerMealTarget(goals.proteinG)} g per main meal</p>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
              {visibleSlots.map((mt) => {
                const p = round(entriesToMacros(grouped[mt] ?? []).protein);
                const target = MAIN_MEALS.includes(mt) ? proteinPerMealTarget(goals.proteinG) : Math.round(proteinPerMealTarget(goals.proteinG) / 2);
                return (
                  <div key={mt} className="min-w-[64px] text-center">
                    <p className={cn("text-[16px] font-bold tabular", p >= target ? "text-protein" : grouped[mt]?.length ? "text-fg" : "text-muted-2")}>{p}g</p>
                    <p className="text-[10px] uppercase tracking-wide text-muted">{MEAL_TYPE_LABELS[mt]}</p>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-[11.5px] leading-snug text-muted-2">Spreading protein across 3–4 meals (≈ 0.4 g/kg each) supports muscle better than one large dose. Pre/post-workout count as half-size meals.</p>
          </Card>
        ) : null}

        {entries.length === 0 ? (
          <EmptyState
            icon={<Utensils />}
            title="Nothing logged"
            description="Add foods meal by meal, or copy yesterday to start fast."
            action={
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  onClick={async () => {
                    const n = await copyYesterday(date);
                    if (n) toast.success(`Copied ${n} items from yesterday`);
                    else toast("Yesterday was empty too.");
                  }}
                >
                  <Copy /> Copy yesterday
                </Button>
                <Button onClick={() => setPickerOpen(true)}>
                  <Plus /> Add food
                </Button>
              </div>
            }
          />
        ) : null}

        {visibleSlots.map((mt) => {
          const list = grouped[mt] ?? [];
          const m = entriesToMacros(list);
          const isDone = done.includes(mt);
          return (
            <section key={mt} className={cn("transition-opacity", isDone && "opacity-80")}>
              <div className="mb-3 flex items-center gap-2.5 px-1">
                {/* round eaten check */}
                <button
                  onClick={async () => {
                    const now = await toggleMealDone(date, mt);
                    haptic(now ? "success" : "light");
                    if (now && !list.length) toast(`${MEAL_TYPE_LABELS[mt]} marked eaten — add what you had so calories count.`, { duration: 2500 });
                  }}
                  className={cn("grid size-7 shrink-0 place-items-center rounded-full border-2 transition-all active:scale-90", isDone ? "border-accent bg-accent text-on-accent" : "border-muted-2 text-transparent")}
                  aria-label={isDone ? `${MEAL_TYPE_LABELS[mt]} eaten` : `Mark ${MEAL_TYPE_LABELS[mt]} eaten`}
                  aria-pressed={isDone}
                >
                  <Check className="size-4" strokeWidth={3} />
                </button>
                <h2 className={cn("min-w-0 flex-1 truncate text-[17px] font-bold tracking-tight", isDone && "text-muted line-through decoration-muted-2")}>{MEAL_TYPE_LABELS[mt]}</h2>
                <div className="flex items-center gap-1">
                  {list.length ? (
                    <span className="mr-1 text-[12.5px] text-muted tabular">
                      {m.kcal} kcal · <span className="text-protein">{round(m.protein)}g P</span>
                    </span>
                  ) : null}
                  <button
                    onClick={() => {
                      haptic("light");
                      setMenuMeal(mt);
                    }}
                    className="grid size-8 place-items-center rounded-full text-muted active:bg-elevated"
                    aria-label="Meal options"
                  >
                    <MoreHorizontal className="size-5" />
                  </button>
                  <button
                    onClick={() => {
                      haptic("light");
                      setMealType(mt);
                      setPickerOpen(true);
                    }}
                    className="grid size-8 place-items-center rounded-full bg-accent text-on-accent active:scale-95"
                    aria-label={`Add to ${MEAL_TYPE_LABELS[mt]}`}
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
              </div>
              {list.length ? (
                <Card className="divide-y divide-line/70 p-0">
                  {list.map((e) => (
                    <button
                      key={e.id}
                      onClick={() => {
                        haptic("light");
                        setEditing(e);
                      }}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-elevated/60"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium">{e.name}</p>
                        <p className="text-[12px] text-muted tabular">
                          {e.grams} g · P {e.protein}g · C {e.carbs}g · F {e.fat}g · Fb {e.fibre}g
                        </p>
                      </div>
                      <p className="shrink-0 text-[15px] font-semibold tabular">{e.kcal}</p>
                    </button>
                  ))}
                </Card>
              ) : (
                <button
                  onClick={() => {
                    setMealType(mt);
                    setPickerOpen(true);
                  }}
                  className="flex w-full flex-col items-center justify-center gap-1 rounded-[16px] border border-dashed border-line px-4 py-4 text-[14px] text-muted active:bg-card"
                >
                  <span className="flex items-center gap-2">
                    <Plus className="size-4" /> Add {MEAL_TYPE_LABELS[mt].toLowerCase()}
                  </span>
                  {SLOT_HINTS[mt] ? <span className="text-center text-[11.5px] leading-snug text-muted-2">{SLOT_HINTS[mt]}</span> : null}
                </button>
              )}
            </section>
          );
        })}

        {s.remainingProtein > 0 && entries.length > 0 ? (
          <Card className="flex items-center justify-between p-4">
            <div>
              <p className="text-[14px] font-semibold">{Math.round(s.remainingProtein)} g protein remaining</p>
              <p className="text-[12.5px] text-muted">Tap for high-protein options that fit your calories.</p>
            </div>
            <Button
              size="sm"
              variant="subtle"
              onClick={() => {
                setMealType(defaultSlotForHour(new Date().getHours(), slots));
                setPickerOpen(true);
              }}
            >
              Suggest
            </Button>
          </Card>
        ) : null}
      </div>

      <FoodPicker open={pickerOpen} onOpenChange={setPickerOpen} date={date} mealType={mealType} onMealTypeChange={setMealType} />
      <EntrySheet entry={editing} onClose={() => setEditing(null)} />

      {/* Per-meal menu */}
      <Sheet open={menuMeal !== null} onOpenChange={(o) => !o && setMenuMeal(null)} title={menuMeal ? MEAL_TYPE_LABELS[menuMeal] : ""}>
        {menuMeal ? (
          <div className="grid gap-2 py-2">
            <Button
              variant="secondary"
              size="lg"
              block
              onClick={async () => {
                const n = await copyYesterday(date, menuMeal);
                toast.success(n ? `Copied ${n} items from yesterday's ${MEAL_TYPE_LABELS[menuMeal].toLowerCase()}` : "Nothing to copy");
                setMenuMeal(null);
              }}
            >
              <Copy /> Copy yesterday&apos;s {MEAL_TYPE_LABELS[menuMeal].toLowerCase()}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              block
              disabled={!(grouped[menuMeal] ?? []).length}
              onClick={() => {
                setFavFor(menuMeal);
                setFavName(`My ${MEAL_TYPE_LABELS[menuMeal].toLowerCase()}`);
                setMenuMeal(null);
              }}
            >
              <Star /> Save as favourite meal
            </Button>
            <Button
              variant="secondary"
              size="lg"
              block
              onClick={() => {
                setMealType(menuMeal);
                setMenuMeal(null);
                setPickerOpen(true);
              }}
            >
              <Plus /> Add food
            </Button>
          </div>
        ) : null}
      </Sheet>

      <Sheet
        open={favFor !== null}
        onOpenChange={(o) => !o && setFavFor(null)}
        title="Save favourite meal"
        footer={
          <Button
            block
            size="lg"
            disabled={!favName.trim()}
            onClick={async () => {
              if (!favFor) return;
              await saveFavouriteMeal(favName.trim(), favFor, grouped[favFor] ?? []);
              haptic("success");
              toast.success("Saved. Find it under Add food → Saved meals.");
              setFavFor(null);
            }}
          >
            Save
          </Button>
        }
      >
        <div className="py-2">
          <Input value={favName} onChange={(e) => setFavName(e.target.value)} placeholder="e.g. Protein breakfast" />
          <p className="mt-2 text-[12.5px] text-muted">{favFor ? (grouped[favFor] ?? []).map((e) => e.name).join(", ") : ""}</p>
        </div>
      </Sheet>

      <MealSlotsSheet open={slotsOpen} onOpenChange={setSlotsOpen} slots={slots} defaultForProfile={defaultSlots(profile?.workoutTime)} />
    </Page>
  );
}

/** Enable/disable meal slots and set their order (e.g. pre-workout before breakfast for a morning gym). */
function MealSlotsSheet({ open, onOpenChange, slots, defaultForProfile }: { open: boolean; onOpenChange: (o: boolean) => void; slots: MealType[]; defaultForProfile: MealType[] }) {
  const [order, setOrder] = useState<MealType[]>(slots);
  const [enabled, setEnabled] = useState<Set<MealType>>(new Set(slots));

  useEffect(() => {
    if (!open) return;
    const rest = ALL_MEAL_TYPES.filter((m) => !slots.includes(m));
    setOrder([...slots, ...rest]);
    setEnabled(new Set(slots));
  }, [open, slots]);

  const move = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= order.length) return;
    const o = [...order];
    [o[idx], o[j]] = [o[j], o[idx]];
    haptic("selection");
    setOrder(o);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Meal slots"
      description="Turn slots on or off and order them around your gym time."
      footer={
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="lg"
            onClick={() => {
              setOrder([...defaultForProfile]);
              setEnabled(new Set(defaultForProfile));
            }}
          >
            Reset
          </Button>
          <Button
            block
            size="lg"
            disabled={!order.some((m) => enabled.has(m))}
            onClick={async () => {
              await saveMealSlots(order.filter((m) => enabled.has(m)));
              haptic("success");
              toast.success("Meal slots updated");
              onOpenChange(false);
            }}
          >
            Save
          </Button>
        </div>
      }
    >
      <div className="card divide-y divide-line/70 p-0">
        {order.map((mt, i) => {
          const on = enabled.has(mt);
          return (
            <div key={mt} className={cn("flex items-center gap-2 px-3 py-2.5", !on && "opacity-60")}>
              <div className="flex flex-col">
                <button onClick={() => move(i, -1)} disabled={i === 0} className="grid size-7 place-items-center rounded-full text-muted disabled:opacity-30 active:bg-elevated" aria-label="Move up">
                  <ArrowUp className="size-4" />
                </button>
                <button onClick={() => move(i, 1)} disabled={i === order.length - 1} className="grid size-7 place-items-center rounded-full text-muted disabled:opacity-30 active:bg-elevated" aria-label="Move down">
                  <ArrowDown className="size-4" />
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold">{MEAL_TYPE_LABELS[mt]}</p>
                {SLOT_HINTS[mt] ? <p className="truncate text-[11.5px] text-muted">{SLOT_HINTS[mt]}</p> : null}
              </div>
              <Switch
                checked={on}
                onCheckedChange={(v) =>
                  setEnabled((prev) => {
                    const n = new Set(prev);
                    if (v) n.add(mt);
                    else n.delete(mt);
                    return n;
                  })
                }
                aria-label={`Enable ${MEAL_TYPE_LABELS[mt]}`}
              />
            </div>
          );
        })}
      </div>
      <p className="mt-3 px-1 text-[12px] leading-snug text-muted-2">Default order comes from the workout time in your profile. Entries logged under a hidden slot still show in the diary.</p>
    </Sheet>
  );
}
