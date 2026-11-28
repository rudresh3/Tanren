"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { TabBar } from "@/components/app/tab-bar";
import { HabitAutoSync } from "@/components/app/habit-auto-sync";
import { useProfile } from "@/lib/hooks/use-data";

export default function TabsLayout({ children }: { children: React.ReactNode }) {
  const profile = useProfile();
  const router = useRouter();

  useEffect(() => {
    // `undefined` = still loading; `null`/missing = no profile yet
    if (profile === undefined) return;
    if (!profile || !profile.onboardingComplete) router.replace("/onboarding");
  }, [profile, router]);

  return (
    <div className="mx-auto w-full max-w-lg">
      {children}
      {profile?.onboardingComplete ? <HabitAutoSync /> : null}
      <TabBar />
    </div>
  );
}
