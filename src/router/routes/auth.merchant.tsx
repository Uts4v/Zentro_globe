import { createFileRoute } from "@tanstack/react-router";
import { MerchantAuthLayout } from "@/layouts/MerchantAuthLayout";

export const Route = createFileRoute("/auth/merchant")({
  head: () => ({ meta: [{ title: "Merchant Auth · Zentro" }] }),
  component: MerchantAuthLayout,
});
