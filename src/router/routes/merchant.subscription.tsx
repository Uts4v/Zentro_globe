import { createFileRoute } from "@tanstack/react-router";
import { MerchantSubscriptionPage } from "@/features/subscriptions/pages/MerchantSubscriptionPage";

export const Route = createFileRoute("/merchant/subscription")({
  head: () => ({ meta: [{ title: "Subscription & Billing · Merchant · Zentro" }] }),
  component: MerchantSubscriptionPage,
});
