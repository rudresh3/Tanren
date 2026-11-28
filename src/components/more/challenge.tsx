"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Flag, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/dialog";
import { ProgressRing } from "@/components/ui/progress";
import { useLatestWeight, useProfile } from "@/lib/hooks/use-data";
import { saveProfileAndGoals } from "@/lib/db/seed";
import { dayNumber, prettyDate, shiftDateKey, todayKey } from "@/lib/dates";
import { clamp } from "@/lib/utils";

export function Challenge() {
  const router = useRouter();
  const profile = useProfile();
  const latest = useLatestWeight();
  const [startDate, setStartDate] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [confirm, setConfirm] = useState(false);

  if (!profile) return <Page title="Challenge" back="/more">{null}</Page>;
  const day = dayNumber(profile.startDate);
  const endDate = shiftDateKey(profile.startDate, profile.durationDays - 1);

  const save = async () => {
    const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = profile;
    void _i; void _c; void _u;
    await saveProfileAndGoals({ ...rest, startDate: startDate ?? profile.startDate, durationDays: duration ?? profile.durationDays, targetWeightKg: target ?? profile.targetWeightKg }, latest?.weightKg);
    toast.success("Challenge updated");
    router.back();
  };

  const restart = async () => {
    const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = profile;
    void _i; void _c; void _u;
    await saveProfileAndGoals({ ...rest, startDate: todayKey(), startWeightKg: latest?.weightKg ?? profile.startWeightKg, targetWeightKg: target ?? profile.targetWeightKg }, latest?.weightKg);
    toast.success("New challenge started from today");
    router.replace("/home");
  };

  return (
    <Page title="Challenge" back="/more">
      <div className="grid gap-3">
        <Card className="flex items-center gap-5 p-5">
          <ProgressRing value={(clamp(day, 0, profile.durationDays) / profile.durationDays) * 100} size={96} stroke={9}>
            <div className="text-center">
              <p className="text-[22px] font-extrabold leading-none tabular">{clamp(day, 0, profile.durationDays)}</p>
              <p className="text-[10px] text-muted">/ {profile.durationDays}</p>
            </div>
          </ProgressRing>
          <div className="text-[13px] text-muted">
            <p>
              Started <span className="font-semibold text-fg">{prettyDate(profile.startDate, true)}</span>
            </p>
            <p>
              Ends <span className="font-semibold text-fg">{prettyDate(endDate, true)}</span>
            </p>
            <p className="mt-1">
              {profile.startWeightKg} kg → <span className="text-accent">{profile.targetWeightKg} kg</span>
            </p>
          </div>
        </Card>

        <Card className="grid gap-4 p-4">
          <Field label="Start date">
            <Input type="date" value={startDate ?? profile.startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Duration">
              <Input type="number" suffix="days" value={duration ?? profile.durationDays} onChange={(e) => setDuration(Number(e.target.value))} />
            </Field>
            <Field label="Target weight">
              <Input type="number" step="0.1" suffix="kg" value={target ?? profile.targetWeightKg} onChange={(e) => setTarget(Number(e.target.value))} />
            </Field>
          </div>
          <Button size="lg" block onClick={save} disabled={startDate === null && duration === null && target === null}>
            <Flag /> Save changes
          </Button>
        </Card>

        <Card className="p-4">
          <p className="text-[15px] font-semibold">Start a new cycle</p>
          <p className="mt-1 text-[13px] text-muted">Begin a fresh challenge from today using your latest weigh-in as the new starting weight. History is kept.</p>
          <Button variant="secondary" className="mt-3" onClick={() => setConfirm(true)}>
            <RotateCcw /> Restart from today
          </Button>
        </Card>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Restart challenge from today?" description={`Starting weight becomes ${latest?.weightKg ?? profile.startWeightKg} kg. Your logs remain.`} confirmLabel="Restart" onConfirm={restart} />
    </Page>
  );
}
