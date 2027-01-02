import { createFileRoute } from "@tanstack/react-router";
import { requireAuth } from "@/router/guards/auth-guard";
import { OrderPage } from "@/features/transactions/pages/OrderPage";

export const Route = createFileRoute("/orders/$id")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: "Tracking order · Zentro" }] }),
  component: OrderPage,
});
