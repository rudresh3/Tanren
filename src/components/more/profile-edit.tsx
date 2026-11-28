"use client";

import { useEffect } from "react";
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

export function ProfileEdit() {
  const router = useRouter();
  const profile = useProfile();
  const latest = useLatestWeight();
  const form = useForm<ProfileForm>({ resolver: zodResolver(profileSchema) });

  useEffect(() => {
    if (profile) {
      const { id: _i, createdAt: _c, updatedAt: _u, onboardingComplete: _o, demoMode: _d, userId: _uid, deletedAt: _del, ...rest } = profile;
      void _i; void _c; void _u; void _o; void _d; void _uid; void _del;
      form.reset(rest);
    }
  }, [profile, form]);

  if (!profile) return <Page title="Profile" back="/more">{null}</Page>;

  const save = form.handleSubmit(async (v) => {
    await saveProfileAndGoals({ ...v, onboardingComplete: true, demoMode: profile.demoMode }, latest?.weightKg);
    haptic("success");
    toast.success("Profile saved — targets recalculated if in auto mode");
    router.back();
  });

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
