import { useEffect, useState } from "react";
import { usePosStore } from "../store";
import {
  posListOrdersPaged,
  posReceiptData,
  posUpdateOrderStatus,
  posAddItemsToOrder,
  posUpdateOrderItem,
  PosOrder,
  PosReceiptData,
} from "../api";
import DiscountModal from "../payments/DiscountModal";
import { menuApi } from "@/features/catalog/api/menu";
import { type MenuItem } from "@/shared/types/api.types";
import { formatCurrency } from "@/shared/lib/currency";
import { cartKey, fromPrice, lineSelectionsText } from "@/shared/lib/menu-utils";
import type { MenuSelection } from "@/shared/types/api.types";
import ProductDetailSheet, {
  type ProductDraft,
} from "@/features/catalog/components/ProductDetailSheet";
import Receipt from "../printing/Receipt";
import { printKOT, kotTicketFromReceipt, kotTicketFromKOT } from "../printing/kot-markup";
import RefundModal from "../payments/RefundModal";
import CollectPaymentSheet, {
  billFromPricing,
  type BillFigures,
} from "../payments/CollectPaymentSheet";
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Search,
  Printer,
  Receipt as ReceiptIcon,
  Loader2,
  RotateCcw,
  UserPlus,
  Check,
  Play,
  PackageCheck,
  CreditCard,
  Plus,
  Minus,
  X,
  Ticket,
  PackageMinus,
  WifiOff,
  Utensils,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Percent,
  Trash2,
  Sparkles,
  Armchair,
} from "lucide-react";
import { safeUuid } from "@/shared/lib/utils";
import CustomItemSheet, { type CustomItemDraft } from "./CustomItemSheet";
import { markLocalBatch } from "../voice/coordinator";
import CustomerSearchModal from "./CustomerSearchModal";
import MinusStockModal from "./MinusStockModal";
import ChangeTableDialog from "../tables/ChangeTableDialog";
import { paymentMethodLabel } from "@/shared/lib/payment-methods";
import { toast } from "sonner";
import { offlineOrders, cachedServerOrders, type OfflineOrder } from "../offline/db";
import { enqueueMutation } from "../offline/sync";
import { useOnlineStatus, useSyncRevision } from "../offline/hooks";
import {
  billFromOfflineOrder,
  kotFromOrder,
  offlineOrderPaid,
  orderNumber,
  receiptFromOrder,
} from "../offline/documents";
import { isOnline as serverReachable } from "@/shared/lib/connectivity";
import { hasStaffPermission } from "@/shared/lib/staff-session";
import { subscribePosRealtime } from "../realtime";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-warning/10 text-warning",
  confirmed: "bg-info/10 text-info",
  preparing: "bg-warning/10 text-warning",
  ready: "bg-success/10 text-success",
  served: "bg-success/10 text-success",
  completed: "bg-muted text-muted-foreground",
  cancelled: "bg-destructive/10 text-destructive",
};

const NEEDS_CONNECTION = "Needs a connection — not available offline";

const ORDER_PAGE_SIZE = 20;
const ORDER_SEARCH_DEBOUNCE_MS = 350;

/**
 * Billing-oriented quick filters. Each maps to the server's `status` /
 * `payment_status` list params (comma-separated, matches `__in`), and is also
 * applied client-side so orders still waiting on this device filter the same
 * way while offline.
 */
type OrderFilter = "all" | "unpaid" | "paid" | "active" | "cancelled";

const ORDER_FILTERS: Array<{
  key: OrderFilter;
  label: string;
  status?: string;
  paymentStatus?: string;
}> = [
  { key: "all", label: "All" },
  { key: "unpaid", label: "Unpaid", paymentStatus: "unpaid,partially_paid" },
  { key: "paid", label: "Paid", paymentStatus: "paid" },
  { key: "active", label: "Active", status: "pending,confirmed,preparing,ready" },
  { key: "cancelled", label: "Cancelled", status: "cancelled" },
];

const ACTIVE_STATUSES = ["pending", "confirmed", "preparing", "ready"];

function matchesOrderFilter(order: PosOrder, filter: OrderFilter): boolean {
  switch (filter) {
    case "unpaid":
      return ["unpaid", "partially_paid"].includes(order.payment_status);
    case "paid":
      return order.payment_status === "paid";
    case "active":
      return ACTIVE_STATUSES.includes(order.status);
    case "cancelled":
      return order.status === "cancelled";
    default:
      return true;
  }
}

/**
 * An order that so far exists only on this device. Once it has synced it comes
 * back from the server with a real id (and still `source: "pos_offline"`), and
 * is then an ordinary server order.
 */
function isLocalOrder(order: PosOrder) {
  return order.source === "pos_offline" && order.id <= 0;
}

function pageList(page: number, totalPages: number): Array<number | "…"> {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const out: Array<number | "…"> = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  if (start > 2) out.push("…");
  for (let n = start; n <= end; n++) out.push(n);
  if (end < totalPages - 1) out.push("…");
  return [...out, totalPages];
}

// Payment can still be collected unless the order is already settled or void.
function canCollectPayment(order: PosOrder) {
  return (
    !["paid", "refunded"].includes(order.payment_status) &&
    !["cancelled", "refunded"].includes(order.status)
  );
}

/**
 * Appending to the bill requires both a workable workflow status *and* an
 * uncollected balance. Once a tender is recorded the collected total is fixed,
 * so new lines would under-charge the customer and desync the recorded payment;
 * the server rejects this too, so the button must not offer it. Refunds go
 * through RefundModal instead of reopening a settled order.
 */
function canAddItems(order: PosOrder) {
  return (
    ["pending", "confirmed", "preparing"].includes(order.status) &&
    !["paid", "partially_paid", "refunded"].includes(order.payment_status) &&
    order.status !== "cancelled"
  );
}

/**
 * The bill is still open: items can be reduced and a discount given. Both stop
 * once any money is taken, exactly as the server enforces.
 */
function canChangeBill(order: PosOrder) {
  return canAddItems(order) || (order.status === "ready" && order.payment_status === "unpaid");
}

/** An open dine-in bill can be moved; a settled or closed one is fixed. */
function canMoveTable(order: PosOrder) {
  return (
    Boolean(order.table_id) &&
    ["dine_in", "dine-in"].includes(order.fulfillment_type?.toLowerCase()) &&
    ["pending", "confirmed", "preparing", "ready"].includes(order.status) &&
    !["paid", "refunded"].includes(order.payment_status)
  );
}

function getOrderDetailTableDisplay(order: PosOrder): string | null {
  const name = order.table_name_snapshot?.trim();
  const num = order.table_number_snapshot;
  if (name && num != null) {
    if (name.toLowerCase().includes(String(num))) {
      return name;
    }
    return `${name} (Table ${num})`;
  }
  if (name) return name;
  if (num != null) return `Table ${num}`;
  if (order.table_id != null) return `Table ${order.table_id}`;
  return null;
}

function offlineOrderToPosOrder(off: OfflineOrder): PosOrder {
  return {
    id: off.server_order_id && off.server_order_id > 0 ? off.server_order_id : -1,
    uuid: off.id,
    customer: off.customer_id ?? null,
    customer_name: off.customer_id ? `Customer #${off.customer_id}` : "Walk-in Guest",
    merchant: off.merchant_id,
    merchant_id: off.merchant_id,
    merchant_name: off.kot?.merchantName || "Zentro",
    status: off.order_status || "confirmed",
    order_type: "dine_in",
    source: "pos_offline",
    fulfillment_type: off.fulfillment_type || "takeaway",
    subtotal: off.bill?.subtotal ?? String(off.total),
    discount_type: "none",
    discount_value: "0.00",
    discount_amount: off.bill?.discount_amount ?? "0.00",
    tax_amount: off.bill?.tax_amount ?? "0.00",
    tax_breakdown: off.bill?.tax_breakdown ?? [],
    service_charge: off.bill?.service_charge ?? "0.00",
    total_amount: String(off.total),
    points_earned: 0,
    payment_status: offlineOrderPaid(off) ? "paid" : "unpaid",
    payment_method: off.bill?.payment_method || "cash",
    notes: off.notes || "",
    items: (off.cart_snapshot || []).map((item, idx) => ({
      id: idx + 1,
      menu_item: off.items?.[idx]?.menu_item_id ?? null,
      name: item.name,
      price: String(item.price),
      quantity: item.quantity,
      subtotal: String(item.subtotal),
    })),
    cancellation_reason: "",
    cancelled_by: "",
    kot_number: null,
    table_id: off.table_id ?? null,
    table_name_snapshot: off.kot?.tableName || (off.table_id ? `Table ${off.table_id}` : ""),
    table_number_snapshot: off.kot?.tableNumber ?? null,
    processed_by_worker: off.worker_id,
    worker_name: off.kot?.workerName || "Staff",
    version: 1,
    created_at: off.created_at,
    updated_at: off.created_at,
  };
}

export default function OrderDetailScreen({
  orderId,
  onBack,
}: {
  orderId: number;
  onBack: () => void;
}) {
  const [orders, setOrders] = useState<PosOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<PosOrder | null>(null);
  const [search, setSearch] = useState("");
  const [serverSearch, setServerSearch] = useState("");
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // Collect Payment opened straight from a collapsed row in the list.
  const [listCollectOrder, setListCollectOrder] = useState<PosOrder | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [receiptData, setReceiptData] = useState<PosReceiptData | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);
  const [showRefund, setShowRefund] = useState(false);
  const [showCollectPayment, setShowCollectPayment] = useState(false);
  const [showCustomerSearch, setShowCustomerSearch] = useState(false);
  const [showAddItems, setShowAddItems] = useState(false);
  const [showChangeTable, setShowChangeTable] = useState(false);
  const [showMinusStock, setShowMinusStock] = useState(false);
  const [selectedMinusItem, setSelectedMinusItem] = useState<{
    name: string;
    menu_item_id?: number | null;
    quantity?: number;
  } | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  // Why the server refused an order taken on this device, by its local id.
  const [syncErrors, setSyncErrors] = useState<Record<string, string>>({});
  const isOffline = !useOnlineStatus();
  const syncRevision = useSyncRevision();
  const currentWorker = usePosStore((s) => s.currentWorker);
  const device = usePosStore((s) => s.device);
  const merchant = usePosStore((s) => s.merchant);
  const posSettings = usePosStore((s) => s.posSettings);
  const merchantLogoUrl = usePosStore((s) => s.merchant?.logo_url);
  const currencySymbol = posSettings?.currency_symbol || "Rs";
  const canEditOrders = hasStaffPermission("orders.edit");
  const canCancelOrders = hasStaffPermission("orders.cancel");
  const canTakePayments = hasStaffPermission("payments.take");
  const canRefund = hasStaffPermission("payments.refund");
  const canDiscount =
    Boolean(posSettings?.discounts_enabled) && hasStaffPermission("discounts.apply");
  const [showDiscount, setShowDiscount] = useState(false);
  const [changingItemId, setChangingItemId] = useState<number | null>(null);

  /** Put the server's new bill figures on the open order and in the list. */
  function applyBill(uuid: string, bill: Partial<PosOrder> | BillFigures) {
    setSelectedOrder((prev) => (prev?.uuid === uuid ? { ...prev, ...bill } : prev));
    setOrders((prev) => prev.map((o) => (o.uuid === uuid ? { ...o, ...bill } : o)));
  }

  /** Lower an item's quantity by one on a sent order (the last unit removes the line). */
  async function reduceItem(order: PosOrder, item: PosOrder["items"][number]) {
    const next = item.quantity - 1;
    if (next === 0) {
      if (order.items.length <= 1) {
        toast.error("This is the only item. Cancel the order instead.");
        return;
      }
      if (!window.confirm(`Remove ${item.name} from this order?`)) return;
    }
    setChangingItemId(item.id);
    try {
      const updated = await posUpdateOrderItem({
        order_id: order.uuid,
        item_id: item.id,
        quantity: next,
        worker_id: currentWorker?.id,
      });
      applyBill(order.uuid, updated);
      toast.success(next === 0 ? `${item.name} removed` : `${item.name} changed to ${next}`);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error && err.message ? err.message : "The order could not be changed.",
      );
    } finally {
      setChangingItemId(null);
    }
  }

  // Debounce the type-ahead: search is pushed to the server while online, so
  // the loaded page only changes after a short pause.
  useEffect(() => {
    const t = setTimeout(() => {
      setServerSearch(search.trim());
      setPage(1);
    }, ORDER_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [search]);

  // Reload when the connection changes, a sync pass finishes, the page changes
  // or the (debounced) search phrase / quick filter changes.
  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOffline, syncRevision, page, serverSearch, filter]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribePosRealtime((event) => {
      if (event.event !== "order.changed") return;
      if (
        event.data.merchant_id != null &&
        merchant?.id != null &&
        event.data.merchant_id !== merchant.id
      ) {
        return;
      }
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        void loadOrders(true);
      }, 250);
    });

    return () => {
      if (timer !== null) clearTimeout(timer);
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOffline, syncRevision, page, serverSearch, filter, merchant?.id]);

  async function loadOrders(silent = false): Promise<PosOrder[]> {
    if (!silent) setLoading(true);
    let serverList: PosOrder[] = [];
    const online = serverReachable();

    if (online) {
      try {
        const activeFilter = ORDER_FILTERS.find((f) => f.key === filter);
        const res = await posListOrdersPaged(
          page,
          ORDER_PAGE_SIZE,
          serverSearch,
          activeFilter?.status,
          activeFilter?.paymentStatus,
        );
        serverList = res.results;
        setTotalPages(Math.max(res.total_pages, 1));
        setTotalCount(res.count);
        // Fold each fetched page into the saved copy so a later offline search
        // still finds everything this till has already browsed.
        const byUuid = new Map<string, PosOrder>();
        for (const o of cachedServerOrders.get()) byUuid.set(o.uuid, o);
        for (const o of serverList) byUuid.set(o.uuid, o);
        const mergedCache = [...byUuid.values()].sort((a, b) =>
          (b.created_at ?? "").localeCompare(a.created_at ?? ""),
        );
        cachedServerOrders.save(mergedCache);
      } catch {
        serverList = cachedServerOrders.get();
        setTotalPages(1);
        setTotalCount(serverList.length);
      }
    } else {
      serverList = cachedServerOrders.get();
      setTotalPages(1);
      setTotalCount(serverList.length);
    }

    let merged = serverList;
    try {
      // A synced order is on the server (and in its list) under its own id,
      // so only the ones still waiting are shown from this device.
      const captured = await offlineOrders.getAll();
      const waiting = captured
        .filter((o) => o.status !== "synced")
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      const serverUuidOf = new Map(captured.map((o) => [o.id, o.server_order_uuid]));
      setSyncErrors(
        Object.fromEntries(
          waiting.filter((o) => o.status === "failed").map((o) => [o.id, o.sync_error || ""]),
        ),
      );

      merged = [
        ...waiting.map(offlineOrderToPosOrder).filter((o) => matchesOrderFilter(o, filter)),
        ...serverList,
      ];
      setOrders(merged);

      setSelectedOrder((prev) => {
        if (prev) {
          // An order open on screen while it syncs carries on as the server's copy.
          return (
            merged.find((o) => o.uuid === prev.uuid) ??
            merged.find((o) => o.uuid === serverUuidOf.get(prev.uuid)) ??
            prev
          );
        }
        return (orderId && merged.find((o) => o.id === orderId)) || null;
      });
    } catch {
      setOrders(serverList);
      if (serverList.length > 0 && !selectedOrder && orderId) {
        setSelectedOrder(serverList.find((o) => o.id === orderId) || null);
      }
    } finally {
      if (!silent) setLoading(false);
    }
    return merged;
  }

  /**
   * The bill and the kitchen ticket normally come from the server. Offline —
   * or for an order that only exists on this device — they are built here from
   * what is saved, so both can always be printed.
   */
  async function handleViewReceipt(order: PosOrder) {
    setLoadingReceipt(true);
    try {
      const local = isLocalOrder(order) ? await offlineOrders.get(order.uuid) : undefined;
      if (local) {
        setReceiptData(billFromOfflineOrder(local, merchant));
        return;
      }
      if (!serverReachable()) {
        setReceiptData(receiptFromOrder(order, merchant));
        return;
      }
      try {
        setReceiptData(await posReceiptData(String(order.uuid)));
      } catch (err: any) {
        if (!serverReachable()) setReceiptData(receiptFromOrder(order, merchant));
        else toast.error(err?.message || "Could not load the receipt.");
      }
    } catch {
      toast.error("Could not open the bill.");
    } finally {
      setLoadingReceipt(false);
    }
  }

  async function handlePrintKOT(order: PosOrder) {
    setLoadingReceipt(true);
    try {
      const local = isLocalOrder(order) ? await offlineOrders.get(order.uuid) : undefined;
      if (local?.kot) {
        printKOT({
          ...local.kot,
          merchantLogoUrl: merchantLogoUrl ?? null,
          kotNumber: local.kot.kotNumber ?? null,
          customerName: local.kot.customerName ?? null,
        });
        return;
      }
      if (local || !serverReachable()) {
        printKOT({
          ...kotFromOrder(order, merchant),
          merchantLogoUrl: merchantLogoUrl ?? null,
        });
        return;
      }
      try {
        const receipt = await posReceiptData(String(order.uuid));
        if (receipt.kots && receipt.kots.length > 0) {
          const latestKot = receipt.kots[receipt.kots.length - 1];
          printKOT(
            kotTicketFromKOT(latestKot, {
              id: order.id,
              merchant_name: receipt.merchant?.name,
              merchant_logo_url: merchantLogoUrl ?? null,
              worker_name: receipt.worker_name ?? undefined,
            }),
          );
        } else {
          const ticket = kotTicketFromReceipt(receipt);
          printKOT({
            ...ticket,
            merchantLogoUrl: merchantLogoUrl ?? null,
          });
        }
      } catch (err: any) {
        if (!serverReachable()) {
          printKOT({
            ...kotFromOrder(order, merchant),
            merchantLogoUrl: merchantLogoUrl ?? null,
          });
        } else toast.error(err?.message || "Could not load the KOT.");
      }
    } catch {
      toast.error("Could not print the KOT.");
    } finally {
      setLoadingReceipt(false);
    }
  }

  async function handleStatusChange(order: PosOrder, newStatus: string) {
    setStatusLoading(true);
    const local = isLocalOrder(order);

    /**
     * Record the change on this device and queue it for the server. An order
     * that has not synced yet is queued under its local id; the sync engine
     * sends it after the order itself and points it at the server's order.
     */
    const saveForLater = async () => {
      if (local) await offlineOrders.updateStatus(order.uuid, newStatus);
      else cachedServerOrders.updateStatus(order.uuid, newStatus);
      await enqueueMutation(
        "order_status",
        "/pos/order/status/",
        "POST",
        {
          order_id: order.uuid,
          status: newStatus,
          worker_id: currentWorker?.id,
          device_id: device?.id,
        },
        `status-${order.uuid}-${Date.now()}`,
      );
      setOrders((prev) =>
        prev.map((o) => (o.uuid === order.uuid ? { ...o, status: newStatus } : o)),
      );
      setSelectedOrder((prev) =>
        prev?.uuid === order.uuid ? { ...prev, status: newStatus } : prev,
      );
      toast.success(`Order marked as ${newStatus} (Saved offline)`);
    };

    try {
      if (local || !serverReachable()) {
        try {
          await saveForLater();
        } catch (err: any) {
          toast.error("Failed to update status offline: " + (err?.message || "Unknown error"));
        }
        return;
      }

      try {
        const updatedOrder = await posUpdateOrderStatus(
          String(order.uuid),
          newStatus,
          currentWorker?.id,
          device?.id,
        );
        setOrders((prev) =>
          prev.map((o) => (o.uuid === order.uuid ? { ...o, ...updatedOrder } : o)),
        );
        setSelectedOrder((prev) =>
          prev?.uuid === order.uuid ? { ...prev, ...updatedOrder } : prev,
        );
        cachedServerOrders.updateStatus(order.uuid, newStatus);
        toast.success(`Order marked as ${newStatus}`);
      } catch (err: any) {
        if (!serverReachable()) {
          try {
            await saveForLater();
          } catch {
            toast.error("Network failed and could not save offline.");
          }
        } else {
          toast.error(err?.message || "Failed to update order status.");
        }
      }
    } finally {
      setStatusLoading(false);
    }
  }

  function getNextActions(status: string): Array<{
    label: string;
    next: string;
    color: string;
    icon: React.ComponentType<{ className?: string }>;
  }> {
    switch (status) {
      case "pending":
        return [
          {
            label: "Confirm Order",
            next: "confirmed",
            color: "bg-primary text-primary-foreground hover:bg-primary-hover",
            icon: Check,
          },
        ];
      case "confirmed":
        return [
          {
            label: "Start Preparing",
            next: "preparing",
            color: "bg-warning text-primary-foreground hover:opacity-90",
            icon: Play,
          },
          {
            label: "Ready",
            next: "ready",
            color: "bg-primary text-primary-foreground hover:bg-primary-hover",
            icon: PackageCheck,
          },
        ];
      case "preparing":
        return [
          {
            label: "Mark Ready",
            next: "ready",
            color: "bg-primary text-primary-foreground hover:bg-primary-hover",
            icon: PackageCheck,
          },
        ];
      case "ready":
        return [
          {
            label: "Complete Order",
            next: "completed",
            color: "bg-primary text-primary-foreground hover:bg-primary-hover",
            icon: CheckCircle2,
          },
        ];
      default:
        return [];
    }
  }

  // ── Receipt view ──
  if (receiptData) {
    return (
      <div className="mx-auto max-w-2xl p-4 lg:p-6">
        <button
          onClick={() => setReceiptData(null)}
          className="mb-2 flex min-h-[44px] items-center gap-2 rounded-lg text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to orders
        </button>
        <div className="flex justify-center">
          <Receipt data={receiptData} showPrintButton={true} currencySymbol={currencySymbol} />
        </div>
      </div>
    );
  }

  // ── Single order detail view ──
  if (selectedOrder) {
    const order = selectedOrder;
    const tableDisplay = getOrderDetailTableDisplay(order);
    return (
      <div className="mx-auto max-w-2xl p-4 lg:p-6">
        <button
          onClick={() => setSelectedOrder(null)}
          className="mb-4 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to orders
        </button>

        <div className="rounded-2xl border border-border bg-card p-6">
          {/* Header */}
          <div className="mb-4 flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="numeric text-2xl font-extrabold tracking-tight text-foreground">
                  Order {orderNumber(order)}
                </h2>
                {tableDisplay && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                    <Utensils className="h-3.5 w-3.5" />
                    {tableDisplay}
                  </span>
                )}
                {isLocalOrder(order) &&
                  (order.uuid in syncErrors ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-bold text-destructive">
                      Sync failed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-600 dark:text-amber-400">
                      ⚡ Offline / Pending Sync
                    </span>
                  ))}
                {order.kot_number && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-ember-soft px-2.5 py-0.5 text-xs font-extrabold text-ember">
                    <Ticket className="h-3 w-3" />
                    KOT #{String(order.kot_number).padStart(3, "0")}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {new Date(order.created_at).toLocaleString("en-MY")}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                STATUS_COLORS[order.status] ?? "bg-muted text-muted-foreground"
              }`}
            >
              {order.status.toUpperCase()}
            </span>
          </div>

          {isLocalOrder(order) && order.uuid in syncErrors && (
            <div className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              <p className="font-semibold">The server did not accept this order.</p>
              {syncErrors[order.uuid] && <p className="mt-0.5">{syncErrors[order.uuid]}</p>}
              <p className="mt-0.5">
                It is still saved on this device. Use Retry in the sync bar once the problem is
                fixed, or re-enter the order.
              </p>
            </div>
          )}

          {/* Info grid */}
          <div className="mb-4 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="text-xs uppercase text-muted-foreground">Type</p>
              <p className="font-medium capitalize">{order.fulfillment_type.replace(/_/g, " ")}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="text-xs uppercase text-muted-foreground">Source</p>
              <p className="font-medium capitalize">{order.source}</p>
            </div>
            {order.customer_name && (
              <div className="rounded-xl bg-muted/50 p-3">
                <p className="text-xs uppercase text-muted-foreground">Customer</p>
                <p className="font-medium">{order.customer_name}</p>
              </div>
            )}
            {tableDisplay && (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3">
                <p className="text-xs uppercase font-bold text-amber-700 dark:text-amber-400">
                  Table
                </p>
                <p className="font-bold text-foreground">{tableDisplay}</p>
              </div>
            )}
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="text-xs uppercase text-muted-foreground">Payment</p>
              <p className="font-medium capitalize">{order.payment_status}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="text-xs uppercase text-muted-foreground">Method</p>
              <p className="font-medium">{paymentMethodLabel(order.payment_method)}</p>
            </div>
          </div>

          {/* Items */}
          <div className="mb-4">
            <h3 className="mb-2 text-xs font-bold uppercase text-muted-foreground">Items</h3>
            <div className="divide-y divide-border rounded-xl border border-border">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {item.name}
                      {item.is_complimentary && (
                        <span className="ml-2 rounded-full bg-success/10 px-2 py-0.5 text-xs font-bold text-success">
                          FREE
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.is_complimentary
                        ? `${item.quantity} x free · normally ${formatCurrency(Number(item.complimentary_value ?? 0), currencySymbol)}`
                        : `${item.quantity} x ${formatCurrency(Number(item.price), currencySymbol)}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-3">
                    {canChangeBill(order) &&
                      !isLocalOrder(order) &&
                      !item.is_promotion_reward &&
                      (item.quantity > 1 ? canEditOrders : canCancelOrders) && (
                        <div className="flex items-center rounded-xl border border-border bg-card">
                          <button
                            type="button"
                            onClick={() => reduceItem(order, item)}
                            disabled={isOffline || changingItemId !== null}
                            title={
                              isOffline
                                ? NEEDS_CONNECTION
                                : item.quantity > 1
                                  ? "Decrease quantity"
                                  : "Remove item"
                            }
                            aria-label={
                              item.quantity > 1
                                ? `Decrease ${item.name} quantity`
                                : `Remove ${item.name}`
                            }
                            className="grid h-10 w-10 place-items-center rounded-l-xl text-muted-foreground transition-colors hover:bg-mist hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {changingItemId === item.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : item.quantity > 1 ? (
                              <Minus className="h-4 w-4" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </button>
                          <span className="w-9 pr-2 text-center text-sm font-semibold text-foreground">
                            {item.quantity}
                          </span>
                        </div>
                      )}
                    <p className="text-sm font-bold text-ink">
                      {item.is_complimentary
                        ? "Free"
                        : formatCurrency(Number(item.subtotal), currencySymbol)}
                    </p>
                    {["dine_in", "dine-in"].includes(order.fulfillment_type?.toLowerCase()) &&
                      order.status !== "cancelled" &&
                      !isLocalOrder(order) && (
                        <button
                          type="button"
                          disabled={isOffline}
                          onClick={() => {
                            setSelectedMinusItem({
                              name: item.name,
                              menu_item_id: (item as any).menu_item_id ?? null,
                              quantity: item.quantity,
                            });
                            setShowMinusStock(true);
                          }}
                          title={isOffline ? NEEDS_CONNECTION : "Minus stock for this item"}
                          className="flex items-center gap-1 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/20 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <PackageMinus className="h-3.5 w-3.5" />
                          <span>Minus Stock</span>
                        </button>
                      )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Totals */}
          <div className="space-y-1.5 border-t border-border pt-4 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{formatCurrency(Number(order.subtotal), currencySymbol)}</span>
            </div>
            {Number(order.discount_amount) > 0 && (
              <div className="flex justify-between text-success">
                <span>Discount</span>
                <span>-{formatCurrency(Number(order.discount_amount), currencySymbol)}</span>
              </div>
            )}
            {(order.tax_breakdown ?? []).length > 0
              ? (order.tax_breakdown ?? []).map((tax, i) => (
                  <div key={i} className="flex justify-between text-muted-foreground">
                    <span>
                      {tax.name} ({Number(tax.rate)}%)
                    </span>
                    <span>{formatCurrency(Number(tax.amount), currencySymbol)}</span>
                  </div>
                ))
              : Number(order.tax_amount) > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Tax</span>
                    <span>{formatCurrency(Number(order.tax_amount), currencySymbol)}</span>
                  </div>
                )}
            <div className="flex justify-between border-t border-border pt-1.5 font-bold text-foreground">
              <span>Total</span>
              <span>{formatCurrency(Number(order.total_amount), currencySymbol)}</span>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6 space-y-3">
            {/* Add Items button, only while the bill is still open and unpaid.
                The server prices the added lines, so it needs a connection and
                an order the server already has. */}
            {canAddItems(order) && canEditOrders && !isLocalOrder(order) && (
              <button
                onClick={() => setShowAddItems(true)}
                disabled={isOffline}
                title={isOffline ? NEEDS_CONNECTION : undefined}
                className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-ink/30 py-2.5 text-sm font-bold text-ink hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
                Add Items to This Order
              </button>
            )}

            {canMoveTable(order) && canEditOrders && !isLocalOrder(order) && (
              <button
                type="button"
                onClick={() => setShowChangeTable(true)}
                disabled={isOffline}
                title={isOffline ? NEEDS_CONNECTION : "Move this bill to a free table"}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 py-2.5 text-sm font-bold text-amber-700 transition-colors hover:bg-amber-500/15 disabled:cursor-not-allowed disabled:opacity-40 dark:text-amber-400"
              >
                <Armchair className="h-4 w-4" />
                Change Table
              </button>
            )}

            {/* Minus Stock button for Dine-In orders */}
            {["dine_in", "dine-in"].includes(order.fulfillment_type?.toLowerCase()) &&
              order.status !== "cancelled" &&
              !isLocalOrder(order) && (
                <button
                  type="button"
                  disabled={isOffline}
                  title={isOffline ? NEEDS_CONNECTION : undefined}
                  onClick={() => {
                    setSelectedMinusItem(null);
                    setShowMinusStock(true);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 py-3 text-sm font-bold text-destructive transition-colors hover:bg-destructive/20 shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <PackageMinus className="h-4 w-4" />
                  Minus Stock
                </button>
              )}

            {/* Status transition buttons */}
            {canEditOrders && getNextActions(order.status).length > 0 && (
              <div className="flex gap-2">
                {getNextActions(order.status).map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.next}
                      onClick={() => handleStatusChange(order, action.next)}
                      disabled={statusLoading}
                      className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-colors ${action.color}`}
                    >
                      {statusLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Icon className="h-4 w-4" />
                      )}
                      {action.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* A discount can still be given after the order is sent and the bill
                printed, until the payment is taken. */}
            {canChangeBill(order) && canDiscount && !isLocalOrder(order) && (
              <button
                type="button"
                onClick={() => setShowDiscount(true)}
                disabled={isOffline}
                title={isOffline ? NEEDS_CONNECTION : undefined}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-border py-2.5 text-sm font-bold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Percent className="h-4 w-4" />
                {Number(order.discount_amount) > 0 ? "Edit Discount" : "Apply Discount"}
              </button>
            )}

            {/* Pay button for unpaid orders */}
            {canCollectPayment(order) && canTakePayments && (
              <button
                onClick={() => setShowCollectPayment(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground hover:bg-primary-hover"
              >
                <CreditCard className="h-4 w-4" />
                Collect Payment — {formatCurrency(Number(order.total_amount), currencySymbol)}
              </button>
            )}

            <div className="flex gap-3">
              {Boolean(order.kot_number || isLocalOrder(order) || (order as any).kots?.length) && (
                <button
                  onClick={() => handlePrintKOT(order)}
                  disabled={loadingReceipt}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-ink/20 py-2.5 text-sm font-medium text-ink hover:bg-ink/5 disabled:opacity-50"
                >
                  {loadingReceipt ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Ticket className="h-4 w-4" />
                  )}
                  Print KOT
                </button>
              )}
              <button
                onClick={() => handleViewReceipt(order)}
                disabled={loadingReceipt}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-border py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted"
              >
                {loadingReceipt ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ReceiptIcon className="h-4 w-4" />
                )}
                {order.payment_status === "paid" ? "View Receipt" : "View Bill"}
              </button>
              {order.payment_status === "paid" && !isLocalOrder(order) && canRefund && (
                <button
                  onClick={() => setShowRefund(true)}
                  disabled={isOffline}
                  title={isOffline ? NEEDS_CONNECTION : undefined}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-destructive/30 py-3 text-sm font-medium text-destructive hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RotateCcw className="h-4 w-4" />
                  Refund
                </button>
              )}
              {!["cancelled", "completed", "refunded"].includes(order.status) &&
                canCancelOrders && (
                  <button
                    onClick={() => {
                      if (window.confirm("Are you sure you want to cancel this order?")) {
                        handleStatusChange(order, "cancelled");
                      }
                    }}
                    disabled={statusLoading || isOffline}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-destructive/30 py-3 text-sm font-medium text-destructive hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <XCircle className="h-4 w-4" />
                    Cancel Order
                  </button>
                )}
            </div>
          </div>
        </div>

        {/* Refund Modal */}
        {showRefund && (
          <RefundModal
            order={order}
            onClose={() => setShowRefund(false)}
            onRefunded={() => {
              setShowRefund(false);
              loadOrders();
            }}
          />
        )}

        {/* Collect Payment Sheet */}
        {showCollectPayment && (
          <CollectPaymentSheet
            order={order}
            onClose={() => setShowCollectPayment(false)}
            onBillChanged={(bill) => applyBill(order.uuid, bill)}
            onPaid={(update) => {
              setShowCollectPayment(false);
              // Apply the server-reported payment state right away so the
              // Collect Payment button disappears, then refresh everything.
              if (update) {
                setSelectedOrder((prev) =>
                  prev?.uuid === order.uuid ? { ...prev, ...update } : prev,
                );
                setOrders((prev) =>
                  prev.map((o) => (o.uuid === order.uuid ? { ...o, ...update } : o)),
                );
              }
              loadOrders();
            }}
          />
        )}

        {showDiscount && (
          <DiscountModal
            open
            order={{
              uuid: order.uuid,
              subtotal: Number(order.subtotal),
              hasDiscount: Number(order.discount_amount) > 0,
            }}
            items={order.items.map((item) => ({
              key: String(item.id),
              name: item.name,
              quantity: item.quantity,
              amount: Number(item.subtotal),
              excluded: item.is_complimentary,
            }))}
            onClose={() => setShowDiscount(false)}
            onApplied={(pricing) => {
              if (!pricing) return;
              applyBill(order.uuid, billFromPricing(pricing, order));
              toast.success("Bill updated");
            }}
          />
        )}

        {/* Customer Search Modal */}
        {showCustomerSearch && (
          <CustomerSearchModal
            onSelect={(customer) => {
              setShowCustomerSearch(false);
            }}
            onClose={() => setShowCustomerSearch(false)}
          />
        )}

        {/* Add Items Modal. Re-checked here because the order can be settled by
            another till (or this one) while the modal is open. */}
        {showAddItems && selectedOrder && canAddItems(selectedOrder) && (
          <AddItemsModal
            order={selectedOrder}
            onAdded={async () => {
              setShowAddItems(false);
              // Reloads the current page; selectedOrder is re-resolved from the
              // fresh list by loadOrders.
              await loadOrders();
            }}
            onClose={() => setShowAddItems(false)}
          />
        )}

        {/* Minus Stock Modal */}
        {showMinusStock && selectedOrder && (
          <MinusStockModal
            open={showMinusStock}
            onClose={() => {
              setShowMinusStock(false);
              setSelectedMinusItem(null);
            }}
            orderId={selectedOrder.id}
            tableName={selectedOrder.table_name_snapshot}
            initialItem={selectedMinusItem}
            orderItems={selectedOrder.items.map((item) => ({
              name: item.name,
              menu_item_id: (item as any).menu_item_id ?? null,
              quantity: item.quantity,
            }))}
            onStockDeducted={() => {
              loadOrders();
            }}
          />
        )}

        {showChangeTable && (
          <ChangeTableDialog
            open={showChangeTable}
            order={order}
            onClose={() => setShowChangeTable(false)}
            onMoved={(updated) => {
              applyBill(order.uuid, updated);
              void loadOrders();
            }}
          />
        )}
      </div>
    );
  }

  // ── Orders list ──
  const visibleOrders = orders.filter((o) => {
    if (!matchesOrderFilter(o, filter)) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      String(o.id).includes(q) ||
      (o.uuid ?? "").toLowerCase().includes(q) ||
      (o.customer_name ?? "").toLowerCase().includes(q) ||
      (o.customer_phone ?? "").toLowerCase().includes(q) ||
      (o.table_name_snapshot ?? "").toLowerCase().includes(q) ||
      String(o.table_number_snapshot ?? "").includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-[2rem]">
            Orders
          </h1>
          {isOffline && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-600 dark:text-amber-400 border border-amber-500/30">
              <WifiOff className="h-3.5 w-3.5" />
              Offline Mode
            </span>
          )}
        </div>
        <button
          onClick={() => void loadOrders()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-bold text-foreground hover:bg-muted"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {isOffline && (
        <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
          <WifiOff className="h-4 w-4 shrink-0 text-amber-500" />
          <span>
            Operating offline. Orders created or updated locally will auto-sync when connection is
            restored.
          </span>
        </div>
      )}

      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search order #, customer, phone or table…"
          aria-label="Search orders"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-h-[46px] w-full rounded-lg border border-border bg-card py-2 pl-10 pr-4 text-base placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary/50"
        />
      </div>

      {/* Quick filters — finding the bill to settle in a long list. */}
      <div role="group" aria-label="Order filters" className="mb-4 flex flex-wrap gap-1.5">
        {ORDER_FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setFilter(f.key);
                setPage(1);
              }}
              aria-pressed={active}
              className={`min-h-[44px] rounded-lg border px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {visibleOrders.length === 0 ? (
        <div
          role="status"
          className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card p-4 text-center"
        >
          {loading ? (
            <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" />
          ) : (
            <Clock className="size-5 text-muted-foreground" aria-hidden="true" />
          )}
          <p className="text-sm font-bold text-foreground">
            {loading ? "Loading orders…" : "No orders found"}
          </p>
          {!loading && (filter !== "all" || search) && (
            <p className="text-xs text-muted-foreground">Try another search or filter.</p>
          )}
        </div>
      ) : (
        <section
          aria-label="Order results"
          className="overflow-hidden rounded-xl border border-border bg-card"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/65 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
            <h2>
              Order <span className="numeric ml-1">· {visibleOrders.length} shown</span>
            </h2>
            <span className="mr-6">Total</span>
          </div>
          <div className="divide-y divide-border">
            {visibleOrders.map((order) => {
              const isOfflineOrder = isLocalOrder(order);
              const syncFailed = isOfflineOrder && order.uuid in syncErrors;
              const tableDisplay = getOrderDetailTableDisplay(order);
              const rowKey = order.uuid || String(order.id);
              const isExpanded = expandedId === rowKey;
              return (
                <div key={rowKey} className={isExpanded ? "bg-muted/25" : undefined}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : rowKey)}
                    aria-expanded={isExpanded}
                    className="w-full px-4 py-3.5 text-left hover:bg-muted/35 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="numeric mr-1 text-base font-extrabold text-foreground">
                            {orderNumber(order)}
                          </span>
                          {tableDisplay && (
                            <span className="inline-flex items-center gap-1.5 rounded-md bg-secondary px-2 py-0.5 text-xs font-bold text-secondary-foreground">
                              <Utensils className="h-3.5 w-3.5" />
                              {tableDisplay}
                            </span>
                          )}
                          {isOfflineOrder &&
                            (syncFailed ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-bold text-destructive">
                                Sync failed
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-600 dark:text-amber-400">
                                Pending sync
                              </span>
                            ))}
                          {order.kot_number && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                              <Ticket className="h-2.5 w-2.5" />
                              KOT {String(order.kot_number).padStart(3, "0")}
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                              STATUS_COLORS[order.status] ?? "bg-muted text-muted-foreground"
                            }`}
                          >
                            {order.status.toUpperCase()}
                          </span>
                          {canCollectPayment(order) && (
                            <span className="rounded-full bg-warning/10 px-2 py-0.5 text-xs font-bold text-warning">
                              {order.payment_status === "partially_paid" ? "PART PAID" : "UNPAID"}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {order.customer_name || "Walk-in"}
                          {order.customer_phone ? ` · ${order.customer_phone}` : ""} ·{" "}
                          {order.items.length} {order.items.length === 1 ? "item" : "items"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-right">
                          <span className="numeric block text-sm font-extrabold text-foreground">
                            {formatCurrency(Number(order.total_amount), currencySymbol)}
                          </span>
                          <span className="numeric mt-0.5 block text-xs text-muted-foreground">
                            {new Date(order.created_at).toLocaleTimeString("en-MY", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </span>
                        <ChevronDown
                          className={`size-4 shrink-0 text-muted-foreground transition-transform ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-border bg-card px-4 pt-3 pb-4">
                      {/* Info grid */}
                      <div className="mb-3 grid grid-cols-2 gap-2 text-sm">
                        <div className="rounded-lg bg-muted/55 p-2.5">
                          <p className="text-xs uppercase text-muted-foreground">Type</p>
                          <p className="font-medium capitalize">
                            {order.fulfillment_type.replace(/_/g, " ")}
                          </p>
                        </div>
                        <div className="rounded-lg bg-muted/55 p-2.5">
                          <p className="text-xs uppercase text-muted-foreground">Payment</p>
                          <p className="font-medium capitalize">{order.payment_status}</p>
                        </div>
                        <div className="rounded-lg bg-muted/55 p-2.5">
                          <p className="text-xs uppercase text-muted-foreground">Customer</p>
                          <p className="font-medium truncate">{order.customer_name || "Walk-in"}</p>
                          {order.customer_phone && (
                            <p className="text-xs text-muted-foreground">{order.customer_phone}</p>
                          )}
                        </div>
                        <div className="rounded-lg bg-muted/55 p-2.5">
                          <p className="text-xs uppercase text-muted-foreground">Method</p>
                          <p className="font-medium">{paymentMethodLabel(order.payment_method)}</p>
                        </div>
                      </div>

                      {/* Items */}
                      <div className="mb-3 divide-y divide-border rounded-xl border border-border">
                        {order.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-foreground">
                                {item.name}
                                {item.is_complimentary && (
                                  <span className="ml-2 rounded-full bg-success/10 px-2 py-0.5 text-xs font-bold text-success">
                                    FREE
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {item.quantity} x{" "}
                                {formatCurrency(Number(item.price), currencySymbol)}
                              </p>
                            </div>
                            <p className="text-sm font-bold text-ink">
                              {item.is_complimentary
                                ? "Free"
                                : formatCurrency(Number(item.subtotal), currencySymbol)}
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* Totals */}
                      <div className="mb-3 space-y-1 border-t border-border pt-3 text-sm">
                        <div className="flex justify-between text-muted-foreground">
                          <span>Subtotal</span>
                          <span>{formatCurrency(Number(order.subtotal), currencySymbol)}</span>
                        </div>
                        {Number(order.discount_amount) > 0 && (
                          <div className="flex justify-between text-success">
                            <span>Discount</span>
                            <span>
                              -{formatCurrency(Number(order.discount_amount), currencySymbol)}
                            </span>
                          </div>
                        )}
                        {Number(order.tax_amount) > 0 && (
                          <div className="flex justify-between text-muted-foreground">
                            <span>Tax</span>
                            <span>{formatCurrency(Number(order.tax_amount), currencySymbol)}</span>
                          </div>
                        )}
                        <div className="flex justify-between font-bold text-foreground">
                          <span>Total</span>
                          <span>{formatCurrency(Number(order.total_amount), currencySymbol)}</span>
                        </div>
                      </div>

                      {/* Quick actions — the common billing path without leaving the list. */}
                      <div className="flex flex-wrap gap-2">
                        {canCollectPayment(order) && canTakePayments && (
                          <button
                            type="button"
                            onClick={() => setListCollectOrder(order)}
                            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary-hover"
                          >
                            <CreditCard className="h-4 w-4" />
                            Collect Payment
                          </button>
                        )}
                        {Boolean(order.kot_number || isOfflineOrder || order.kots?.length) && (
                          <button
                            type="button"
                            onClick={() => handlePrintKOT(order)}
                            disabled={loadingReceipt}
                            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-primary/20 px-3 py-2.5 text-sm font-semibold text-primary hover:bg-primary/5 disabled:opacity-50"
                          >
                            {loadingReceipt ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Ticket className="h-4 w-4" />
                            )}
                            Print KOT
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleViewReceipt(order)}
                          disabled={loadingReceipt}
                          className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted disabled:opacity-50"
                        >
                          {loadingReceipt ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <ReceiptIcon className="h-4 w-4" />
                          )}
                          {order.payment_status === "paid" ? "View Receipt" : "View Bill"}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-primary/30 py-2.5 text-sm font-bold text-primary hover:bg-primary/5"
                      >
                        Open full details
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {listCollectOrder && (
        <CollectPaymentSheet
          order={listCollectOrder}
          onClose={() => setListCollectOrder(null)}
          onBillChanged={(bill) => applyBill(listCollectOrder.uuid, bill)}
          onPaid={(update) => {
            const uuid = listCollectOrder.uuid;
            setListCollectOrder(null);
            if (update) {
              setOrders((prev) => prev.map((o) => (o.uuid === uuid ? { ...o, ...update } : o)));
            }
            loadOrders();
          }}
        />
      )}

      {!isOffline && totalPages > 1 && (
        <div className="mt-6 flex flex-col items-center gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              aria-label="Previous page"
              className="flex h-9 items-center gap-1 rounded-xl border border-border px-3 text-sm font-medium text-muted-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            {pageList(page, totalPages).map((n, i) =>
              n === "…" ? (
                <span key={`e${i}`} className="px-1 text-sm text-muted-foreground">
                  {"\u2026"}
                </span>
              ) : (
                <button
                  key={n}
                  onClick={() => setPage(n)}
                  aria-label={`Go to page ${n}`}
                  aria-current={n === page ? "page" : undefined}
                  className={`h-9 min-w-9 rounded-xl px-3 text-sm font-medium ${
                    n === page
                      ? "bg-primary text-primary-foreground"
                      : "border border-border text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {n}
                </button>
              ),
            )}
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              aria-label="Next page"
              className="flex h-9 items-center gap-1 rounded-xl border border-border px-3 text-sm font-medium text-muted-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            Page {page} of {totalPages} &middot; {totalCount}{" "}
            {totalCount === 1 ? "order" : "orders"}
          </p>
        </div>
      )}
    </div>
  );
}

// ── Add Items Modal ─────────────────────────────────────────────────────────
type AddToOrderLine = {
  key: string;
  /** Null for a custom (ad-hoc) line, which has a manual name and price. */
  item: MenuItem | null;
  /** Name for a custom line (there is no menu item to read it from). */
  name?: string;
  is_custom?: boolean;
  qty: number;
  unitPrice: number;
  selections: MenuSelection[];
  special_instructions: string;
};

/**
 * A product needs the detail sheet when it publishes any *active* option group.
 * Sending it straight through means the server rejects the unselected required
 * group ("choose one option for Big cup") and there is no picker to fix it with.
 */
function needsOptions(item: MenuItem): boolean {
  return (item.groups ?? []).some((g) => g.is_active !== false);
}

function AddItemsModal({
  order,
  onAdded,
  onClose,
}: {
  order: PosOrder;
  onAdded: () => void;
  onClose: () => void;
}) {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [cart, setCart] = useState<AddToOrderLine[]>([]);
  const [detailItem, setDetailItem] = useState<MenuItem | null>(null);
  const [search, setSearch] = useState("");
  const [showCustomSheet, setShowCustomSheet] = useState(false);
  const posSettings = usePosStore((s) => s.posSettings);
  const canAddCustom = hasStaffPermission("items.custom");
  const currencySymbol = posSettings?.currency_symbol || "Rs";

  useEffect(() => {
    async function load() {
      try {
        const items = await menuApi.forMerchant(String(order.merchant));
        setMenu(items.filter((i) => i.is_available));
      } catch {
        setError("Failed to load menu");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [order.merchant]);

  /** Append a configured line, merging only into an identical configuration. */
  function pushLine(line: AddToOrderLine) {
    setCart((prev) => {
      const hit = prev.find((c) => c.key === line.key);
      if (hit) {
        return prev.map((c) => (c.key === line.key ? { ...c, qty: c.qty + line.qty } : c));
      }
      return [...prev, line];
    });
  }
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function addToCart(item: MenuItem) {
    if (needsOptions(item)) {
      setDetailItem(item);
      return;
    }
    pushLine({
      key: cartKey(String(item.id), [], ""),
      item,
      qty: 1,
      unitPrice: fromPrice(item),
      selections: [],
      special_instructions: "",
    });
  }

  function handleSheetAdd(draft: ProductDraft) {
    if (!detailItem) return;
    pushLine({
      key: cartKey(String(detailItem.id), draft.selections, draft.specialInstructions),
      item: detailItem,
      qty: draft.qty,
      unitPrice: draft.unitPrice,
      selections: draft.selections,
      special_instructions: draft.specialInstructions,
    });
    setDetailItem(null);
  }

  /** Append a one-off custom line, priced by hand. */
  function handleAddCustom(draft: CustomItemDraft) {
    pushLine({
      key: `custom:${safeUuid()}`,
      item: null,
      name: draft.name,
      is_custom: true,
      qty: draft.quantity,
      unitPrice: draft.price,
      selections: [],
      special_instructions: draft.special_instructions,
    });
  }

  function changeQty(key: string, delta: number) {
    setCart((prev) =>
      prev.flatMap((c) => {
        if (c.key !== key) return [c];
        const qty = c.qty + delta;
        return qty <= 0 ? [] : [{ ...c, qty }];
      }),
    );
  }

  const total = cart.reduce((sum, c) => sum + c.unitPrice * c.qty, 0);

  async function handleSubmit() {
    if (cart.length === 0) return;
    setSubmitting(true);
    setError("");
    try {
      const updated = await posAddItemsToOrder(
        order.id,
        // Selections and instructions must ride along: the server prices from
        // them, so omitting them either 400s or bills the base configuration.
        cart.map((c) =>
          c.is_custom
            ? {
                is_custom: true,
                name: c.name,
                price: c.unitPrice,
                quantity: c.qty,
                special_instructions: c.special_instructions,
              }
            : {
                menu_item_id: Number(c.item?.id),
                quantity: c.qty,
                selections: c.selections,
                special_instructions: c.special_instructions,
              },
        ),
      );
      // Staff entered this add-on here; make sure this terminal never reads it back.
      markLocalBatch(updated);
      onAdded();
    } catch (e: any) {
      setError(e.message || "Failed to add items");
      setSubmitting(false);
    }
  }

  const filtered = search
    ? menu.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()))
    : menu;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-items-title"
        className="mx-4 flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-border bg-card shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <h3 id="add-items-title" className="text-sm font-bold text-foreground">
              Add items to #{order.id}
            </h3>
            <p className="numeric text-xs text-muted-foreground">
              Current total: {formatCurrency(Number(order.total_amount), currencySymbol)}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2.5 text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search */}
        <div className="border-b border-border px-4 py-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search menu..."
              aria-label="Search menu"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-muted/50 py-2 pl-8 pr-3 text-xs placeholder:text-muted-foreground focus:border-ink focus:outline-none"
            />
          </div>
          {canAddCustom && (
            <button
              onClick={() => setShowCustomSheet(true)}
              className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Add Custom Item
            </button>
          )}
        </div>

        {/* Menu items */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : error && menu.length === 0 ? (
            <p className="py-8 text-center text-xs text-destructive">{error}</p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">No items found</p>
          ) : (
            <div className="space-y-1.5">
              {filtered.map((item) => {
                const inCart = cart.find((c) => c.key === cartKey(String(item.id), [], ""));
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-xl border border-border px-3 py-2"
                  >
                    <span className="text-lg">{item.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-foreground truncate">{item.name}</p>
                      <p className="numeric text-[11px] text-muted-foreground">
                        {needsOptions(item) ? "from " : ""}
                        {formatCurrency(fromPrice(item), currencySymbol)}
                      </p>
                    </div>
                    {inCart ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => changeQty(inCart.key, -1)}
                          aria-label={`Remove one ${item.name}`}
                          className="grid h-9 w-9 place-items-center rounded-md bg-muted text-foreground"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold">{inCart.qty}</span>
                        <button
                          onClick={() => changeQty(inCart.key, 1)}
                          aria-label={`Add one ${item.name}`}
                          className="grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-foreground"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => addToCart(item)}
                        className="min-h-[40px] rounded-lg bg-ink/10 px-3 text-xs font-bold text-ink hover:bg-ink/20"
                      >
                        {needsOptions(item) ? "Options" : "Add"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Cart summary + submit */}
        {cart.length > 0 && (
          <div className="border-t border-border px-4 py-3">
            <div className="mb-2 space-y-1 text-xs">
              {cart.map((c) => (
                <div key={c.key} className="flex justify-between gap-2">
                  <span className="min-w-0 text-muted-foreground">
                    {c.qty}× {c.item?.name ?? c.name}
                    {c.is_custom ? (
                      <span className="ml-1 rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide">
                        Custom
                      </span>
                    ) : null}
                    {c.item && c.selections.length > 0 && (
                      <span className="block text-[10px] text-muted-foreground/80">
                        {lineSelectionsText(c.item, c.selections)}
                      </span>
                    )}
                    {c.special_instructions && (
                      <span className="block text-[10px] italic text-muted-foreground/80">
                        {c.special_instructions}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-medium">
                    {formatCurrency(c.unitPrice * c.qty, currencySymbol)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between border-t border-border pt-1 font-bold text-foreground">
                <span>New items</span>
                <span>{formatCurrency(total, currencySymbol)}</span>
              </div>
              <div className="flex justify-between font-bold text-foreground">
                <span>New total</span>
                <span>{formatCurrency(Number(order.total_amount) + total, currencySymbol)}</span>
              </div>
            </div>
            {error && <p className="mb-2 text-xs text-destructive">{error}</p>}
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Add to order ·{" "}
              <span className="numeric">{formatCurrency(total, currencySymbol)}</span>
            </button>
          </div>
        )}
      </div>

      {/* Variant / modifier capture, shared with the main POS grid so both
          order entry points price and record configurations identically. */}
      <ProductDetailSheet
        open={!!detailItem}
        item={detailItem}
        currencySymbol={currencySymbol}
        onClose={() => setDetailItem(null)}
        onAdd={handleSheetAdd}
        submitLabel="Add to order"
      />

      {showCustomSheet && (
        <CustomItemSheet
          open
          currencySymbol={currencySymbol}
          submitLabel="Add to order"
          onClose={() => setShowCustomSheet(false)}
          onSubmit={handleAddCustom}
        />
      )}
    </div>
  );
}
