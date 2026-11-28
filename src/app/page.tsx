"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useProfile } from "@/lib/hooks/use-data";

export default function RootPage() {
  const profile = useProfile();
  const router = useRouter();
  useEffect(() => {
    if (profile === undefined) return;
    router.replace(profile?.onboardingComplete ? "/home" : "/onboarding");
  }, [profile, router]);
  return <div className="min-h-dvh bg-bg" />;
}
