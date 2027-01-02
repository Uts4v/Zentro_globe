import type { PreparationOrder } from "../types/preparation.types";

function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m < 60) return `${m}m ${s}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

function getElapsedClass(seconds: number): string {
  if (seconds > 600) return "text-destructive font-bold"; // >10 min
  if (seconds > 300) return "text-destructive font-semibold"; // >5 min
  return "text-muted-foreground";
}

export function PreparationOrderCard({
  order,
  areaId,
  onAction,
  isPending,
}: {
  order: PreparationOrder;
  areaId: number;
  onAction: (action: "start" | "ready" | "cancel", orderId: number) => void;
  isPending: boolean;
}) {
  const statusColor = {
    pending: "border-l-4 border-yellow-400",
    preparing: "border-l-4 border-blue-500",
    ready: "border-l-4 border-green-500",
    cancelled: "border-l-4 border-red-400 opacity-50",
  };

  return (
    <div
      className={`bg-card rounded-2xl border border-border p-4 ${statusColor[order.area_status] ?? ""} ${
        order.area_status === "ready" ? "bg-success/10" : ""
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="numeric text-2xl font-bold tracking-tight">
            Order {order.order_number}
          </div>
          <div className="mt-0.5 text-base font-semibold text-foreground">
            {order.table_name
              ? order.table_name
              : order.fulfillment_type === "pickup"
                ? "Pickup"
                : "Dine-in"}
            {order.customer_name && (
              <span className="ml-2 font-medium text-muted-foreground">
                · {order.customer_name}
              </span>
            )}
          </div>
        </div>
        <div className="text-right">
          <div className={`numeric text-base ${getElapsedClass(order.elapsed_seconds)}`}>
            {formatElapsed(order.elapsed_seconds)}
          </div>
          {order.payment_status !== "paid" && order.payment_status !== "unpaid" && (
            <div className="text-[13px] font-semibold capitalize text-destructive">
              {order.payment_status}
            </div>
          )}
        </div>
      </div>

      {/* Items */}
      <div className="space-y-1 mb-3">
        {order.items.map((item) => {
          const modifiers = item.modifiers ?? [];
          const instructions = item.special_instructions || item.notes;
          return (
            <div
              key={item.id}
              className={`py-1 ${
                item.preparation_status === "ready"
                  ? "line-through text-gray-400"
                  : item.preparation_status === "preparing"
                    ? "text-blue-700"
                    : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-lg">
                  <span className="font-bold">{item.quantity}×</span>{" "}
                  <span className="font-semibold">{item.name}</span>
                  {item.variant_name && (
                    <span className="ml-1 font-medium text-gray-500">({item.variant_name})</span>
                  )}
                </span>
                <span className="text-xs text-gray-400">
                  {item.preparation_status === "preparing" ? (
                    item.started_by ? (
                      <span className="text-blue-500">Prep: {item.started_by}</span>
                    ) : (
                      "Prep..."
                    )
                  ) : item.preparation_status === "ready" ? (
                    item.ready_by ? (
                      <span className="text-green-600">✓ {item.ready_by}</span>
                    ) : (
                      "✓"
                    )
                  ) : (
                    ""
                  )}
                </span>
              </div>

              {/* Add-ons: the kitchen needs these, the price does not. */}
              {modifiers.length > 0 && (
                <ul className="ml-6 mt-0.5 space-y-0.5">
                  {modifiers.map((mod, idx) => (
                    <li key={`${item.id}-mod-${idx}`} className="text-sm text-gray-600">
                      + {mod.option_name}
                      {mod.group_name ? (
                        <span className="text-gray-400"> ({mod.group_name})</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}

              {instructions && (
                <p className="ml-6 mt-0.5 text-sm font-medium italic text-amber-700">
                  {instructions}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Notes */}
      {order.notes && (
        <div className="text-xs text-muted-foreground italic mb-3 bg-warning/10 p-2 rounded">
          {order.notes}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        {order.area_status === "pending" && (
          <>
            <button
              onClick={() => onAction("start", order.id)}
              disabled={isPending}
              className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              Start Preparing
            </button>
            <button
              onClick={() => onAction("cancel", order.id)}
              disabled={isPending}
              aria-label="Cancel item"
              className="flex h-10 w-10 items-center justify-center border border-destructive/40 text-destructive rounded-lg text-sm hover:bg-destructive/10 disabled:opacity-50"
            >
              ✕
            </button>
          </>
        )}
        {order.area_status === "preparing" && (
          <>
            <button
              onClick={() => onAction("ready", order.id)}
              disabled={isPending}
              className="flex-1 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
            >
              Mark Ready
            </button>
            <button
              onClick={() => onAction("cancel", order.id)}
              disabled={isPending}
              aria-label="Cancel item"
              className="flex h-10 w-10 items-center justify-center border border-destructive/40 text-destructive rounded-lg text-sm hover:bg-destructive/10 disabled:opacity-50"
            >
              ✕
            </button>
          </>
        )}
        {order.area_status === "ready" && (
          <div className="flex-1 h-10 flex items-center justify-center bg-success/15 text-success rounded-lg text-sm font-medium text-center">
            Ready ✓
          </div>
        )}
      </div>
    </div>
  );
}
