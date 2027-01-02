import { createFileRoute, redirect } from "@tanstack/react-router";
import { appRoutes } from "@/shared/lib/routes";
import { requireMerchant } from "@/router/guards/merchant-auth-guard";
import { MerchantLayout } from "@/layouts/MerchantLayout";

export const Route = createFileRoute("/merchant")({
  beforeLoad: async ({ context, location }) => {
    await requireMerchant();
    const { auth } = context;

    if (!auth) return;

    if (auth.merchantProfile && !auth.merchantProfile.onboarding_complete) {
      if (location.pathname !== appRoutes.merchantOnboarding) {
        throw redirect({ to: appRoutes.merchantOnboarding });
      }
    }
  },
  component: MerchantLayout,
});
