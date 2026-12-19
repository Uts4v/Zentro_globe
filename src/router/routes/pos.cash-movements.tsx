import { createFileRoute } from "@tanstack/react-router";
import CashMovementsScreen from "@/features/pos/cash/CashMovementsScreen";

export const Route = createFileRoute("/pos/cash-movements")({
  component: CashMovementsScreen,
});
