import type { MerchantProfile } from "@/shared/lib/auth";
import type { OnboardingFormValues } from "../schema/onboarding.schema";

export function getOnboardingDefaults(
  profile: MerchantProfile | null,
  localPhone: string,
): OnboardingFormValues {
  return {
    business_name: profile?.business_name ?? "",
    slug: profile?.slug ?? "",
    address: profile?.address ?? "",
    phone: localPhone,
    description: profile?.description ?? "",
  };
}
