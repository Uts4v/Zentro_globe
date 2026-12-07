import { createFileRoute } from "@tanstack/react-router";
import { StoreConfigPage } from "@/features/business-profile/pages/StoreConfigPage";

export const Route = createFileRoute("/merchant/store")({
  head: () => ({ meta: [{ title: "Store · Merchant · Zentro" }] }),
  component: StoreConfigPage,
});
