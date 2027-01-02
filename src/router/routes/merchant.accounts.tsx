// routes/merchant.accounts.tsx — Accounts: cash, bank, suppliers, salaries, money reports
import { createFileRoute } from "@tanstack/react-router";
import { requireMerchant } from "@/router/guards/merchant-auth-guard";
import { AccountsPage } from "@/features/accounts/pages/AccountsPage";

export const Route = createFileRoute("/merchant/accounts")({
  beforeLoad: requireMerchant,
  head: () => ({ meta: [{ title: "Accounts · Merchant · Zentro" }] }),
  component: AccountsPage,
});
