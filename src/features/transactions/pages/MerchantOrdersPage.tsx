// transactions/pages/merchant.orders.tsx
import { useState, useEffect, useCallback, useRef } from "react";
import { Pagination, paginate } from "@/shared/components/Pagination";
import { RefreshCw, Loader2, Utensils, ShoppingBag, Truck, Filter } from "lucide-react";
import { orderApi } from "@/features/transactions/api/orders";
import { type Order, type FulfillmentType } from "@/shared/types/api.types";
import { useAuth } from "@/shared/lib/auth";
import { toast } from "sonner";
import { playOrderChime } from "@/shared/lib/audio";
import {
  isNotificationWsConnected,
  subscribeNotificationWsStatus,
  subscribeRealtimeNotifications,
} from "@/shared/lib/ws";

import { NEXT_STATUS, ADVANCE_LABEL } from "../components/MerchantOrderCard";

import { CancelOrderModal } from "../components/CancelOrderModal";
import { MerchantOrderBoard } from "../components/MerchantOrderBoard";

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
  const [donePage, setDonePage] = useState(1);
  const DONE_PAGE_SIZE = 20;

  useEffect(() => { setDonePage(1); }, [fulfillmentFilter]);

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
    let timer: ReturnType<typeof setTimeout> | null = null;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let inFlight = false;
    let cancelled = false;

    const syncOrders = async () => {
      if (inFlight || cancelled || !navigator.onLine) return;
      inFlight = true;
      try {
        const fresh = await orderApi.storeOrders();
        if (cancelled) return;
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
      } finally {
        inFlight = false;
      }
    };

    const schedule = () => {
      if (timer !== null) clearTimeout(timer);
      if (cancelled) return;
      const delay = isNotificationWsConnected() ? 30_000 : 12_000;
      timer = setTimeout(() => {
        timer = null;
        if (cancelled) return;
        if (navigator.onLine && document.visibilityState === "visible") {
          void syncOrders().finally(schedule);
        } else {
          schedule();
        }
      }, delay);
    };

    schedule();

    const triggerDebounced = () => {
      if (debounceTimer !== null) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void syncOrders();
      }, 250);
    };

    const unsubscribeNotif = subscribeRealtimeNotifications(triggerDebounced);
    const unsubscribeStatus = subscribeNotificationWsStatus((isUp) => {
      if (isUp && document.visibilityState === "visible" && navigator.onLine) {
        void syncOrders();
      }
      schedule();
    });
    const onVisibleOrOnline = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void syncOrders();
    };

    document.addEventListener("visibilitychange", onVisibleOrOnline);
    window.addEventListener("online", onVisibleOrOnline);
    return () => {
      cancelled = true;
      if (timer !== null) clearTimeout(timer);
      if (debounceTimer !== null) clearTimeout(debounceTimer);
      unsubscribeNotif();
      unsubscribeStatus();
      document.removeEventListener("visibilitychange", onVisibleOrOnline);
      window.removeEventListener("online", onVisibleOrOnline);
    };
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

  const groupedAllDone = filteredOrders.filter((o) => ["completed", "cancelled"].includes(o.status));
  const donePaged = paginate(groupedAllDone, donePage, DONE_PAGE_SIZE);
  const grouped = {
    incoming: filteredOrders.filter((o) => o.status === "pending"),
    active: filteredOrders.filter((o) => ["confirmed", "preparing", "ready"].includes(o.status)),
    done: donePaged.items,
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

      <MerchantOrderBoard
        grouped={grouped}
        advance={advance}
        setCancelModal={setCancelModal}
        advancing={advancing}
        cancelling={cancelling}
        newOrderIds={newOrderIds}
        sym={sym}
        merchantLogoUrl={merchantLogoUrl}
      />

      <Pagination page={donePaged.page} totalPages={donePaged.totalPages} onPage={setDonePage} totalCount={donePaged.totalCount} pageSize={DONE_PAGE_SIZE} noun="completed orders" />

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
