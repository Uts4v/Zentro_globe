import { Link } from "@tanstack/react-router";
import { Loader2, ChevronDown, ChevronUp, X, Plus } from "lucide-react";
import { type Order, type OrderStatus } from "@/shared/types/api.types";

const STATUS_COLOR: Record<OrderStatus, string> = {
  pending: "bg-amber-100 text-amber-700",
  confirmed: "bg-sky-100 text-sky-700",
  preparing: "bg-violet-100 text-violet-700",
  ready: "bg-emerald-100 text-emerald-700",
  completed: "bg-mist text-muted-foreground",
  cancelled: "bg-rose-100 text-rose-500",
};

const STATUS_STEP: Record<OrderStatus, number> = {
  pending: 0,
  confirmed: 1,
  preparing: 2,
  ready: 3,
  completed: 4,
  cancelled: -1,
};

const STEPS = ["Placed", "Confirmed", "Preparing", "Ready"] as const;

export function OrderRow({
  order,
  expanded,
  onToggle,
  onCancel,
  cancelling,
}: {
  order: Order;
  expanded: boolean;
  onToggle: () => void;
  onCancel?: () => void;
  cancelling: boolean;
}) {
  const step = STATUS_STEP[order.status];
  const isActive = !["completed", "cancelled"].includes(order.status);
  const date = new Date(order.created_at).toLocaleDateString("en-NP", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <article className="glass-strong cv-auto overflow-hidden rounded-3xl">
      {/* Summary row */}
      <button onClick={onToggle} className="flex w-full items-center gap-4 p-5 text-left">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
              #{order.id}
            </p>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase ${STATUS_COLOR[order.status]}`}
            >
              {order.status}
            </span>
            {order.points_earned > 0 && order.status === "completed" && (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-medium text-emerald-700">
                +{order.points_earned} pts
              </span>
            )}
          </div>
          <p className="font-display mt-1 text-lg text-foreground">{order.merchant_name}</p>
          <p className="text-xs text-muted-foreground">{date}</p>
        </div>
        <div className="text-right">
          <p className="font-display text-xl text-foreground">
            NPR {Number(order.total_amount).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {(order.items ?? []).length} item{(order.items ?? []).length !== 1 ? "s" : ""}
          </p>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}
      </button>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-border px-5 pb-5 pt-4 space-y-4">
          {/* Progress tracker (active orders only) */}
          {isActive && (
            <div className="flex items-center gap-0">
              {STEPS.map((label, i) => (
                <div key={label} className="flex flex-1 items-center">
                  <div className="flex flex-col items-center">
                    <div
                      className={`h-6 w-6 rounded-full text-[10px] font-bold grid place-items-center transition-colors ${
                        i <= step
                          ? "bg-ink-contrast text-primary-foreground"
                          : "bg-mist text-muted-foreground"
                      }`}
                    >
                      {i < step ? "✓" : i + 1}
                    </div>
                    <span className="mt-1 text-[9px] text-muted-foreground">{label}</span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div
                      className={`h-0.5 flex-1 mx-1 rounded transition-colors ${i < step ? "bg-ink" : "bg-mist"}`}
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Items */}
          <ul className="space-y-1.5">
            {(order.items ?? []).map((item) => (
              <li key={item.id} className="flex justify-between text-sm">
                <span className="text-foreground">
                  {item.quantity}× {item.name}
                </span>
                <span className="text-muted-foreground">
                  NPR {Number(item.subtotal).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>

          {/* Add More button */}
          {order.can_add_items && (
            <Link
              to="/orders/add-to-order/$id"
              params={{ id: order.id }}
              className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-ink/30 hover:text-foreground"
            >
              <Plus className="h-3.5 w-3.5" />
              Add more items
            </Link>
          )}

          {order.notes && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700 border border-amber-100">
              📝 {order.notes}
            </p>
          )}

          <div className="flex items-center justify-between border-t border-border pt-3">
            <span className="font-medium text-sm text-foreground">
              Total: NPR {Number(order.total_amount).toLocaleString()}
            </span>
            {order.status === "pending" && onCancel && (
              <button
                onClick={onCancel}
                disabled={cancelling}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-100 disabled:opacity-50"
              >
                {cancelling ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <X className="h-3 w-3" />
                )}
                Cancel order
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
