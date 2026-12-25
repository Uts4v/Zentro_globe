import { createFileRoute } from "@tanstack/react-router";
import { VariantsPage } from "@/features/catalog/pages/VariantsPage";

export const Route = createFileRoute("/merchant/menu_/$itemId/variants")({
  head: () => ({ meta: [{ title: "Variants · Menu · Zentro" }] }),
  component: VariantsPage,
});
