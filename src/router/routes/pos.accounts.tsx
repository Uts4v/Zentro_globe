import { createFileRoute } from "@tanstack/react-router";
import { AccountsPage } from "@/features/pos/pages/AccountsPage";

export const Route = createFileRoute("/pos/accounts")({
  component: AccountsPage,
});
