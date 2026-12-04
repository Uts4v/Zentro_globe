import { createFileRoute } from "@tanstack/react-router";
import { requireAuth } from "@/router/guards/auth-guard";
import { RewardsRoutePage } from "@/features/rewards/pages/RewardsRoutePage";

export const Route = createFileRoute("/rewards")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: "Rewards · Zentro" }] }),
  component: RewardsRoutePage,
});
