import { createFileRoute } from "@tanstack/react-router";
import PosLoyaltyScreen from "@/features/pos/loyalty/PosLoyaltyScreen";

export const Route = createFileRoute("/pos/loyalty")({
  head: () => ({ meta: [{ title: "Loyalty · POS · Zentro" }] }),
  component: PosLoyaltyScreen,
});
