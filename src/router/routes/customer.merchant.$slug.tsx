import { createFileRoute } from "@tanstack/react-router";
import { CustomerMerchantDashboard } from "@/features/dashboard/pages/CustomerMerchantDashboard";

export const Route = createFileRoute("/customer/merchant/$slug")({
  head: () => ({ meta: [{ title: "Your store · Zentro" }] }),
  component: CustomerMerchantDashboard,
});
