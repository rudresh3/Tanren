import { OnboardingWizard } from "@/components/onboarding/wizard";

export const metadata = { title: "Welcome" };

export default function OnboardingPage() {
  return (
    <div className="mx-auto w-full max-w-lg">
      <OnboardingWizard />
    </div>
  );
}
