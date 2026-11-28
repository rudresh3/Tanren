"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, Camera, FileText, Plus, Ruler, Scale, TrendingDown, TrendingUp } from "lucide-react";
import { Page } from "@/components/ui/page";
import { Card, ListGroup, ListRow, Stat } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { TrendChart, Legend } from "@/components/charts/lazy";
import { WeightSheet } from "@/components/sheets/weight-sheet";
import { useProfile, useToday, useWeightEntries, useWeightStats } from "@/lib/hooks/use-data";
import { challengeSeries, weightSeries } from "@/lib/calc/weight";
import { bmi, bmiCategory } from "@/lib/calc/body";
import { dayNumber, fromDateKey } from "@/lib/dates";
import { cn, clamp } from "@/lib/utils";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { differenceInCalendarDays } from "date-fns";

const SERIES = [
  { key: "weight", name: "Daily", color: "#5f5f66", dot: true, dashed: false },
  { key: "avg7", name: "7-day average", color: "var(--color-accent)" },
];

export function ProgressHome() {
  const router = useRouter();
  const today = useToday();
  const profile = useProfile();
  const entries = useWeightEntries();
  const stats = useWeightStats();
  const [range, setRange] = useState<"30" | "90" | "all">("30");
  const [weightOpen, setWeightOpen] = useState(false);
  const lastMeasurement = useLiveQuery(() => db.body_measurements.orderBy("date").last().then((m) => m ?? null), []);
  const lastPhoto = useLiveQuery(() => db.progress_photos.orderBy("date").last().then((p) => p ?? null), []);
  const measurementAge = lastMeasurement ? differenceInCalendarDays(new Date(), fromDateKey(lastMeasurement.date)) : null;
  const photoAge = lastPhoto ? differenceInCalendarDays(new Date(), fromDateKey(lastPhoto.date)) : null;

  const data = useMemo(() => {
    if (!profile) return [];
    if (range === "all") return challengeSeries(entries, profile.startDate, profile.durationDays);
    return weightSeries(entries, Number(range));
  }, [entries, profile, range]);

  if (!profile) return <Page title="Progress">{null}</Page>;

  const day = dayNumber(profile.startDate);
  const total = profile.durationDays;
  const current = stats?.currentWeight ?? profile.startWeightKg;
  const currentBmi = bmi(current, profile.heightCm);
  const cat = bmiCategory(currentBmi);
  const domainMin = Math.floor(Math.min(profile.targetWeightKg, ...entries.map((e) => e.weightKg)) - 1);
  const domainMax = Math.ceil(Math.max(profile.startWeightKg, ...entries.map((e) => e.weightKg)) + 1);

  return (
    <Page
      title="Progress"
      subtitle={`Day ${clamp(day, 1, total)} of ${total}`}
      right={
        <Button size="icon" onClick={() => setWeightOpen(true)} aria-label="Log weight">
          <Plus />
        </Button>
      }
    >
      <div className="grid gap-3">
        <Card className="p-5">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Current weight</p>
              <p className="stat-xl mt-1 tabular">
                {current.toFixed(1)}
                <span className="ml-1 text-[16px] font-medium text-muted">kg</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Lost</p>
              <p className={cn("stat-lg tabular", (stats?.lost ?? 0) > 0 ? "text-accent" : "text-fg")}>
                {(stats?.lost ?? 0) > 0 ? "−" : ""}
                {Math.abs(stats?.lost ?? 0).toFixed(1)}
                <span className="ml-1 text-[13px] font-medium text-muted">kg</span>
              </p>
            </div>
          </div>
          <div className="mt-4">
            <Segmented value={range} onChange={setRange} options={[{ value: "30", label: "30 days" }, { value: "90", label: "90 days" }, { value: "all", label: "Challenge" }]} size="sm" />
          </div>
          {entries.length >= 2 ? (
            <>
              <TrendChart data={data} series={SERIES} height={200} yDomain={[domainMin, domainMax]} reference={{ value: profile.targetWeightKg, label: `Target ${profile.targetWeightKg} kg` }} formatter={(v) => `${v.toFixed(1)} kg`} unit="" className="mt-2" />
              <Legend series={SERIES} />
            </>
          ) : (
            <p className="mt-4 rounded-[14px] bg-elevated px-4 py-6 text-center text-[13.5px] text-muted">Log weight on two or more days to see your trend.</p>
          )}
        </Card>

        <Card className="grid grid-cols-3 gap-y-5 p-5">
          <Stat label="Today" value={stats?.latest?.date === today ? stats.latest.weightKg.toFixed(1) : "–"} unit="kg" />
          <Stat label="Yesterday" value={stats?.previous ? stats.previous.weightKg.toFixed(1) : "–"} unit="kg" />
          <Stat label="Start" value={profile.startWeightKg.toFixed(1)} unit="kg" />
          <Stat label="Target" value={profile.targetWeightKg.toFixed(1)} unit="kg" tone="accent" />
          <Stat label="To go" value={stats?.remaining !== null && stats?.remaining !== undefined ? Math.max(0, stats.remaining).toFixed(1) : "–"} unit="kg" />
          <Stat label="7-day avg" value={stats?.weeklyAvg ? stats.weeklyAvg.toFixed(1) : "–"} unit="kg" />
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <TrendTile label="7-day trend" value={stats?.trend7 ?? null} hint="vs previous 7 days" />
          <TrendTile label="30-day trend" value={stats?.trend30 ?? null} hint="vs previous 30 days" />
        </div>

        <Card className="flex items-center justify-between p-4">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-wide text-muted">BMI</p>
            <p className="text-[22px] font-bold tabular">
              {currentBmi} <span className="text-[13px] font-medium text-muted">{cat.label}</span>
            </p>
          </div>
          <p className="max-w-[180px] text-right text-[11.5px] leading-snug text-muted-2">Asian-Indian cut-offs (23 / 25). BMI ignores muscle mass — use it alongside waist and photos.</p>
        </Card>

        {lastMeasurement !== undefined && (measurementAge === null || measurementAge >= 14) ? (
          <Card className="flex items-center gap-3 p-4" onClick={() => router.push("/progress/measurements")}>
            <Ruler className="size-5 shrink-0 text-accent" />
            <p className="text-[13px] leading-snug text-muted">
              {measurementAge === null ? "No tape measurements yet. " : `Last measurements were ${measurementAge} days ago. `}
              <span className="text-fg">Measure waist, chest, arms, thighs and hips every 2 weeks</span> — they move when the scale doesn&apos;t.
            </p>
          </Card>
        ) : null}
        {lastPhoto !== undefined && (photoAge === null || photoAge >= 14) ? (
          <Card className="flex items-center gap-3 p-4" onClick={() => router.push("/progress/photos")}>
            <Camera className="size-5 shrink-0 text-fibre" />
            <p className="text-[13px] leading-snug text-muted">
              {photoAge === null ? "No progress photo yet. " : `Last photo was ${photoAge} days ago. `}
              <span className="text-fg">Take front, side and back photos</span> in the same spot and light. Private, on-device only.
            </p>
          </Card>
        ) : null}

        <ListGroup>
          <ListRow icon={<Scale />} title="Weight log" subtitle={`${entries.length} entries`} onClick={() => router.push("/progress/weight")} />
          <ListRow icon={<Ruler />} title="Body measurements" subtitle="Waist, chest, arms, thighs, hips, body fat" onClick={() => router.push("/progress/measurements")} />
          <ListRow icon={<Camera />} title="Progress photos" subtitle="Private, stored on this device" onClick={() => router.push("/progress/photos")} />
          <ListRow icon={<BarChart3 />} title="100-day analytics" subtitle="Adherence, consistency, spend" onClick={() => router.push("/progress/analytics")} />
          <ListRow icon={<FileText />} title="Transformation report" subtitle="Milestones & summary" onClick={() => router.push("/progress/report")} />
        </ListGroup>
        <p className="px-1 text-[12px] leading-snug text-muted-2">A single day&apos;s increase is not fat gain — water, salt, carbs and digestion move the scale by 1–2 kg. Judge progress on the 7-day average.</p>
      </div>
      <WeightSheet open={weightOpen} onOpenChange={setWeightOpen} date={today} />
    </Page>
  );
}

function TrendTile({ label, value, hint }: { label: string; value: number | null; hint: string }) {
  const down = (value ?? 0) < 0;
  const flat = value === null || Math.abs(value) < 0.05;
  return (
    <Card className="p-4">
      <p className="text-[12px] font-medium uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        {flat ? null : down ? <TrendingDown className="size-5 text-accent" /> : <TrendingUp className="size-5 text-warn" />}
        <p className={cn("text-[22px] font-bold tabular", flat ? "text-muted" : down ? "text-accent" : "text-warn")}>
          {value === null ? "–" : `${value > 0 ? "+" : ""}${value.toFixed(1)} kg`}
        </p>
      </div>
      <p className="text-[11px] text-muted">{hint}</p>
    </Card>
  );
}
