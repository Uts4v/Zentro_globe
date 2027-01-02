import { createFileRoute } from "@tanstack/react-router";
import { AddOnsPage } from "@/features/catalog/pages/AddOnsPage";

export const Route = createFileRoute("/merchant/menu_/$itemId/add-ons")({
  head: () => ({ meta: [{ title: "Add-ons · Menu · Zentro" }] }),
  component: AddOnsPage,
});
