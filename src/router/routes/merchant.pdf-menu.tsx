import { createFileRoute } from "@tanstack/react-router";
import { requireMerchant } from "@/router/guards/merchant-auth-guard";
import { MerchantPdfMenuPage } from "@/features/catalog/pages/MerchantPdfMenuPage";

export const Route = createFileRoute("/merchant/pdf-menu")({
  beforeLoad: requireMerchant,
  head: () => ({ meta: [{ title: "PDF Menu · Merchant · Zentro" }] }),
  component: MerchantPdfMenuPage,
});
