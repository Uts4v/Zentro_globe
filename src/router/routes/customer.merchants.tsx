import { createFileRoute } from "@tanstack/react-router";
import { requireAuth } from "@/router/guards/auth-guard";
import { CustomerMerchantsPage } from "@/features/dashboard/pages/CustomerMerchantsPage";

export const Route = createFileRoute("/customer/merchants")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: "Your cafés · Zentro" }] }),
  component: CustomerMerchantsPage,
});
