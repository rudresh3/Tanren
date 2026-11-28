"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Calculator, CalendarRange, Database, Dumbbell, Flag, Info, ListChecks, Pill, Share, ShoppingCart, User, Cloud } from "lucide-react";
import { Page } from "@/components/ui/page";
import { Card, ListGroup, ListRow } from "@/components/ui/card";
import { SyncBadge } from "@/components/app/sync-badge";
import { useGoals, useProfile } from "@/lib/hooks/use-data";
import { bmi, bmiCategory } from "@/lib/calc/body";
import { isIOS, isStandalone } from "@/lib/utils";
import { dayNumber } from "@/lib/dates";
import { supabaseConfigured } from "@/lib/supabase/client";

export function MoreHome() {
  const router = useRouter();
  const profile = useProfile();
  const goals = useGoals();
  const [showInstall, setShowInstall] = useState(false);
  useEffect(() => setShowInstall(isIOS() && !isStandalone()), []);

  if (!profile) return <Page title="More">{null}</Page>;
  const b = bmi(profile.startWeightKg, profile.heightCm);

  return (
    <Page title="More" right={<SyncBadge />}>
      <div className="grid gap-4">
        <Card className="flex items-center gap-4 p-4" onClick={() => router.push("/more/profile")}>
          <div className="grid size-14 place-items-center rounded-full bg-accent text-[22px] font-extrabold text-black">{profile.name.slice(0, 1).toUpperCase()}</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[18px] font-bold">{profile.name}</p>
            <p className="text-[12.5px] text-muted">
              {profile.age} · {profile.heightCm} cm · Day {Math.max(1, dayNumber(profile.startDate))} of {profile.durationDays}
            </p>
            <p className="text-[12px] text-muted">
              {goals ? `${goals.calorieTarget} kcal · ${goals.proteinG} g protein` : ""} · BMI {b} ({bmiCategory(b).label})
            </p>
          </div>
        </Card>

        {showInstall ? (
          <Card className="flex gap-3 p-4">
            <Share className="mt-0.5 size-5 shrink-0 text-accent" />
            <div className="text-[13px] leading-snug">
              <p className="font-semibold">Install Tanren on your iPhone</p>
              <p className="text-muted">
                In Safari tap <span className="text-fg">Share</span> → <span className="text-fg">Add to Home Screen</span>. You get a full-screen app, offline access and faster startup.
              </p>
            </div>
          </Card>
        ) : null}

        <ListGroup title="Plan">
          <ListRow icon={<User />} title="Profile" subtitle="Body, lifestyle, food preferences" onClick={() => router.push("/more/profile")} />
          <ListRow icon={<Calculator />} title="Targets" subtitle="Calories, macros, how they're calculated" onClick={() => router.push("/more/targets")} />
          <ListRow icon={<Flag />} title="Challenge" subtitle={`${profile.durationDays} days from ${profile.startDate}`} onClick={() => router.push("/more/challenge")} />
          <ListRow icon={<Dumbbell />} title="Workout split" subtitle="Weekly schedule & exercises" onClick={() => router.push("/workout/split")} />
        </ListGroup>

        <ListGroup title="Track">
          <ListRow icon={<ShoppingCart />} title="Grocery & expenses" subtitle="Inventory, shopping list, budget" onClick={() => router.push("/more/grocery")} />
          <ListRow icon={<Pill />} title="Supplements" subtitle="Your routine, stock & cost" onClick={() => router.push("/more/supplements")} />
          <ListRow icon={<ListChecks />} title="Habits" subtitle="Daily, weekly & monthly consistency" onClick={() => router.push("/more/habits")} />
          <ListRow icon={<CalendarRange />} title="Weekly meal plans" subtitle="Plan the week, apply any day" onClick={() => router.push("/nutrition/plans")} />
        </ListGroup>

        <ListGroup title="App">
          <ListRow icon={<Cloud />} title="Account & sync" subtitle={supabaseConfigured() ? "Sign in to back up & sync across devices" : "Cloud sync not configured"} onClick={() => router.push("/more/account")} />
          <ListRow icon={<Database />} title="Data" subtitle="Export, import, demo data, reset" onClick={() => router.push("/more/data")} />
          <ListRow icon={<Info />} title="About Tanren" subtitle="Sources, methodology & disclaimers" onClick={() => router.push("/more/about")} />
        </ListGroup>
      </div>
    </Page>
  );
}
