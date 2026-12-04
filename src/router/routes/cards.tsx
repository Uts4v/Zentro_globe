import { createFileRoute } from "@tanstack/react-router";
import { requireCustomer } from "@/router/guards/auth-guard";
import { CardsPage } from "@/features/cards/pages/CardsPage";

export const Route = createFileRoute("/cards")({
  beforeLoad: requireCustomer,
  head: () => ({ meta: [{ title: "Wallet · Zentro" }] }),
  component: CardsPage,
});
