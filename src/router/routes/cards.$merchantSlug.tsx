import { createFileRoute } from "@tanstack/react-router";
import { requireCustomer } from "@/router/guards/auth-guard";
import { CardDetailPage } from "@/features/cards/pages/CardDetailPage";

export const Route = createFileRoute("/cards/$merchantSlug")({
  beforeLoad: requireCustomer,
  head: () => ({ meta: [{ title: "Card · Zentro" }] }),
  component: CardDetailPage,
});
