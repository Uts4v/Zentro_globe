import { createFileRoute } from "@tanstack/react-router";
import { requireAuth } from "@/router/guards/auth-guard";
import { AddToOrderPage } from "@/features/transactions/pages/AddToOrderPage";

export const Route = createFileRoute("/orders/add-to-order/$id")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: "Add to order · Zentro" }] }),
  component: AddToOrderPage,
});
