import { Clock } from "lucide-react";
import { type Order, type OrderStatus } from "@/shared/types/api.types";

export const STATUS_COLOR: Record<OrderStatus, string> = {
  pending: "bg-warning/15 text-warning",
  confirmed: "bg-info/15 text-info",
  preparing: "bg-periwinkle-soft text-ink",
  ready: "bg-success/15 text-success",
  completed: "bg-mist text-muted-foreground",
  cancelled: "bg-destructive/10 text-destructive",
};

export function formatNPR(value: number | string | null | undefined, sym = "Rs") {
  return `${sym} ${Number(value ?? 0).toLocaleString("en-US", {
    maximumFractionDigits: 0,
  })}`;
}

export function HistoryOrderCard({ order, sym = "Rs" }: { order: Order; sym?: string }) {
  const customerName = order.profiles?.full_name ?? order.customer_name ?? "Customer";
  const mins = Math.floor((Date.now() - new Date(order.created_at).getTime()) / 60_000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);

  let timeLabel: string;
  if (days > 0) timeLabel = `${days}d ago`;
  else if (hours > 0) timeLabel = `${hours}h ago`;
  else if (mins > 0) timeLabel = `${mins}m ago`;
  else timeLabel = "Just now";

  const isPunchCard = order.order_type === "punch_card_redemption";
  const isReward = order.order_type === "reward_redemption";

  return (
    <div className="glass cv-auto rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            #{String(order.id).slice(0, 8)}
          </p>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs uppercase tracking-widest font-medium ${STATUS_COLOR[order.status]}`}
          >
            {order.status}
          </span>
          {isPunchCard && (
            <span className="rounded-full bg-periwinkle-soft px-2 py-0.5 text-xs font-medium text-ink">
              Punch Card
            </span>
          )}
          {isReward && (
            <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">
              Reward
            </span>
          )}
        </div>
        <p className="mt-1 text-sm font-medium text-foreground truncate">{customerName}</p>
        <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          {(order.order_items ?? []).slice(0, 3).map((item) => (
            <li key={item.id}>
              {item.quantity}× {item.name}
            </li>
          ))}
          {(order.order_items ?? []).length > 3 && <li>+{order.order_items.length - 3} more</li>}
        </ul>
      </div>

      <div className="flex items-center gap-4 sm:text-right shrink-0">
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="h-3 w-3" />
          {timeLabel}
        </span>
        <span className="numeric font-display text-base text-foreground">
          {Number(order.total_amount) > 0 ? formatNPR(order.total_amount, sym) : "FREE"}
        </span>
      </div>
    </div>
  );
}
