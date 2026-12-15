import { createFileRoute } from "@tanstack/react-router";
import OrderDetailScreen from "@/features/pos/orders/OrderDetailScreen";

export const Route = createFileRoute("/pos/orders")({
  component: () => <OrderDetailScreen orderId={0} onBack={() => history.back()} />,
});
