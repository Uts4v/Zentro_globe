import { createFileRoute } from "@tanstack/react-router";
import { BrandManagementPage } from "@/features/brands/pages/BrandManagementPage";

export const Route = createFileRoute("/merchant/brand")({
  head: () => ({ meta: [{ title: "Brand & branches · Merchant · Zentro" }] }),
  component: BrandManagementPage,
});
