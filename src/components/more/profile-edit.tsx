"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Card, SectionTitle } from "@/components/ui/card";
import { AboutFields, BodyFields, ChallengeFields, FoodFields, LifestyleFields, TargetsFields } from "@/components/forms/profile-fields";
import { profileSchema, type ProfileForm } from "@/lib/schemas";
import { useProfile, useLatestWeight } from "@/lib/hooks/use-data";
import { saveProfileAndGoals } from "@/lib/db/seed";
import { haptic } from "@/lib/haptics";
import type { Profile } from "@/lib/types";

/** Stored profile → form values. Arrays are normalised so tag inputs never see undefined/null. */
function toFormValues(p: Profile): ProfileForm {
  return {
    name: p.name ?? "",
    age: p.age,
    gender: p.gender ?? "unspecified",
    heightCm: p.heightCm,
    startWeightKg: p.startWeightKg,
    targetWeightKg: p.targetWeightKg,
    durationDays: p.durationDays ?? 100,
    startDate: p.startDate,
    activityLevel: p.activityLevel ?? "sedentary",
    dietaryPreference: p.dietaryPreference ?? "vegetarian",
    allergies: Array.isArray(p.allergies) ? p.allergies : [],
    restrictions: Array.isArray(p.restrictions) ? p.restrictions : [],
    equipment: Array.isArray(p.equipment) ? p.equipment : [],
    experience: p.experience ?? "beginner",
    workoutTime: p.workoutTime ?? "morning",
    stepTarget: p.stepTarget ?? 8000,
    waterTargetMl: p.waterTargetMl ?? 3000,
    weeklyBudget: p.weeklyBudget ?? 0,
    currency: p.currency ?? "INR",
    weightUnit: p.weightUnit ?? "kg",
  };
}

export function ProfileEdit() {
  const profile = useProfile();
  // Wait for the stored profile before mounting the form so every field has a real default value.
  if (!profile) return <Page title="Profile" back="/more">{null}</Page>;
  return <ProfileEditForm key={profile.updatedAt} profile={profile} />;
}

function ProfileEditForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const latest = useLatestWeight();
  const form = useForm<ProfileForm>({ resolver: zodResolver(profileSchema), defaultValues: toFormValues(profile) });

  const save = form.handleSubmit(
    async (v) => {
      try {
        await saveProfileAndGoals({ ...v, onboardingComplete: true, demoMode: profile.demoMode }, latest?.weightKg);
        haptic("success");
        toast.success("Profile saved — targets recalculated if in auto mode");
        router.back();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't save the profile");
      }
    },
    () => {
      haptic("warning");
      toast.error("Please fix the highlighted fields");
    }
  );

  return (
    <Page title="Profile" back="/more" right={<Button size="sm" onClick={save} loading={form.formState.isSubmitting}>Save</Button>}>
      <form onSubmit={save} className="grid gap-5">
        <Section title="About you">
          <AboutFields form={form} />
        </Section>
        <Section title="Body">
          <BodyFields form={form} />
          <p className="mt-2 text-[12px] text-muted-2">“Current weight” here is your starting weight for the challenge. Log daily weight from Progress — targets use your latest weigh-in.</p>
        </Section>
        <Section title="Challenge">
          <ChallengeFields form={form} />
        </Section>
        <Section title="Lifestyle">
          <LifestyleFields form={form} />
        </Section>
        <Section title="Food">
          <FoodFields form={form} />
        </Section>
        <Section title="Daily targets & budget">
          <TargetsFields form={form} />
        </Section>
        <Button type="submit" size="lg" block loading={form.formState.isSubmitting}>
          Save changes
        </Button>
      </form>
    </Page>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <SectionTitle>{title}</SectionTitle>
      <Card className="p-4">{children}</Card>
    </section>
  );
}
