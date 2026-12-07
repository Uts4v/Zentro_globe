// routes/merchant.team.tsx — Team: employees, roles & permissions
import { createFileRoute } from "@tanstack/react-router";
import { requireMerchant } from "@/router/guards/merchant-auth-guard";
import { TeamPage } from "@/features/team/pages/TeamPage";

export const Route = createFileRoute("/merchant/team")({
  beforeLoad: requireMerchant,
  head: () => ({ meta: [{ title: "Team · Merchant · Zentro" }] }),
  component: TeamPage,
});
