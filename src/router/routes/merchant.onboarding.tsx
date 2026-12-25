import { createFileRoute } from "@tanstack/react-router";
import { MerchantOnboardingPage } from "@/features/business-profile/pages/MerchantOnboardingPage";

export const Route = createFileRoute("/merchant/onboarding")({
  component: MerchantOnboardingPage,
});
