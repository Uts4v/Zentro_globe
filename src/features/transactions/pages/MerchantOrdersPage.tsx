// transactions/pages/merchant.orders.tsx
import { useState, useEffect, useCallback, useRef } from "react";
import {
  Check,
  RefreshCw,
  Loader2,
  Clock,
  Bell,
  X,
  Utensils,
  ShoppingBag,
  Truck,
  Filter,
  Ticket,
} from "lucide-react";
import { orderApi, type Order, type OrderStatus, type FulfillmentType } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { playOrderChime } from "@/lib/audio";
import { printKOT, kotTicketFromOrder, kotTicketFromKOT } from "@/features/pos/printing/kot-markup";

const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  pending: "confirmed",
  confirmed: "preparing",
  preparing: "ready",
  ready: "completed",
  completed: null,
  cancelled: null,
};

const ADVANCE_LABEL: Record<OrderStatus, string> = {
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

function isToday(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export function MerchantOrdersPage() {
  const { merchantProfile } = useAuth();
  const sym = merchantProfile?.currency_symbol || "Rs";
  // The order payload carries the merchant name but not its logo; the signed-in
  // profile does, so the printed KOT gets the same logo as the receipt.
  const merchantLogoUrl = merchantProfile?.logo_url;
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [advancing, setAdvancing] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [newOrderIds, setNewOrderIds] = useState<Set<string>>(new Set());
  const [connected, setConnected] = useState(false);
  const knownOrderIds = useRef<Set<string>>(new Set());

  const [cancelModal, setCancelModal] = useState<Order | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [fulfillmentFilter, setFulfillmentFilter] = useState<FulfillmentType | "all">("all");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError("");
    try {
      if (navigator.onLine) {
        const data = await orderApi.storeOrders();
        setOrders(data);
        try {
          localStorage.setItem("zentro_merchant_orders_cache", JSON.stringify(data.slice(0, 100)));
        } catch {}
        if (knownOrderIds.current.size === 0) {
          data.forEach((o) => knownOrderIds.current.add(o.id));
        }
      } else {
        const cached = localStorage.getItem("zentro_merchant_orders_cache");
        if (cached) setOrders(JSON.parse(cached));
      }
    } catch (e: any) {
      const cached = localStorage.getItem("zentro_merchant_orders_cache");
      if (cached) {
        setOrders(JSON.parse(cached));
      } else {
        setError(e.message);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setConnected(true);
    const interval = setInterval(async () => {
      if (!navigator.onLine) return;
      try {
        const fresh = await orderApi.storeOrders();
        try {
          localStorage.setItem("zentro_merchant_orders_cache", JSON.stringify(fresh.slice(0, 100)));
        } catch {}

        setOrders((prev) => {
          const newOnes = fresh.filter((o) => !knownOrderIds.current.has(o.id));
          if (newOnes.length > 0) {
            newOnes.forEach((o) => {
              knownOrderIds.current.add(o.id);
              setNewOrderIds((s) => new Set([...s, o.id]));
              playOrderChime();
              setTimeout(() => {
                setNewOrderIds((s) => {
                  const n = new Set(s);
                  n.delete(o.id);
                  return n;
                });
              }, 5000);
            });
          }
          return fresh;
        });
      } catch {
        // Silent poll failure
      }
    }, 8000);

    return () => clearInterval(interval);
  }, []);

  async function advance(order: Order) {
    const next = NEXT_STATUS[order.status];
    if (!next) return;
    setAdvancing(order.id);

    if (!navigator.onLine) {
      const updated = { ...order, status: next };
      setOrders((prev) => {
        const nextOrders = prev.map((o) => (o.id === order.id ? updated : o));
        try {
          localStorage.setItem("zentro_merchant_orders_cache", JSON.stringify(nextOrders));
        } catch {}
        return nextOrders;
      });
      toast.success(`Order #${order.id} marked as ${ADVANCE_LABEL[next]} (Saved offline)`);
      setAdvancing(null);
      return;
    }

    try {
      const updated = await orderApi.updateStatus(order.id, next);
      setOrders((prev) => {
        const nextOrders = prev.map((o) => (o.id === order.id ? updated : o));
        try {
          localStorage.setItem("zentro_merchant_orders_cache", JSON.stringify(nextOrders));
        } catch {}
        return nextOrders;
      });
      toast.success(`Order #${order.id} updated`);
    } catch (e: any) {
      if (!navigator.onLine) {
        const updated = { ...order, status: next };
        setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)));
        toast.success(`Order #${order.id} marked as ${ADVANCE_LABEL[next]} (Saved offline)`);
      } else {
        setError(e.message);
        toast.error(e.message);
      }
    } finally {
      setAdvancing(null);
    }
  }

  async function cancelOrder(order: Order, reason: string) {
    setCancelling(order.id);
    try {
      const updated = await orderApi.cancelByMerchant(order.id, reason);
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setCancelModal(null);
      toast.success("Order cancelled.");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCancelling(null);
    }
  }

  const todayOrders = orders.filter((o) => isToday(o.created_at));

  const filteredOrders =
    fulfillmentFilter === "all"
      ? todayOrders
      : todayOrders.filter((o) => o.fulfillment_type === fulfillmentFilter);

  const grouped = {
    incoming: filteredOrders.filter((o) => o.status === "pending"),
    active: filteredOrders.filter((o) => ["confirmed", "preparing", "ready"].includes(o.status)),
    done: filteredOrders.filter((o) => ["completed", "cancelled"].includes(o.status)),
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="workspace-heading">
        <div>
          <p className="workspace-kicker">Live queue</p>
          <h1 className="workspace-title">Today's orders</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review incoming orders and track prep through to completion.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full bg-mist px-3 py-1.5">
            <span className="h-2 w-2 rounded-full bg-success animate-pulse" />
            <span className="text-xs text-muted-foreground">Auto-refresh</span>
          </div>
          <button
            onClick={() => load(true)}
            disabled={refreshing}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Fulfillment type filters */}
      <div
        className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2"
        role="group"
        aria-label="Filter by order type"
      >
        <Filter className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        {(
          [
            { key: "all", label: "All", icon: null },
            { key: "dine_in", label: "Dine-in", icon: Utensils },
            { key: "pickup", label: "Pickup", icon: ShoppingBag },
            { key: "delivery", label: "Delivery", icon: Truck },
          ] as const
        ).map((f) => (
          <button
            key={f.key}
            onClick={() => setFulfillmentFilter(f.key)}
            aria-pressed={fulfillmentFilter === f.key}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-sm font-semibold whitespace-nowrap transition-colors ${
              fulfillmentFilter === f.key
                ? "bg-primary text-primary-foreground"
                : "bg-mist text-muted-foreground hover:bg-mist/80"
            }`}
          >
            {f.icon && <f.icon className="h-3 w-3" />}
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <Column title="Incoming" count={grouped.incoming.length} accent>
          {grouped.incoming.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              onAdvance={() => advance(o)}
              onCancel={() => setCancelModal(o)}
              advancing={advancing === o.id}
              cancelling={cancelling === o.id}
              isNew={newOrderIds.has(o.id)}
              sym={sym}
              merchantLogoUrl={merchantLogoUrl}
            />
          ))}
          {grouped.incoming.length === 0 && <Empty text="No new orders" />}
        </Column>

        <Column title="In progress" count={grouped.active.length}>
          {grouped.active.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              onAdvance={() => advance(o)}
              onCancel={o.status === "confirmed" ? () => setCancelModal(o) : undefined}
              advancing={advancing === o.id}
              cancelling={cancelling === o.id}
              isNew={false}
              sym={sym}
              merchantLogoUrl={merchantLogoUrl}
            />
          ))}
          {grouped.active.length === 0 && <Empty text="No orders in progress" />}
        </Column>

        <Column title="Completed today" count={grouped.done.length}>
          {grouped.done.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              advancing={false}
              cancelling={false}
              isNew={false}
              sym={sym}
              merchantLogoUrl={merchantLogoUrl}
            />
          ))}
          {grouped.done.length === 0 && <Empty text="No completed orders today" />}
        </Column>
      </div>

      {cancelModal && (
        <CancelOrderModal
          order={cancelModal}
          onConfirm={(reason) => cancelOrder(cancelModal, reason)}
          onClose={() => setCancelModal(null)}
          loading={cancelling === cancelModal.id}
        />
      )}
    </div>
  );
}

function Column({
  title,
  count,
  accent,
  children,
}: {
  title: string;
  count: number;
  accent?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-muted/55 p-2.5">
      <div className="mb-2 flex items-center justify-between gap-3 px-2 py-1.5">
        <h2 className="text-base font-bold text-foreground">{title}</h2>
        <span
          className={`grid h-6 min-w-6 place-items-center rounded-full px-2 text-[11px] font-medium ${
            accent ? "bg-primary text-primary-foreground" : "bg-card text-foreground"
          }`}
        >
          {count}
        </span>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1">{children}</div>
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="col-span-full rounded-lg border border-dashed border-border bg-card/70 px-3 py-8 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}

function CancelOrderModal({
  order,
  onConfirm,
  onClose,
  loading,
}: {
  order: Order;
  onConfirm: (reason: string) => void;
  onClose: () => void;
  loading: boolean;
}) {
  const [reason, setReason] = useState("customer_request");

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md space-y-4 rounded-t-3xl bg-background p-6 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-display text-xl text-foreground">
          Cancel order #{String(order.id).slice(0, 8)}?
        </h3>
        <p className="text-sm text-muted-foreground">Customer will be notified immediately.</p>

        <div>
          <label
            htmlFor="cancel-order-reason"
            className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground"
          >
            Reason
          </label>
          <select
            id="cancel-order-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-2xl bg-mist px-4 text-sm text-foreground outline-none"
          >
            <option value="customer_request">Customer Request</option>
            <option value="out_of_stock">Out of Stock</option>
            <option value="store_closing">Store Closing</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div className="flex gap-2 pt-2">
          <button
            onClick={onClose}
            className="h-11 flex-1 rounded-2xl border border-border text-sm text-muted-foreground"
          >
            Keep order
          </button>
          <button
            onClick={() => onConfirm(reason)}
            disabled={loading}
            className="h-11 flex-1 rounded-2xl bg-destructive text-sm font-medium text-destructive-foreground disabled:opacity-50"
          >
            {loading ? "Cancelling…" : "Cancel order"}
          </button>
        </div>
      </div>
    </div>
  );
}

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

function OrderCard({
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
          <p className="min-w-0 break-words text-sm font-bold">{tableDisplay}</p>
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
          <h3 className="mt-1 [overflow-wrap:anywhere] text-base font-bold text-foreground">
            {customerName}
          </h3>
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
            <span className="min-w-0 [overflow-wrap:anywhere] text-foreground">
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
