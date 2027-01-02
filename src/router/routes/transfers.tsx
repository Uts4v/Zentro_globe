import { createFileRoute } from "@tanstack/react-router";
import { requireAuth } from "@/router/guards/auth-guard";
import { TransfersPage } from "@/features/transfers/pages/TransfersPage";

export const Route = createFileRoute("/transfers")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: "Transfer points · Zentro" }] }),
  validateSearch: (search: Record<string, unknown>) => ({
    code: (search.code as string) || undefined,
  }),
  component: TransfersPage,
});
