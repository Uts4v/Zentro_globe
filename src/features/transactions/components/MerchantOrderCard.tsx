import { useState } from "react";
import { Check, Loader2, Clock, Bell, X, Utensils, Ticket } from "lucide-react";
import { type Order, type OrderStatus } from "@/shared/types/api.types";
import { printKOT, kotTicketFromOrder, kotTicketFromKOT } from "@/features/pos/printing/kot-markup";

export const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  pending: "confirmed",
  confirmed: "preparing",
  preparing: "ready",
  ready: "completed",
  completed: null,
  cancelled: null,
};

export const ADVANCE_LABEL: Record<OrderStatus, string> = {
  pending: "Confirm order",
  confirmed: "Start preparing",
  preparing: "Mark ready",
  ready: "Mark picked up",
  completed: "Completed",
  cancelled: "Cancelled",
};

const STATUS_COLOR: Record<OrderStatus, string> = {
  pending: "bg-warning/15 text-warning",
  confirmed: "bg-info/15 text-info",
  preparing: "bg-periwinkle-soft text-ink",
  ready: "bg-success/15 text-success",
  completed: "bg-mist text-muted-foreground",
  cancelled: "bg-destructive/10 text-destructive",
};

function getOrderTableDisplay(order: {
  table_name_snapshot?: string | null;
  table_number_snapshot?: number | null;
  table_id?: number | null;
  [key: string]: any;
}): string | null {
  const name = order.table_name_snapshot?.trim();
  const num = order.table_number_snapshot ?? (order as any).table_number;
  if (name && num != null) {
    if (name.toLowerCase().includes(String(num))) {
      return name;
    }
    return `${name} (Table ${num})`;
  }
  if (name) return name;
  if (num != null) return `Table ${num}`;
  if (order.table_id != null) return `Table ${order.table_id}`;
  if ((order as any).table != null) {
    if (typeof (order as any).table === "object" && (order as any).table.table_number) {
      return `Table ${(order as any).table.table_number}`;
    }
    return `Table ${(order as any).table}`;
  }
  return null;
}

export function OrderCard({
  order,
  onAdvance,
  onCancel,
  advancing,
  cancelling,
  isNew,
  sym = "Rs",
  merchantLogoUrl,
}: {
  order: Order;
  onAdvance?: () => void;
  onCancel?: () => void;
  advancing: boolean;
  cancelling: boolean;
  isNew: boolean;
  sym?: string;
  merchantLogoUrl?: string | null;
}) {
  const next = NEXT_STATUS[order.status];
  const mins = Math.floor((Date.now() - new Date(order.created_at).getTime()) / 60_000);
  const isGuest =
    !!(order as any).guest_session_id ||
    !(order as any).customer_id ||
    (order as any).customer_id === "";
  const customerName = isGuest
    ? (order as any).guest_name_snapshot || "Guest"
    : (order.profiles?.full_name ?? "Customer");
  const isPunchCard = (order as any).order_type === "punch_card_redemption";
  const isReward = (order as any).order_type === "reward_redemption";
  const isDineIn = order.fulfillment_type === "dine_in";
  const isPickup = order.fulfillment_type === "pickup";
  const isDelivery = order.fulfillment_type === "delivery";
  const tableDisplay = getOrderTableDisplay(order);

  const [showKotMenu, setShowKotMenu] = useState(false);
  const kots = (order as any).kots || [];
  const hasKots = kots.length > 0 || !!(order as any).kot_number;

  const fulfillmentBadge =
    isDineIn || !!tableDisplay
      ? { label: "Dine-in", icon: "🍽️", color: "bg-info/15 text-info" }
      : isDelivery
        ? { label: "Delivery", icon: "🚗", color: "bg-warning/15 text-warning" }
        : { label: "Pickup", icon: "🛍️", color: "bg-success/15 text-success" };

  return (
    <article
      className={`min-w-0 rounded-lg border border-border bg-card p-3.5 ${
        isNew ? "ring-1 ring-primary" : ""
      } ${isPunchCard ? "ring-2 ring-info/40" : ""}`}
    >
      {tableDisplay && (
        <div className="mb-3 flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-accent-foreground">
          <Utensils className="size-4 shrink-0" aria-hidden="true" />
          <p className="min-w-0 wrap-break-word text-sm font-bold">{tableDisplay}</p>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {isNew && (
            <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-ember-soft px-2 py-0.5 text-xs font-medium text-ember">
              <Bell className="h-2.5 w-2.5" /> New order!
            </div>
          )}
          {isPunchCard && (
            <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-periwinkle-soft px-2 py-0.5 text-xs font-medium text-ink">
              🎟️ Punch Card Reward
            </div>
          )}
          {isReward && (
            <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">
              🎁 Reward Redemption
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">
              #{String(order.id).slice(0, 8)}
            </p>

            {kots.length > 1 ? (
              <span className="inline-flex items-center rounded-full bg-ember-soft px-2 py-0.5 text-xs font-bold text-ember">
                {kots.length} KOTs
              </span>
            ) : (order as any).kot_number ? (
              <span className="inline-flex items-center rounded-full bg-ember-soft px-2 py-0.5 text-xs font-bold text-ember">
                KOT #{String((order as any).kot_number).padStart(3, "0")}
              </span>
            ) : null}
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${fulfillmentBadge.color}`}
            >
              {fulfillmentBadge.icon} {fulfillmentBadge.label}
            </span>
          </div>
          <h3 className="mt-1 wrap-anywhere text-base font-bold text-foreground">{customerName}</h3>
          {isGuest && (
            <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              👤 Guest Order
            </div>
          )}
          {!isGuest && (order as any).customer_id && (
            <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
              ⭐ Member
            </div>
          )}
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs uppercase tracking-widest font-medium ${STATUS_COLOR[order.status]}`}
        >
          {order.status}
        </span>
      </div>

      <ul className="mt-4 space-y-1.5">
        {(order.order_items ?? []).map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm"
          >
            <span className="min-w-0 wrap-anywhere text-foreground">
              {item.quantity}× {item.name}
            </span>
            <span className="numeric text-muted-foreground">
              {Number(item.subtotal) > 0
                ? `${sym} ${Number(item.subtotal).toLocaleString()}`
                : "FREE"}
            </span>
          </li>
        ))}
      </ul>

      {order.notes && (
        <p className="mt-3 rounded-xl bg-warning/10 px-3 py-2 text-xs text-warning border border-warning/20">
          📝 {order.notes}
        </p>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="h-3 w-3" />
          {mins < 1 ? "Just now" : `${mins}m ago`}
        </span>
        <span className="numeric font-display text-lg text-foreground">
          {Number(order.total_amount) > 0
            ? `${sym} ${Number(order.total_amount).toLocaleString()}`
            : "FREE"}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {hasKots &&
          (kots.length > 1 ? (
            <div className="relative inline-block">
              <button
                type="button"
                onClick={() => setShowKotMenu((v) => !v)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-mist"
              >
                <Ticket className="h-3.5 w-3.5" />
                Print KOT ({kots.length})
              </button>
              {showKotMenu && (
                <div className="absolute bottom-12 left-0 z-30 min-w-[220px] rounded-2xl border border-border bg-card p-2 shadow-xl backdrop-blur-md">
                  <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Kitchen Order Tickets
                  </div>
                  {kots.map((k: any) => (
                    <button
                      key={k.id || k.kot_number}
                      type="button"
                      onClick={() => {
                        setShowKotMenu(false);
                        printKOT(
                          kotTicketFromKOT(k, {
                            id: order.id,
                            merchant_name: order.merchant_name,
                            merchant_logo_url: merchantLogoUrl,
                          }),
                        );
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted text-left"
                    >
                      <span>KOT #{String(k.kot_number).padStart(3, "0")}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {(k.items ?? k.items_data)?.length || 0} item(s)
                      </span>
                    </button>
                  ))}
                  <div className="my-1 border-t border-border" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowKotMenu(false);
                      kots.forEach((k: any) => {
                        printKOT(
                          kotTicketFromKOT(k, {
                            id: order.id,
                            merchant_name: order.merchant_name,
                            merchant_logo_url: merchantLogoUrl,
                          }),
                        );
                      });
                    }}
                    className="flex w-full items-center justify-center rounded-xl px-2.5 py-1.5 text-xs font-bold text-foreground bg-muted hover:bg-muted/80"
                  >
                    Print All KOTs
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (kots.length === 1) {
                  printKOT(
                    kotTicketFromKOT(kots[0], {
                      id: order.id,
                      merchant_name: order.merchant_name,
                      merchant_logo_url: merchantLogoUrl,
                    }),
                  );
                } else {
                  printKOT(
                    kotTicketFromOrder(
                      { ...order, merchant_logo_url: merchantLogoUrl },
                      "order_items",
                    ),
                  );
                }
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-mist"
            >
              <Ticket className="h-3.5 w-3.5" />
              Print KOT
            </button>
          ))}
        {next && onAdvance && (
          <button
            onClick={onAdvance}
            disabled={advancing}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {advancing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            {ADVANCE_LABEL[order.status]}
          </button>
        )}
        {["pending", "confirmed"].includes(order.status) && onCancel && (
          <button
            onClick={onCancel}
            disabled={cancelling}
            aria-label="Cancel order"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 text-sm font-medium text-destructive hover:bg-destructive/20 disabled:opacity-50"
          >
            {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
          </button>
        )}
      </div>
    </article>
  );
}
