import { type OrderStatus } from "@/shared/lib/store";

export const STEPS: { key: OrderStatus; label: string; emoji: string }[] = [
  { key: "pending", label: "Order placed", emoji: "🧾" },
  { key: "confirmed", label: "Accepted", emoji: "✅" },
  { key: "preparing", label: "Brewing", emoji: "☕" },
  { key: "ready", label: "Ready for pickup", emoji: "🔔" },
  { key: "completed", label: "Picked up", emoji: "🎉" },
];
