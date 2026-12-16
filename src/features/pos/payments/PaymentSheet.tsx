import { useState, useEffect, useMemo, useRef, type ReactNode } from "react";
import { safeUuid } from "@/shared/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import { usePosStore, cartToOrderItems, cartHasFreeItems } from "../store";
import { mapCartLineKeysToOrderItemIds } from "../discount-targets";
import PaymentQrBlock from "./PaymentQrBlock";
import { isOnline as serverReachable } from "@/shared/lib/connectivity";
import {
  posApplyDiscount,
  posCreateOrder,
  posCreatePayment,
  posCreateSplitPayment,
  posReceiptData,
  PosReceiptData,
  PosOrder,
  posListOrders,
  posListDebitAccounts,
  DebitAccount,
} from "../api";
import { formatCurrency, roundMoney } from "@/shared/lib/currency";
import { usePosCartPricing, type PosCartPricing } from "../register/usePosCartPricing";
import { offlineOrderNumber, receiptPayment } from "../offline/documents";
import { isOfflineCapableMethod } from "../offline/tenders";
import { posOffersApi } from "@/features/offers/api/offers";
import Receipt from "../printing/Receipt";
import { PAYMENT_METHOD_LABELS } from "@/shared/lib/payment-methods";
import SplitPaymentEditor from "./SplitPaymentEditor";
import {
  buildSplitPaymentLegs,
  emptySplitPaymentState,
  evaluateSplitPayment,
  type SplitPaymentState,
} from "../split-payment";
import KOTTicket from "../printing/KOTTicket";
import { kotTicketFromReceipt, printKOT, type KOTTicketData } from "../printing/kot-markup";
import { enqueueMutation } from "../offline/sync";
import { useOnlineStatus } from "../offline/hooks";
import { offlineOrders, offlinePayments } from "../offline/db";
import type { MenuOptionGroup, MenuSelection } from "@/shared/types/api.types";
import { playOrderNotificationSound } from "@/shared/lib/audio";
import { hasStaffPermission } from "@/shared/lib/staff-session";
import {
  ArrowLeft,
  ChevronDown,
  Banknote,
  CreditCard,
  Smartphone,
  QrCode,
  Wallet,
  Check,
  Loader2,
  Receipt as ReceiptIcon,
  ShoppingBag,
  Split as SplitIcon,
  Ticket,
} from "lucide-react";

interface PaymentSheetProps {
  open: boolean;
  checkoutFormId: string;
  onStart: () => void;
  onBack: () => void;
  onDone: () => void;
}

type PaymentMethod = "cash" | "card" | "bank_qr" | "mobile_wallet" | "debit" | "split";

/**
 * Fallback list for merchants who have never configured payment methods.
 * The backend decides the real list - see `PosSettings.payment_methods`.
 */
const PAYMENT_METHODS: Array<{
  key: PaymentMethod;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "cash", label: PAYMENT_METHOD_LABELS.cash, icon: Banknote },
  { key: "card", label: PAYMENT_METHOD_LABELS.card, icon: CreditCard },
  { key: "bank_qr", label: PAYMENT_METHOD_LABELS.bank_qr, icon: QrCode },
  { key: "mobile_wallet", label: PAYMENT_METHOD_LABELS.mobile_wallet, icon: Smartphone },
  { key: "debit", label: PAYMENT_METHOD_LABELS.debit, icon: Wallet },
];

/** Cash + QR is the only split this POS records, so it is not a server method. */
const SPLIT_METHOD = {
  key: "split" as const,
  label: PAYMENT_METHOD_LABELS.split,
  requiresReference: false,
  isQr: false,
  icon: SplitIcon,
};

/**
 * Resolve a cart line's `selections` (ids only) into printable modifier names
 * using the offline menu snapshot, so an offline KOT still tells the kitchen
 * which size/toppings were chosen.
 */
function resolveOptionLabels(
  groups: MenuOptionGroup[] | undefined,
  selections: MenuSelection[] | undefined,
): Array<{ group_name: string; option_name: string; kind: string }> {
  if (!groups?.length || !selections?.length) return [];
  const out: Array<{ group_name: string; option_name: string; kind: string }> = [];
  for (const selection of selections) {
    const group = groups.find((g) => String(g.id) === String(selection.group_id));
    const option = group?.options.find((o) => String(o.id) === String(selection.option_id));
    if (group && option) {
      out.push({ group_name: group.name, option_name: option.name, kind: group.kind });
    }
  }
  return out;
}

/** Minimal shapes needed to print a ticket, so this file needs no `any`. */
type TicketMerchant = { business_name?: string; name?: string } | null;
type TicketWorker = { display_name?: string; name?: string } | null;
type TicketLine = {
  name: string;
  quantity: number;
  menu_item_id: number | null;
  special_instructions?: string;
  selections?: MenuSelection[];
};

/**
 * Build a printable KOT on the client for an order captured offline.
 *
 * The kitchen display is server-driven and therefore empty while offline, so
 * the printed ticket is the only route to the kitchen. `kotNumber` stays null
 * because the server assigns the real KOT number at sync time — the local
 * `OFF-XXXXXX` order reference is the same value as the order's
 * `client_mutation_id`, so the two reconcile once the order syncs.
 */
function makeOfflineKOT(
  orderRef: string,
  merchant: TicketMerchant,
  worker: TicketWorker,
  cart: TicketLine[],
  fulfillmentType: string,
  table: { name: string; table_number: number } | null,
  groupsByItemId: Map<number, MenuOptionGroup[]>,
  cartNotes?: string,
): KOTTicketData {
  return {
    merchantName: merchant?.business_name || merchant?.name || "ZENTRO",
    kotNumber: null,
    orderNumber: orderRef,
    createdAt: new Date().toISOString(),
    fulfillmentType,
    tableName: table?.name ?? null,
    tableNumber: table?.table_number ?? null,
    customerName: null,
    workerName: worker?.display_name || worker?.name || "Staff",
    notes: cartNotes || "",
    items: cart.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      special_instructions: item.special_instructions || "",
      options: resolveOptionLabels(
        item.menu_item_id != null ? groupsByItemId.get(item.menu_item_id) : undefined,
        item.selections,
      ),
    })),
  };
}

type OfflineTenderPayment = {
  method: string;
  amount: number;
  change: number;
  reference: string;
  mutationId: string;
};

/** How an offline sale was paid; absent for an order placed without payment. */
type OfflineTender = {
  method: string;
  cashAmount: number;
  change: number;
  reference: string;
  shiftId: string;
  /** Present for a split; each leg is saved and synced on its own id. */
  payments?: OfflineTenderPayment[];
};

/**
 * The bill for an order captured offline, priced by the client-side preview.
 *
 * The tax lines and charges are carried over from the preview so the printed
 * bill adds up to its total; the server prices the order again when it syncs.
 */
function makeOfflineReceiptData(input: {
  orderId: string;
  merchant: {
    id: number;
    business_name: string;
    logo_url: string;
    address?: string | null;
    phone?: string | null;
    gst_number?: string;
  };
  worker: TicketWorker;
  cart: Array<TicketLine & { price: number; subtotal: number }>;
  pricing: PosCartPricing;
  fulfillmentType: string;
  groupsByItemId: Map<number, MenuOptionGroup[]>;
  cartNotes?: string;
  table: { name: string; table_number: number } | null;
  tender: OfflineTender | null;
}): PosReceiptData {
  const { orderId, merchant, worker, cart, pricing, table, tender } = input;
  const total = pricing.totalValue;
  const change = String(roundMoney(tender?.change ?? 0));
  const tenderPayments = tender?.payments;
  const payments = tenderPayments
    ? tenderPayments.map((leg) =>
        receiptPayment(
          leg.method,
          String(roundMoney(leg.amount)),
          String(roundMoney(leg.change)),
          leg.reference,
        ),
      )
    : tender
      ? [receiptPayment(tender.method, pricing.grandTotal, change, tender.reference)]
      : [];
  const totalPaid = tenderPayments
    ? String(roundMoney(tenderPayments.reduce((sum, leg) => sum + leg.amount, 0)))
    : tender
      ? String(roundMoney(tender.method === "cash" ? tender.cashAmount : total))
      : "0.00";
  return {
    // A bill, not a receipt: this is the paper copy handed to the customer
    // while the order has no server record to reprint from.
    type: "bill",
    order_id: 0,
    order_uuid: orderId,
    order_number: offlineOrderNumber(orderId),
    kot_number: null,
    status: "confirmed",
    source: "pos_offline",
    created_at: new Date().toISOString(),
    client_created_at: new Date().toISOString(),
    merchant: {
      id: merchant.id,
      name: merchant.business_name,
      address: merchant.address ?? "",
      phone: merchant.phone ?? "",
      logo_url: merchant.logo_url || "",
      gst_number: merchant.gst_number || "",
    },
    table: table ? { name: table.name, number: table.table_number } : null,
    fulfillment_type: input.fulfillmentType,
    customer_name: null,
    worker_name: worker?.display_name || worker?.name || "Staff",
    items: cart.map((item) => ({
      name: item.name,
      price: String(item.price),
      quantity: item.quantity,
      subtotal: String(item.subtotal),
      special_instructions: item.special_instructions || "",
      options: resolveOptionLabels(
        item.menu_item_id != null ? input.groupsByItemId.get(item.menu_item_id) : undefined,
        item.selections,
      ),
    })),
    subtotal: pricing.subtotal,
    notes: input.cartNotes,
    discounts: [],
    discount_amount: pricing.discountTotal,
    taxable_amount: pricing.taxableTotal,
    tax_amount: pricing.taxTotal,
    tax_breakdown: pricing.taxes,
    prices_include_tax: pricing.pricesIncludeTax,
    service_charge: pricing.chargeTotal,
    charges: pricing.charges.map((charge) => ({
      kind: charge.kind,
      label: charge.label,
      amount: charge.amount,
      taxable: charge.taxable,
      tax_amount: charge.tax,
    })),
    total_amount: pricing.grandTotal,
    payments,
    total_paid: totalPaid,
    change,
    payment_status: tender ? "paid" : "unpaid",
    payment_method: tenderPayments ? "split" : (tender?.method ?? ""),
    is_offline_receipt: true,
    sync_status: "pending",
  };
}

const METHOD_ICONS: Record<
  string,
  React.ComponentType<{ className?: string }>
> = Object.fromEntries(PAYMENT_METHODS.map((pm) => [pm.key, pm.icon]));

export default function PaymentSheet({
  open,
  checkoutFormId,
  onStart,
  onBack,
  onDone,
}: PaymentSheetProps) {
  const cart = usePosStore((s) => s.cart);
  const cartNotes = usePosStore((s) => s.cartNotes);
  const fulfillmentType = usePosStore((s) => s.fulfillmentType);
  const merchant = usePosStore((s) => s.merchant);
  const currentWorker = usePosStore((s) => s.currentWorker);
  const device = usePosStore((s) => s.device);
  const activeShift = usePosStore((s) => s.activeShift);
  const selectedCustomerId = usePosStore((s) => s.selectedCustomerId);
  const selectedTableId = usePosStore((s) => s.selectedTableId);
  const tables = usePosStore((s) => s.tables);
  const clearCart = usePosStore((s) => s.clearCart);
  const pendingDiscount = usePosStore((s) => s.pendingDiscount);
  const pendingOffer = usePosStore((s) => s.pendingOffer);
  const setPendingOffer = usePosStore((s) => s.setPendingOffer);
  const setPendingDiscount = usePosStore((s) => s.setPendingDiscount);
  // Preview for display and cash validation; the charge uses the server total.
  const cartPricing = usePosCartPricing();

  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [cashReceived, setCashReceived] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submissionInProgress = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [debitAccounts, setDebitAccounts] = useState<DebitAccount[]>([]);
  const [selectedDebitAccount, setSelectedDebitAccount] = useState<string>("");
  const [reference, setReference] = useState("");
  const [qrConfirmed, setQrConfirmed] = useState(false);
  const [splitState, setSplitState] = useState<SplitPaymentState>(() => emptySplitPaymentState());
  const [splitLegIds, setSplitLegIds] = useState(() => ({
    qrMutationId: safeUuid(),
    cashMutationId: safeUuid(),
  }));

  const [receiptData, setReceiptData] = useState<PosReceiptData | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [placedKot, setPlacedKot] = useState<KOTTicketData | null>(null);
  const outcomeHeading = useRef<HTMLHeadingElement>(null);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [createdOrderItems, setCreatedOrderItems] = useState<PosOrder["items"] | null>(null);
  const [discountAppliedTo, setDiscountAppliedTo] = useState<string | null>(null);
  const [orderMutationId, setOrderMutationId] = useState<string>(() => safeUuid());
  const [paymentMutationId, setPaymentMutationId] = useState<string>(() => safeUuid());
  // The order was saved on this device, so the kitchen has not seen it.
  const [placedOffline, setPlacedOffline] = useState(false);
  const posSettings = usePosStore((s) => s.posSettings);
  const menu = usePosStore((s) => s.menu);
  const isOnline = useOnlineStatus();
  const currencySymbol = posSettings?.currency_symbol || "Rs";
  const checkoutFinished = orderPlaced || paymentComplete || Boolean(receiptData);

  useEffect(() => {
    if (checkoutFinished) outcomeHeading.current?.focus({ preventScroll: true });
  }, [checkoutFinished]);

  /** menu_item_id → option groups, for printing modifiers on offline KOTs. */
  const groupsByItemId = useMemo(() => {
    const map = new Map<number, MenuOptionGroup[]>();
    for (const items of Object.values(menu?.categories ?? {})) {
      for (const item of items ?? []) {
        if (item.groups?.length) map.set(item.id, item.groups);
      }
    }
    return map;
  }, [menu]);

  useEffect(() => {
    if (
      open &&
      fulfillmentType !== "dine-in" &&
      method === "debit" &&
      isOnline &&
      debitAccounts.length === 0
    ) {
      posListDebitAccounts()
        .then(setDebitAccounts)
        .catch(() => {});
    }
  }, [open, fulfillmentType, method, isOnline, debitAccounts.length]);

  // Only offer tenders this merchant accepts, and never offer a QR tender
  // without an actual QR image to show the customer. Offline, the list is
  // narrowed to tenders that can be recorded without the server so the
  // auto-selection below can never land on one that will be rejected.
  const availableMethods = useMemo(() => {
    const configured = posSettings?.payment_methods;
    const base =
      configured && configured.length > 0
        ? configured.map((option) => ({
            key: option.key,
            label: option.label,
            requiresReference: option.requires_reference,
            isQr: option.is_qr,
            icon: METHOD_ICONS[option.key] ?? Banknote,
          }))
        : PAYMENT_METHODS.map((pm) => ({
            key: pm.key,
            label: pm.label,
            requiresReference: pm.key !== "cash" && pm.key !== "debit",
            isQr: pm.key === "bank_qr",
            icon: pm.icon,
          }));
    return isOnline ? base : base.filter((m) => isOfflineCapableMethod(m.key));
  }, [posSettings?.payment_methods, isOnline]);

  const qr = posSettings?.payment_qr ?? null;
  const qrMethod = availableMethods.find((m) => m.isQr);
  const hasCashMethod = availableMethods.some((m) => m.key === "cash");
  const methodOptions = useMemo(
    () =>
      qr && qrMethod && hasCashMethod ? [...availableMethods, SPLIT_METHOD] : availableMethods,
    [availableMethods, qr, qrMethod, hasCashMethod],
  );
  const activeMethod = methodOptions.find((m) => m.key === method);

  // Keep the selected tender valid when the merchant's list differs.
  useEffect(() => {
    if (methodOptions.length > 0 && !methodOptions.some((m) => m.key === method)) {
      setMethod(methodOptions[0].key as PaymentMethod);
    }
  }, [methodOptions, method]);

  // A QR handover has to be acknowledged before the sale is recorded, otherwise
  // there is no evidence the customer ever saw the code.
  useEffect(() => {
    setQrConfirmed(false);
    setReference("");
    setSplitState(emptySplitPaymentState());
  }, [method]);
  const total = cartPricing.totalValue;

  /**
   * Create the order on the server (once), apply the cart's discount there,
   * and return the server's authoritative total — the amount actually charged.
   */
  async function ensureServerOrder(): Promise<{ uuid: string; total: number }> {
    if (!merchant || !currentWorker || !device) throw new Error("POS is not ready.");
    let uuid = createdOrderId;
    let orderItems: PosOrder["items"] | null = createdOrderItems;
    let serverTotal: number | null = null;
    if (
      pendingDiscount &&
      (!uuid || discountAppliedTo !== uuid) &&
      !usePosStore.getState().posSettings?.discounts_enabled
    ) {
      throw new Error(
        "Discounts are turned off. Go back and remove the discount before continuing.",
      );
    }
    if (!uuid) {
      const orderRes = await posCreateOrder({
        merchant_id: merchant.id,
        items: cartToOrderItems(cart),
        notes: cartNotes,
        fulfillment_type: fulfillmentType,
        customer_id: selectedCustomerId ?? undefined,
        table_id: selectedTableId ?? undefined,
        shift_id: activeShift?.id ?? undefined,
        worker_id: currentWorker.id,
        device_id: device.id,
        client_mutation_id: orderMutationId,
        free_item_pin: cartHasFreeItems(cart)
          ? (usePosStore.getState().freeItemPin ?? undefined)
          : undefined,
      });
      uuid = String(orderRes.uuid);
      orderItems = orderRes.items;
      setCreatedOrderId(uuid);
      setCreatedOrderItems(orderRes.items);
      serverTotal = Number(orderRes.total_amount);
    }
    if (pendingDiscount && discountAppliedTo !== uuid) {
      try {
        if (pendingDiscount.lineKeys?.length && !orderItems) {
          const orders = await posListOrders(activeShift?.id);
          orderItems = orders.find((item) => item.uuid === uuid)?.items ?? null;
          if (orderItems) setCreatedOrderItems(orderItems);
        }
        let orderItemIds: number[] | undefined;
        if (pendingDiscount.lineKeys?.length) {
          if (!orderItems) {
            throw new Error(
              "The selected items could not be found on the saved order. Reapply the discount.",
            );
          }
          const mapped = mapCartLineKeysToOrderItemIds(orderItems, cart, pendingDiscount.lineKeys);
          if (mapped.missing.length > 0) {
            throw new Error("The selected items are no longer in the cart. Reapply the discount.");
          }
          orderItemIds = mapped.ids;
        }
        await posApplyDiscount({
          order_id: uuid,
          worker_id: currentWorker.id,
          discount_type: pendingDiscount.type,
          discount_value: pendingDiscount.value,
          reason: pendingDiscount.reason,
          authorized_by_worker_id: pendingDiscount.authorizedByWorkerId,
          source: "pos",
          ...(orderItemIds?.length ? { order_item_ids: orderItemIds } : {}),
        });
        setDiscountAppliedTo(uuid);
        serverTotal = null;
      } catch (err: unknown) {
        setPendingDiscount(null);
        throw new Error(
          `The order was saved, but the discount could not be applied: ${(err as Error)?.message || "unknown error"}. Check the total and try again.`,
        );
      }
    }
    if (pendingOffer && discountAppliedTo !== uuid) {
      try {
        await posOffersApi.apply({
          order_id: uuid,
          code: pendingOffer.code,
          worker_id: currentWorker.id,
        });
        setDiscountAppliedTo(uuid);
        serverTotal = null;
      } catch (err: unknown) {
        setPendingOffer(null);
        throw new Error(
          `The order was saved, but the offer could not be applied: ${(err as Error)?.message || "unknown error"}. Check the total and try again.`,
        );
      }
    }
    if (serverTotal === null || !Number.isFinite(serverTotal)) {
      serverTotal = Number((await posReceiptData(uuid)).total_amount);
    }
    return { uuid, total: serverTotal };
  }
  const cashAmount = parseFloat(cashReceived) || 0;
  const change = method === "cash" ? Math.max(0, cashAmount - total) : 0;
  const isDineIn = fulfillmentType === "dine-in";

  const isCashValid = method !== "cash" || cashAmount >= total;
  const isDebitValid =
    method !== "debit" ||
    (selectedDebitAccount &&
      debitAccounts.find((a) => a.id === selectedDebitAccount && Number(a.balance) >= total));
  const isQrValid = !(activeMethod?.isQr && qr) || qrConfirmed;
  const splitBreakdown = evaluateSplitPayment(total, splitState);
  const isSplitValid = method !== "split" || splitBreakdown.error === null;
  const canPlace = !submitting && cart.length > 0 && Boolean(merchant && currentWorker && device);
  const canSubmit =
    canPlace &&
    methodOptions.length > 0 &&
    isCashValid &&
    isDebitValid &&
    isQrValid &&
    isSplitValid;

  /** Why this cart cannot be saved offline, or null when it can. */
  function offlineBlocker(): string | null {
    if (pendingOffer) {
      return "Offers need an internet connection to be checked. Remove the offer to continue offline.";
    }
    if (pendingDiscount) {
      return "Discounts need an internet connection. Remove the discount to continue offline.";
    }
    if (cartHasFreeItems(cart)) {
      return "Free items need an internet connection. Charge for them or wait for the connection.";
    }
    return null;
  }

  /**
   * Save the order on this device and queue it for the server. With a tender
   * the sale is recorded as paid; without one the bill stays open (dine-in).
   *
   * The queued order carries the same `client_mutation_id` the online attempt
   * uses, so if that attempt did reach the server before the connection
   * dropped, sending it again returns the same order instead of a duplicate.
   */
  async function captureOffline(tender: OfflineTender | null) {
    if (!merchant || !currentWorker || !device) throw new Error("POS is not ready.");
    const offlineOrderId = orderMutationId;
    const table = tables.find((t) => t.id === selectedTableId) ?? null;
    const createdAt = new Date().toISOString();
    const kot = makeOfflineKOT(
      offlineOrderNumber(offlineOrderId),
      merchant,
      currentWorker,
      cart,
      fulfillmentType,
      table,
      groupsByItemId,
      cartNotes,
    );
    const bill = makeOfflineReceiptData({
      orderId: offlineOrderId,
      merchant,
      worker: currentWorker,
      cart,
      pricing: cartPricing,
      fulfillmentType,
      groupsByItemId,
      cartNotes,
      table,
      tender,
    });

    await offlineOrders.save({
      id: offlineOrderId,
      merchant_id: merchant.id,
      items: cartToOrderItems(cart),
      notes: cartNotes,
      fulfillment_type: fulfillmentType,
      table_id: selectedTableId ?? null,
      customer_id: selectedCustomerId ?? null,
      shift_id: activeShift?.id ?? undefined,
      worker_id: currentWorker.id,
      device_id: device.id,
      cart_snapshot: cart.map((item) => ({
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        subtotal: item.subtotal,
        is_custom: item.is_custom,
      })),
      total: roundMoney(total),
      status: "pending_sync",
      kot,
      bill,
      created_at: createdAt,
    });

    await enqueueMutation(
      "order",
      "/pos/order/create/",
      "POST",
      {
        merchant_id: merchant.id,
        items: cartToOrderItems(cart),
        notes: cartNotes,
        fulfillment_type: fulfillmentType,
        customer_id: selectedCustomerId ?? undefined,
        table_id: selectedTableId ?? undefined,
        shift_id: activeShift?.id ?? undefined,
        worker_id: currentWorker.id,
        device_id: device.id,
        client_mutation_id: offlineOrderId,
        source: "pos_offline",
        client_timestamp: createdAt,
      },
      offlineOrderId,
    );

    if (tender) {
      const legs: OfflineTenderPayment[] = tender.payments ?? [
        {
          method: tender.method,
          amount: roundMoney(total),
          change: roundMoney(tender.change),
          reference: tender.reference,
          mutationId: paymentMutationId,
        },
      ];

      for (const leg of legs) {
        await offlinePayments.save({
          id: leg.mutationId,
          order_id: offlineOrderId,
          payment_method: leg.method,
          amount: roundMoney(leg.amount),
          change_amount: roundMoney(leg.change),
          external_reference: leg.reference || undefined,
          shift_id: tender.shiftId,
          worker_id: currentWorker.id,
          device_id: device.id,
          status: "pending_sync",
          created_at: createdAt,
        });
      }

      if (tender.payments) {
        await enqueueMutation(
          "payment",
          "/pos/payment/split/",
          "POST",
          {
            order_id: offlineOrderId,
            shift_id: tender.shiftId,
            worker_id: currentWorker.id,
            device_id: device.id,
            payments: legs.map((leg) => ({
              payment_method: leg.method,
              amount: roundMoney(leg.amount),
              external_reference: leg.reference || undefined,
              client_mutation_id: leg.mutationId,
            })),
            change_amount: roundMoney(tender.change),
            client_mutation_id: paymentMutationId,
            client_created_at: createdAt,
          },
          paymentMutationId,
        );
      } else {
        await enqueueMutation(
          "payment",
          "/pos/payment/create/",
          "POST",
          {
            order_id: offlineOrderId,
            shift_id: tender.shiftId,
            worker_id: currentWorker.id,
            device_id: device.id,
            payment_method: tender.method,
            amount: roundMoney(total),
            change_amount: roundMoney(tender.change),
            external_reference: tender.reference || undefined,
            client_mutation_id: paymentMutationId,
            client_created_at: createdAt,
          },
          paymentMutationId,
        );
      }
    }

    return { kot, bill };
  }

  async function handlePlaceOrder() {
    if (!canPlace || submissionInProgress.current) return;

    submissionInProgress.current = true;
    setSubmitting(true);
    setError(null);

    const placeOffline = async () => {
      const blocker = offlineBlocker();
      if (blocker) {
        setError(blocker);
        return;
      }
      try {
        const { kot } = await captureOffline(null);
        clearCart();
        setPlacedKot(kot);
        setPlacedOffline(true);
        setOrderPlaced(true);
        try {
          playOrderNotificationSound(0.7);
        } catch {}
      } catch (err: any) {
        setError(err?.message || "Failed to store offline order.");
      }
    };

    try {
      if (!serverReachable()) {
        await placeOffline();
        return;
      }

      try {
        const { uuid: placedUuid } = await ensureServerOrder();

        clearCart();
        setCreatedOrderId(null);
        setDiscountAppliedTo(null);
        setPlacedOffline(false);
        setOrderPlaced(true);
        try {
          playOrderNotificationSound(0.7);
        } catch {}
        try {
          const r = await posReceiptData(placedUuid);
          setPlacedKot(kotTicketFromReceipt(r));
        } catch {
          // KOT not critical on this path
        }
      } catch (err: any) {
        // The server never answered: keep the order here rather than lose it.
        if (!serverReachable() && !offlineBlocker()) await placeOffline();
        else setError(err?.message || "Failed to place order. Please try again.");
      }
    } finally {
      submissionInProgress.current = false;
      setSubmitting(false);
    }
  }

  async function handleSubmit() {
    if (!canSubmit || !merchant || !currentWorker || !device || submissionInProgress.current)
      return;

    submissionInProgress.current = true;
    setSubmitting(true);
    setError(null);

    const payOffline = async () => {
      const blocker = offlineBlocker();
      if (blocker) {
        setError(blocker);
        return;
      }
      const isSplit = method === "split";
      if (isSplit) {
        if (!qr || !qrMethod || !isOfflineCapableMethod(qrMethod.key)) {
          setError("Split payment needs a QR method that works offline.");
          return;
        }
      } else if (!isOfflineCapableMethod(method)) {
        setError(
          `${PAYMENT_METHOD_LABELS[method] || method} cannot be recorded without a connection. Please use Cash, bank QR or mobile wallet.`,
        );
        return;
      }
      // shift_id is a required UUID on CreatePaymentSerializer, so queueing
      // with an empty one would only surface as a 400 at sync time.
      const offlineShiftId = activeShift?.id;
      if (!offlineShiftId) {
        setError("Open a shift before taking payment.");
        return;
      }
      try {
        const split = isSplit
          ? buildSplitPaymentLegs(total, splitState, qrMethod!.key, splitLegIds)
          : null;
        const { kot, bill } = await captureOffline(
          split
            ? {
                method: "split",
                cashAmount: splitBreakdown.cashReceived,
                change: splitBreakdown.change,
                reference: "",
                shiftId: offlineShiftId,
                payments: [
                  {
                    method: qrMethod!.key,
                    amount: split.payments[0].amount,
                    change: 0,
                    reference: splitState.reference.trim(),
                    mutationId: splitLegIds.qrMutationId,
                  },
                  {
                    method: "cash",
                    amount: split.payments[1].amount,
                    change: splitBreakdown.change,
                    reference: "",
                    mutationId: splitLegIds.cashMutationId,
                  },
                ],
              }
            : {
                method,
                cashAmount,
                change: method === "cash" ? change : 0,
                reference: reference.trim(),
                shiftId: offlineShiftId,
              },
        );
        setReceiptData(bill);
        setPlacedKot(kot);
        clearCart();
        try {
          playOrderNotificationSound(0.7);
        } catch {}
      } catch (err: any) {
        setError(err?.message || "Failed to process offline checkout.");
      }
    };

    try {
      if (!serverReachable()) {
        await payOffline();
        return;
      }

      try {
        const { uuid: targetOrderUuid, total: serverTotal } = await ensureServerOrder();
        if (method === "split") {
          if (!qrMethod) throw new Error("No QR payment method is configured.");
          const split = buildSplitPaymentLegs(serverTotal, splitState, qrMethod.key, splitLegIds);
          await posCreateSplitPayment({
            order_id: targetOrderUuid,
            shift_id: activeShift?.id ?? "",
            worker_id: currentWorker.id,
            device_id: device.id,
            ...split,
            // One request id for the pair; each leg also carries its own id so
            // a queued offline split can be reconciled leg by leg.
            client_mutation_id: paymentMutationId,
            client_created_at: new Date().toISOString(),
          });
        } else {
          if (method === "cash" && cashAmount < serverTotal) {
            throw new Error(
              `The order total is ${formatCurrency(serverTotal, currencySymbol)}; cash received is not enough.`,
            );
          }

          await posCreatePayment({
            order_id: targetOrderUuid,
            shift_id: activeShift?.id ?? "",
            worker_id: currentWorker.id,
            device_id: device.id,
            payment_method: method,
            amount: roundMoney(serverTotal),
            change_amount:
              method === "cash" ? roundMoney(Math.max(0, cashAmount - serverTotal)) : 0,
            debit_account_id: method === "debit" ? selectedDebitAccount : undefined,
            // Optional by design: Zentro records the payment, it does not
            // process it, so there is nothing to look up against a provider.
            external_reference: reference.trim() || undefined,
            // One id per sale, shared with the offline path, so a payment that
            // reached the server just before the connection dropped is not
            // recorded a second time when it is queued and sent again.
            client_mutation_id: paymentMutationId,
          });
        }

        clearCart();
        setCreatedOrderId(null);
        setDiscountAppliedTo(null);
        setOrderMutationId(safeUuid());
        setPaymentMutationId(safeUuid());
        setSplitState(emptySplitPaymentState());
        setSplitLegIds({ qrMutationId: safeUuid(), cashMutationId: safeUuid() });
        try {
          playOrderNotificationSound(0.7);
        } catch {}
        setPaymentComplete(true);
        setLoadingReceipt(true);
        try {
          const receipt = await posReceiptData(targetOrderUuid);
          setReceiptData(receipt);
        } catch {
          // Payment is already recorded. Don't return to an empty checkout.
        } finally {
          setLoadingReceipt(false);
        }
      } catch (err: any) {
        // The server never answered: keep the sale here rather than lose it.
        if (!serverReachable() && !offlineBlocker()) await payOffline();
        else setError(err?.message || "Payment failed. Please try again.");
      }
    } finally {
      submissionInProgress.current = false;
      setSubmitting(false);
    }
  }

  if (!open) {
    // The cart submits here; entering checkout alone never sends an order.
    return (
      <form
        id={checkoutFormId}
        onSubmit={(event) => {
          event.preventDefault();
          if (!canPlace || submissionInProgress.current || !hasStaffPermission("orders.create"))
            return;
          onStart();
          if (isDineIn) void handlePlaceOrder();
        }}
      />
    );
  }

  function renderCheckout(content: ReactNode, title = "Payment") {
    return (
      <Dialog
        open
        onOpenChange={(next) => {
          if (next || submissionInProgress.current) return;
          if (isDineIn && orderPlaced) onDone();
          else if (!createdOrderId && !checkoutFinished) onBack();
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl flex-col gap-0 overflow-hidden rounded-xl p-0"
          onPointerDownOutside={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <DialogTitle className="sr-only">{title}</DialogTitle>
          {content}
        </DialogContent>
      </Dialog>
    );
  }

  // ── Order placed, nothing left to collect in this sheet ──
  //
  // An offline order has no receipt to collect against and no server to send
  // the ticket to, so this sheet becomes the cashier's only chance to print it.
  // Gating on `isDineIn` alone left a takeaway order — the common case, and the
  // one most likely to be taken with the connection down — falling through to
  // the payment form with the cart already cleared: no Print KOT, no "saved on
  // this device" notice. Online takeaway is deliberately excluded, because that
  // order still has to be paid for in this sheet.
  if (orderPlaced && (isDineIn || placedOffline)) {
    return renderCheckout(
      <section aria-labelledby="pos-placed-title" className="flex min-h-0 flex-1 flex-col">
        <header className="flex min-h-[52px] shrink-0 items-center gap-2 border-b border-border bg-primary/5 px-4">
          <ShoppingBag className="size-5 text-primary" aria-hidden="true" />
          <h2
            ref={outcomeHeading}
            tabIndex={-1}
            id="pos-placed-title"
            className="text-lg font-extrabold"
          >
            Order placed
          </h2>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div role="status" className="flex items-center gap-3 bg-success/10 px-4 py-3">
            <div className="grid h-8 w-8 place-items-center rounded-full bg-green-100">
              <Check className="h-4 w-4 text-green-600" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">
                {placedOffline ? "Order saved on this device" : "Order sent to kitchen"}
              </p>
              <p className="text-xs text-muted-foreground">
                {placedOffline
                  ? "No connection — print the KOT so the kitchen gets it"
                  : "Payment will be collected after the meal"}
              </p>
            </div>
          </div>

          {placedKot && placedKot.kotNumber && (
            <div className="flex items-center justify-center gap-2 border-b border-border px-6 py-3">
              <Ticket className="h-4 w-4 text-ink" />
              <span className="text-sm font-extrabold text-ink">
                KOT #{String(placedKot.kotNumber).padStart(3, "0")}
              </span>
            </div>
          )}

          {placedKot && (
            <div className="border-b border-border px-6 py-4 text-center">
              <button
                onClick={() => printKOT(placedKot)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground hover:bg-(--primary-hover)"
              >
                <Ticket className="h-4 w-4" />
                Print KOT
              </button>
            </div>
          )}

          <p className="px-4 py-4 text-sm text-muted-foreground">
            {placedOffline
              ? "Find the order in Orders. It will sync when the connection is back."
              : "When the customer is ready to pay, collect payment from Orders."}
          </p>
        </div>
        <CheckoutDone onDone={onDone} disabled={submitting} />
      </section>,
      "Order placed",
    );
  }

  // ── Receipt view after payment ──
  if (receiptData || paymentComplete) {
    return renderCheckout(
      <section aria-labelledby="pos-paid-title" className="flex min-h-0 flex-1 flex-col">
        <header className="flex min-h-[52px] shrink-0 items-center gap-2 border-b border-border bg-primary/5 px-4">
          <ReceiptIcon className="size-5 text-primary" aria-hidden="true" />
          <h2
            ref={outcomeHeading}
            tabIndex={-1}
            id="pos-paid-title"
            className="text-lg font-extrabold"
          >
            Payment complete
          </h2>
        </header>
        <div role="status" className="flex shrink-0 items-center gap-3 bg-success/10 px-4 py-3">
          <div className="grid size-8 shrink-0 place-items-center rounded-full bg-green-100">
            <Check className="h-4 w-4 text-green-600" />
          </div>
          <div>
            <p className="text-sm font-bold text-green-800">Payment successful</p>
            {/* From the receipt: the cart is already cleared here, so a
                  change figure worked out from it would be the whole tender. */}
            {Number(receiptData?.change) > 0 && (
              <p className="text-xs text-green-600">
                Change to give: {formatCurrency(Number(receiptData?.change), currencySymbol)}
              </p>
            )}
            {receiptData?.is_offline_receipt && receiptData.sync_status !== "synced" && (
              <p className="text-xs text-green-600">
                Saved on this device — it is sent when the connection is back
              </p>
            )}
          </div>
          {receiptData?.kot_number && (
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-extrabold text-primary-foreground">
              <Ticket className="h-3.5 w-3.5" />
              KOT #{String(receiptData.kot_number).padStart(3, "0")}
            </span>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-auto overscroll-contain p-3">
          {loadingReceipt ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              <span className="ml-2 text-sm text-muted-foreground">Loading receipt...</span>
            </div>
          ) : receiptData ? (
            <div className="flex flex-col items-center gap-4">
              {(receiptData.kot_number || placedKot) && (
                <button
                  onClick={() =>
                    printKOT(
                      receiptData.kot_number
                        ? kotTicketFromReceipt(receiptData)
                        : // A ticket placed offline stores no logo, so it borrows the live one.
                          {
                            ...(placedKot as KOTTicketData),
                            merchantLogoUrl: merchant?.logo_url ?? null,
                          },
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground hover:bg-(--primary-hover)"
                >
                  <Ticket className="h-4 w-4" />
                  {receiptData.kot_number
                    ? `Print KOT (${String(receiptData.kot_number).padStart(3, "0")})`
                    : "Print KOT"}
                </button>
              )}
              <div className="max-w-full overflow-x-auto">
                <Receipt
                  data={receiptData}
                  showPrintButton={true}
                  currencySymbol={currencySymbol}
                />
              </div>
            </div>
          ) : (
            <p className="px-1 py-2 text-sm text-muted-foreground">
              Payment was recorded, but the receipt couldn’t load. Reopen it from Orders.
            </p>
          )}
        </div>
        <CheckoutDone onDone={onDone} disabled={submitting} />
      </section>,
      "Payment complete",
    );
  }

  const selectedTable = isDineIn ? tables.find((table) => table.id === selectedTableId) : null;
  const orderType = isDineIn ? "Dine in" : fulfillmentType === "delivery" ? "Delivery" : "Takeaway";
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  return renderCheckout(
    <section aria-labelledby="pos-checkout-title" className="flex min-h-0 flex-1 flex-col">
      <header
        className={`flex min-h-[52px] shrink-0 items-center gap-2 border-b border-border bg-primary/5 px-3 ${isDineIn ? "pr-12" : ""}`}
      >
        {!createdOrderId && (
          <button
            type="button"
            aria-label="Back to order"
            title="Back to order"
            onClick={() => {
              if (!submissionInProgress.current) onBack();
            }}
            disabled={submitting}
            className="grid size-[44px] shrink-0 place-items-center rounded-lg text-primary hover:bg-primary/10 disabled:opacity-40"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </button>
        )}
        <h2 id="pos-checkout-title" className="text-lg font-extrabold tracking-tight">
          {isDineIn ? (submitting ? "Sending order" : "Check order") : "Payment"}
        </h2>
        <span className="ml-auto rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
          {orderType}
        </span>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {createdOrderId && error && (
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 text-sm">
            <span className="font-semibold">Order already saved</span>
            <button
              type="button"
              onClick={() => {
                if (submissionInProgress.current) return;
                if (
                  window.confirm(
                    "Leave checkout? The order is saved. Check its payment status in Orders before taking another payment.",
                  )
                ) {
                  clearCart();
                  onDone();
                }
              }}
              className="min-h-[44px] shrink-0 rounded-lg px-2 text-sm font-bold text-primary hover:bg-primary/10"
            >
              Finish later
            </button>
          </div>
        )}
        <details className="group border-b border-border px-4" open={isDineIn}>
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 text-sm font-semibold hover:text-primary [&::-webkit-details-marker]:hidden">
            <ShoppingBag className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="flex-1">
              Order summary · {itemCount} {itemCount === 1 ? "item" : "items"}
            </span>
            <ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ul className="space-y-1.5 pb-3 text-sm">
            {cart.map((item) => (
              <li key={item.key} className="flex gap-2">
                <span className="numeric min-w-7 shrink-0 text-muted-foreground">
                  {item.quantity}×
                </span>
                <span className="min-w-0 wrap-anywhere">
                  {item.name}
                  {item.special_instructions && (
                    <span className="block text-xs text-muted-foreground">
                      {item.special_instructions}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {cartNotes && (
            <p className="wrap-anywhere pb-3 text-xs text-muted-foreground">Note: {cartNotes}</p>
          )}
        </details>

        {isDineIn ? (
          <div className="space-y-1 px-4 py-4 text-sm">
            {selectedTable && (
              <p className="font-semibold">
                {selectedTable.name || `Table ${selectedTable.table_number}`}
              </p>
            )}
            <p className="text-muted-foreground">No payment now. Collect it after the meal.</p>
          </div>
        ) : (
          <fieldset disabled={submitting} className="min-w-0">
            <h3 id="pos-payment-method" className="px-4 pt-3 text-sm font-bold text-foreground">
              Payment method
            </h3>
            {methodOptions.length === 1 ? (
              <p className="px-6 pt-3 pb-2 text-sm font-bold text-foreground">
                {methodOptions[0].label} payment
              </p>
            ) : (
              <div
                role="group"
                aria-labelledby="pos-payment-method"
                className="grid grid-cols-3 gap-2 px-4 pt-2 pb-3"
              >
                {methodOptions.map((pm) => {
                  const Icon = pm.icon;
                  const active = method === pm.key;
                  return (
                    <button
                      key={pm.key}
                      onClick={() => setMethod(pm.key as PaymentMethod)}
                      aria-pressed={active}
                      className={`flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2 text-xs font-bold transition-colors ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-foreground hover:bg-muted"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      <span className="wrap-anywhere">{pm.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {method === "split" && qr && (
              <SplitPaymentEditor
                total={total}
                currencySymbol={currencySymbol}
                qr={qr}
                state={splitState}
                onChange={setSplitState}
              />
            )}

            {activeMethod?.isQr && qr && (
              <PaymentQrBlock
                qr={qr}
                amount={total}
                currencySymbol={currencySymbol}
                confirmed={qrConfirmed}
                onConfirmedChange={setQrConfirmed}
              />
            )}

            {activeMethod?.isQr && !qr && (
              <div className="mx-6 mb-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
                This merchant has no payment QR uploaded yet. Add one in settings before taking QR
                payments.
              </div>
            )}

            {method === "cash" && (
              <div className="px-6 pb-4">
                <label
                  htmlFor="pos-cash-received"
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Cash received
                </label>
                <input
                  id="pos-cash-received"
                  type="number"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder="0.00"
                  min={0}
                  step="0.10"
                  className="w-full rounded-xl border border-border bg-muted/50 px-4 py-3 text-lg font-bold focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {[...new Set([total, Math.ceil(total), 10, 20, 50, 100])]
                    .filter((amount) => amount >= total)
                    .map((amt) => (
                      <button
                        key={amt}
                        onClick={() => setCashReceived(amt.toFixed(2))}
                        className="numeric min-h-[44px] rounded-lg border border-border bg-card px-1 py-2 text-xs font-bold text-foreground hover:bg-muted"
                      >
                        {amt === total ? "Exact" : formatCurrency(amt, currencySymbol)}
                      </button>
                    ))}
                </div>
                {cashAmount > 0 && cashAmount < total && (
                  <p className="mt-2 text-xs text-destructive">
                    Insufficient — need {formatCurrency(total - cashAmount, currencySymbol)} more
                  </p>
                )}
                {change > 0 && (
                  <p className="mt-2 rounded-xl bg-green-50 p-2 text-center text-sm font-bold text-green-700">
                    Change: {formatCurrency(change, currencySymbol)}
                  </p>
                )}
              </div>
            )}

            {method !== "cash" && method !== "debit" && !activeMethod?.isQr && (
              <div className="px-6 pb-4">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Reference / Transaction ID (optional)
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="e.g. TXN-123456"
                  className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            )}

            {activeMethod?.isQr && qr && (
              <div className="px-6 pb-4">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Reference / Transaction ID (optional)
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="e.g. TXN-123456"
                  className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            )}

            {method === "debit" && (
              <div className="px-6 pb-4">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Select debit account
                </label>
                {debitAccounts.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No debit accounts found</p>
                ) : (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {debitAccounts.map((account) => {
                      const balance = Number(account.balance);
                      const sufficient = balance >= total;
                      return (
                        <button
                          key={account.id}
                          onClick={() => setSelectedDebitAccount(account.id)}
                          disabled={!sufficient}
                          className={`flex w-full items-center justify-between rounded-xl border p-3 text-left text-sm transition-colors ${
                            selectedDebitAccount === account.id
                              ? "border-ink bg-ink/5"
                              : sufficient
                                ? "border-border hover:border-ink/50"
                                : "border-border opacity-40"
                          }`}
                        >
                          <div>
                            <p className="font-medium">{account.contact_name || "Walk-in"}</p>
                            {account.contact_phone && (
                              <p className="text-xs text-muted-foreground">
                                {account.contact_phone}
                              </p>
                            )}
                          </div>
                          <span
                            className={sufficient ? "font-bold text-ink" : "text-red-500 font-bold"}
                          >
                            {formatCurrency(balance, currencySymbol)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {selectedDebitAccount && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Total: {formatCurrency(total, currencySymbol)}
                  </p>
                )}
              </div>
            )}

            {(method === "card" || method === "mobile_wallet") && (
              <p className="px-6 pb-4 text-center text-xs text-muted-foreground">
                Confirm once the customer has paid. It's recorded as {PAYMENT_METHOD_LABELS[method]}
                .
              </p>
            )}
          </fieldset>
        )}
      </div>

      <footer className="shrink-0 space-y-2 border-t border-border bg-primary/5 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {error && (
          <div
            role="alert"
            className="max-h-[20dvh] overflow-y-auto rounded-lg bg-destructive/10 p-2 text-xs text-destructive"
          >
            {error}
          </div>
        )}
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            {isDineIn ? "Order total" : "Amount to pay"}
          </span>
          <span className="numeric wrap-anywhere text-right text-2xl font-extrabold tracking-tight">
            {formatCurrency(total, currencySymbol)}
          </span>
        </div>
        <button
          onClick={isDineIn ? handlePlaceOrder : handleSubmit}
          disabled={isDineIn ? !canPlace : !canSubmit}
          className="flex w-full items-center justify-center gap-2 min-h-[52px] rounded-xl bg-primary px-3 text-sm font-extrabold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-40"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {isDineIn ? "Placing order…" : "Processing payment…"}
            </>
          ) : (
            <>
              <Check className="h-4 w-4" />
              {isDineIn ? "Retry placing order" : "Confirm payment"}
            </>
          )}
        </button>
      </footer>
    </section>,
    isDineIn ? "Place order" : "Payment",
  );
}

function CheckoutDone({ onDone, disabled }: { onDone: () => void; disabled: boolean }) {
  return (
    <footer className="shrink-0 border-t border-border bg-primary/5 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <button
        onClick={onDone}
        disabled={disabled}
        className="min-h-[52px] w-full rounded-xl bg-primary text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
      >
        Done
      </button>
    </footer>
  );
}
