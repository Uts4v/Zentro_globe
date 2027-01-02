import { createFileRoute } from "@tanstack/react-router";
import { MerchantOverviewPage } from "@/features/dashboard/pages/MerchantOverviewPage";

export const Route = createFileRoute("/merchant/")({
  head: () => ({ meta: [{ title: "Overview · Merchant · Zentro" }] }),
  component: MerchantOverviewPage,
});
