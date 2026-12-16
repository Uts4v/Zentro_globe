import { useState, useEffect, useMemo, useRef, type ReactNode } from "react";
import { safeUuid } from "@/shared/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import { formatCurrency, roundMoney } from "@/shared/lib/currency";
import { usePosStore } from "../store";
import {
  posCreatePayment,
  posCreateSplitPayment,
  posGetSavedOrder,
  posReceiptData,
  PosOrder,
  PosReceiptData,
  posListDebitAccounts,
  DebitAccount,
} from "../api";
import Receipt from "../printing/Receipt";
import { tableLabel } from "../printing/table-label";
import PaymentQrBlock from "./PaymentQrBlock";
import SplitPaymentEditor from "./SplitPaymentEditor";
import {
  buildSplitPaymentLegs,
  emptySplitPaymentState,
  evaluateSplitPayment,
  type SplitPaymentState,
} from "../split-payment";
import DiscountModal from "./DiscountModal";
import { hasStaffPermission } from "@/shared/lib/staff-session";
import type { PosBillPricing } from "../api";
import { PAYMENT_METHOD_LABELS } from "@/shared/lib/payment-methods";
import { isOfflineCapableMethod } from "../offline/tenders";
import { enqueueMutation } from "../offline/sync";
import { useOnlineStatus } from "../offline/hooks";
import { offlineOrders, offlinePayments, cachedServerOrders } from "../offline/db";
import {
  billFromOfflineOrder,
  orderNumber,
  receiptFromOrder,
  receiptPayment,
} from "../offline/documents";
import { isOnline as serverReachable } from "@/shared/lib/connectivity";
import {
  X,
  ChevronDown,
  Banknote,
  CreditCard,
  Smartphone,
  QrCode,
  Wallet,
  Check,
  Loader2,
  Receipt as ReceiptIcon,
  Percent,
  Split as SplitIcon,
} from "lucide-react";

type PaymentMethod = "cash" | "card" | "bank_qr" | "mobile_wallet" | "debit" | "split";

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

const METHOD_ICONS: Record<
  string,
  React.ComponentType<{ className?: string }>
> = Object.fromEntries(PAYMENT_METHODS.map((pm) => [pm.key, pm.icon]));

interface CollectPaymentSheetProps {
  order: PosOrder;
  /** Register layout and live online-only collection, shown in a modal. */
  inline?: boolean;
  verifyTableBill?: boolean;
  onClose: () => void;
  /** Receives the order's payment state as reported by the server, when known. */
  onPaid: (update?: Pick<PosOrder, "payment_status" | "payment_method" | "status">) => void;
  /** The bill changed here (discount applied, changed or removed). */
  onBillChanged?: (bill: BillFigures) => void;
}

/** The money lines of a bill that change when a discount does. */
export type BillFigures = Pick<
  PosOrder,
  "subtotal" | "discount_amount" | "tax_amount" | "tax_breakdown" | "total_amount"
>;

/** Bill figures from the server's re-pricing of an order. */
export function billFromPricing(pricing: PosBillPricing, previous: PosOrder): BillFigures {
  return {
    subtotal: pricing.subtotal,
    discount_amount: pricing.discount_total,
    tax_amount: pricing.tax_total,
    tax_breakdown: pricing.taxes ?? previous.tax_breakdown,
    total_amount: pricing.grand_total,
  };
}

export default function CollectPaymentSheet({
  order: sentOrder,
  inline = false,
  verifyTableBill = false,
  onClose,
  onPaid,
  onBillChanged,
}: CollectPaymentSheetProps) {
  // The bill can change while this sheet is open (a discount before payment),
  // so everything below reads the live copy, never the prop.
  const [order, setOrder] = useState(sentOrder);
  const [showDiscount, setShowDiscount] = useState(false);
  const merchant = usePosStore((s) => s.merchant);
  const currentWorker = usePosStore((s) => s.currentWorker);
  const device = usePosStore((s) => s.device);
  const activeShift = usePosStore((s) => s.activeShift);
  const posSettings = usePosStore((s) => s.posSettings);
  const currencySymbol = posSettings?.currency_symbol || "Rs";

  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [cashReceived, setCashReceived] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submissionInProgress = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [debitAccounts, setDebitAccounts] = useState<DebitAccount[]>([]);
  const [selectedDebitAccount, setSelectedDebitAccount] = useState<string>("");
  const [reference, setReference] = useState("");
  const [qrConfirmed, setQrConfirmed] = useState(false);
  // One id for this payment however it is sent, so a payment that reached
  // the server just before the connection dropped is not recorded twice
  // when it is queued and sent again.
  const [paymentMutationId] = useState<string>(() => safeUuid());
  const [splitState, setSplitState] = useState<SplitPaymentState>(() => emptySplitPaymentState());
  const [splitLegIds] = useState(() => ({
    qrMutationId: safeUuid(),
    cashMutationId: safeUuid(),
  }));
  const isOnline = useOnlineStatus();
  // An order still waiting to sync has no server record to pay against, so
  // its payment is queued behind it even when the connection is up.
  const localOnly = order.source === "pos_offline" && order.id <= 0;
  const queued = !isOnline || localOnly;

  useEffect(() => {
    if (method === "debit" && !queued && debitAccounts.length === 0) {
      posListDebitAccounts()
        .then(setDebitAccounts)
        .catch(() => {});
    }
  }, [method, queued]);

  // Mirrors PaymentSheet: only offer tenders this merchant accepts, never
  // offer QR without a real image behind it, and when the payment has to be
  // queued only offer tenders that can be recorded without the server.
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
    return queued ? base.filter((m) => isOfflineCapableMethod(m.key)) : base;
  }, [posSettings?.payment_methods, queued]);

  const qr = posSettings?.payment_qr ?? null;
  const qrMethod = availableMethods.find((m) => m.isQr);
  const hasCashMethod = availableMethods.some((m) => m.key === "cash");
  const methodOptions = useMemo(
    () =>
      qr && qrMethod && hasCashMethod ? [...availableMethods, SPLIT_METHOD] : availableMethods,
    [availableMethods, qr, qrMethod, hasCashMethod],
  );
  const activeMethod = methodOptions.find((m) => m.key === method);
  // A discount can still be given after the order is sent and the bill
  // printed, right up until the payment is taken.
  const canDiscount =
    Boolean(posSettings?.discounts_enabled) &&
    hasStaffPermission("discounts.apply") &&
    order.source !== "pos_offline";

  useEffect(() => {
    if (methodOptions.length > 0 && !methodOptions.some((m) => m.key === method)) {
      setMethod(methodOptions[0].key as PaymentMethod);
    }
  }, [methodOptions, method]);

  useEffect(() => {
    setQrConfirmed(false);
    setReference("");
    setSplitState(emptySplitPaymentState());
  }, [method]);

  const [receiptData, setReceiptData] = useState<PosReceiptData | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);
  const [receiptUnavailable, setReceiptUnavailable] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const discountButton = useRef<HTMLButtonElement>(null);
  const discountLayer = useRef<HTMLDivElement>(null);
  const showingReceipt = Boolean(receiptData || loadingReceipt || receiptUnavailable);

  useEffect(() => {
    if (inline && showingReceipt) heading.current?.focus({ preventScroll: true });
  }, [inline, showingReceipt]);

  useEffect(() => {
    if (inline && showDiscount) {
      discountLayer.current?.querySelector("button")?.focus({ preventScroll: true });
    }
  }, [inline, showDiscount]);

  useEffect(() => {
    if (inline) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, inline]);

  const total = Number(order.total_amount);
  const cashPresets = Array.from(new Set([total, Math.ceil(total), 10, 20, 50, 100])).filter(
    (amount) => !inline || amount >= total,
  );
  const cashAmount = parseFloat(cashReceived) || 0;
  const change = method === "cash" ? Math.max(0, cashAmount - total) : 0;
  const isCashValid = method === "cash" ? cashAmount >= total : true;
  const isDebitValid =
    method !== "debit" ||
    (selectedDebitAccount &&
      debitAccounts.find((a) => a.id === selectedDebitAccount && Number(a.balance) >= total));
  const isQrValid = !(activeMethod?.isQr && qr) || qrConfirmed;
  const splitBreakdown = evaluateSplitPayment(total, splitState);
  const isSplitValid = method !== "split" || splitBreakdown.error === null;
  const canSubmit =
    !submitting &&
    (!inline || !queued) &&
    isCashValid &&
    isDebitValid &&
    isQrValid &&
    isSplitValid &&
    methodOptions.length > 0;

  function paidUpdate() {
    return receiptData
      ? {
          payment_status: receiptData.payment_status,
          payment_method: receiptData.payment_method,
          status: receiptData.status,
        }
      : undefined;
  }

  /**
   * Record the payment on this device and queue it for the server, then show
   * the paid bill built from what is saved here.
   */
  async function payOffline(shiftId: string) {
    if (!merchant || !currentWorker || !device) return;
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
    try {
      const orderRef = String(order.uuid);
      const createdAt = new Date().toISOString();
      const amount = roundMoney(total);
      const changeAmount = method === "cash" ? roundMoney(change) : 0;
      const externalReference = reference.trim();
      const split = isSplit
        ? buildSplitPaymentLegs(total, splitState, qrMethod!.key, splitLegIds)
        : null;
      const legs = split
        ? [
            {
              id: splitLegIds.qrMutationId,
              method: qrMethod!.key,
              amount: split.payments[0].amount,
              change: 0,
              reference: splitState.reference.trim(),
            },
            {
              id: splitLegIds.cashMutationId,
              method: "cash",
              amount: split.payments[1].amount,
              change: splitBreakdown.change,
              reference: "",
            },
          ]
        : [
            {
              id: paymentMutationId,
              method,
              amount,
              change: changeAmount,
              reference: externalReference,
            },
          ];

      for (const leg of legs) {
        await offlinePayments.save({
          id: leg.id,
          order_id: orderRef,
          payment_method: leg.method,
          amount: roundMoney(leg.amount),
          change_amount: roundMoney(leg.change),
          external_reference: leg.reference || undefined,
          shift_id: shiftId,
          worker_id: currentWorker.id,
          device_id: device.id,
          status: "pending_sync",
          created_at: createdAt,
        });
      }

      if (split) {
        await enqueueMutation(
          "payment",
          "/pos/payment/split/",
          "POST",
          {
            order_id: orderRef,
            shift_id: shiftId,
            worker_id: currentWorker.id,
            device_id: device.id,
            payments: legs.map((leg) => ({
              payment_method: leg.method,
              amount: roundMoney(leg.amount),
              external_reference: leg.reference || undefined,
              client_mutation_id: leg.id,
            })),
            change_amount: roundMoney(splitBreakdown.change),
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
            order_id: orderRef,
            shift_id: shiftId,
            worker_id: currentWorker.id,
            device_id: device.id,
            payment_method: method,
            amount,
            change_amount: changeAmount,
            external_reference: externalReference || undefined,
            client_mutation_id: paymentMutationId,
            client_created_at: createdAt,
          },
          paymentMutationId,
        );
      }

      const paid = {
        payments: legs.map((leg) =>
          receiptPayment(
            leg.method,
            String(roundMoney(leg.amount)),
            String(roundMoney(leg.change)),
            leg.reference,
          ),
        ),
        total_paid: split
          ? String(roundMoney(legs.reduce((sum, leg) => sum + leg.amount, 0)))
          : String(method === "cash" ? roundMoney(cashAmount) : amount),
        change: split ? String(roundMoney(splitBreakdown.change)) : String(changeAmount),
        payment_status: "paid",
        payment_method: split ? "split" : method,
        // The server completes an order when it is paid in full.
        status: order.status === "cancelled" ? order.status : "completed",
        is_offline_receipt: true,
        sync_status: "pending",
      };

      const captured = await offlineOrders.get(orderRef);
      if (captured) {
        // Taken on this device: its saved bill is the record of the payment.
        const bill = { ...billFromOfflineOrder(captured, merchant), ...paid };
        await offlineOrders.save({ ...captured, bill, order_status: paid.status });
        setReceiptData(bill);
      } else {
        cachedServerOrders.update(orderRef, {
          payment_status: paid.payment_status,
          payment_method: paid.payment_method,
          status: paid.status,
        });
        setReceiptData({ ...receiptFromOrder(order, merchant), ...paid, type: "receipt" });
      }
    } catch (err: any) {
      setError(err?.message || "Could not save the payment on this device.");
    }
  }

  async function handleSubmit() {
    if (!canSubmit || !merchant || !currentWorker || !device || submissionInProgress.current)
      return;
    if (!activeShift) {
      setError("Open a cash shift before collecting payment.");
      return;
    }

    submissionInProgress.current = true;
    setSubmitting(true);
    setError(null);

    try {
      try {
        let expectedVersion: number | undefined;
        if (verifyTableBill) {
          if (!serverReachable()) throw new Error("Reconnect before collecting payment here.");
          const bill = await posGetSavedOrder(order.uuid);
          if (
            !bill ||
            bill.table_id !== order.table_id ||
            bill.payment_status !== "unpaid" ||
            Number(bill.total_amount) !== total
          ) {
            throw new Error("This bill changed. Go back and reopen it before taking payment.");
          }
          expectedVersion = bill.version;
        } else if (inline) {
          if (!serverReachable()) throw new Error("Reconnect before collecting payment here.");
          const bill = await posReceiptData(order.uuid);
          if (
            bill.payment_status !== "unpaid" ||
            ["cancelled", "refunded"].includes(bill.status) ||
            Number(bill.total_amount) !== total
          ) {
            throw new Error("This bill changed. Go back and reopen it before taking payment.");
          }
        } else if (localOnly || !serverReachable()) {
          await payOffline(activeShift.id);
          return;
        }
        if (method === "split") {
          if (!qrMethod) throw new Error("No QR payment method is configured.");
          const split = buildSplitPaymentLegs(total, splitState, qrMethod.key, splitLegIds);
          await posCreateSplitPayment({
            order_id: String(order.uuid),
            expected_order_version: expectedVersion,
            shift_id: activeShift.id,
            worker_id: currentWorker.id,
            device_id: device.id,
            ...split,
            client_mutation_id: paymentMutationId,
            client_created_at: new Date().toISOString(),
          });
        } else {
          await posCreatePayment({
            order_id: String(order.uuid),
            expected_order_version: expectedVersion,
            shift_id: activeShift.id,
            worker_id: currentWorker.id,
            device_id: device.id,
            payment_method: method,
            amount: roundMoney(total),
            change_amount: method === "cash" ? roundMoney(change) : 0,
            debit_account_id: method === "debit" ? selectedDebitAccount : undefined,
            // Recorded for the merchant's own reconciliation; never required.
            external_reference: reference.trim() || undefined,
            client_mutation_id: paymentMutationId,
          });
        }
      } catch (err: any) {
        // The server never answered: keep the payment here rather than lose it.
        if (!inline && !serverReachable()) await payOffline(activeShift.id);
        else setError(err?.message || "Payment failed. Please try again.");
        return;
      }

      setLoadingReceipt(true);
      try {
        const receipt = await posReceiptData(String(order.uuid));
        setReceiptData(receipt);
      } catch {
        if (inline) setReceiptUnavailable(true);
        else onPaid();
      } finally {
        setLoadingReceipt(false);
      }
    } finally {
      submissionInProgress.current = false;
      setSubmitting(false);
    }
  }

  const discount = showDiscount && (
    <DiscountModal
      open
      contained={inline}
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
      onClose={() => {
        setShowDiscount(false);
        if (inline) {
          requestAnimationFrame(() => discountButton.current?.focus({ preventScroll: true }));
        }
      }}
      onApplied={(pricing) => {
        if (!pricing) return;
        const bill = billFromPricing(pricing, order);
        setOrder((prev) => ({ ...prev, ...bill }));
        // Cash typed for the old total no longer matches the new one.
        setCashReceived("");
        onBillChanged?.(bill);
      }}
    />
  );

  function renderPayment(content: ReactNode, title: string) {
    if (!inline) return content;
    return (
      <Dialog
        open
        onOpenChange={(next) => {
          if (!next && !submissionInProgress.current && !showingReceipt && !showDiscount) onClose();
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl flex-col gap-0 overflow-hidden rounded-xl p-0"
          onPointerDownOutside={(event) => event.preventDefault()}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            heading.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <DialogTitle className="sr-only">{title}</DialogTitle>
          {content}
          {discount && <div ref={discountLayer}>{discount}</div>}
        </DialogContent>
      </Dialog>
    );
  }

  // Receipt view after payment
  if (showingReceipt) {
    return renderPayment(
      <div
        role={inline ? undefined : "dialog"}
        aria-modal={inline ? undefined : true}
        aria-labelledby="collect-payment-receipt-title"
        className={
          inline
            ? "flex min-h-0 flex-1 flex-col"
            : "fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
        }
      >
        <div
          className={
            inline
              ? "flex min-h-0 flex-1 flex-col bg-card"
              : "mx-4 flex max-h-[90vh] w-full max-w-2xl flex-col rounded-3xl bg-card shadow-2xl"
          }
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <ReceiptIcon className="h-5 w-5 text-ink" />
              <h3
                id="collect-payment-receipt-title"
                ref={heading}
                tabIndex={inline ? -1 : undefined}
                className="text-base font-bold text-foreground"
              >
                Payment Complete
              </h3>
            </div>
            {!inline && (
              <button
                aria-label="Close"
                onClick={() => {
                  const update = paidUpdate();
                  setReceiptData(null);
                  onClose();
                  onPaid(update);
                }}
                className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-center gap-3 bg-green-50 px-6 py-3">
            <div className="grid h-8 w-8 place-items-center rounded-full bg-green-100">
              <Check className="h-4 w-4 text-green-600" />
            </div>
            <div>
              <p className="text-sm font-bold text-green-800">Payment successful</p>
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
          </div>

          <div className="min-h-0 flex-1 overflow-auto p-4">
            {loadingReceipt ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                <span className="ml-2 text-sm text-muted-foreground">Loading receipt...</span>
              </div>
            ) : receiptData ? (
              <div
                className={
                  inline ? "mx-auto w-fit max-w-full overflow-x-auto" : "flex justify-center"
                }
              >
                <Receipt
                  data={receiptData}
                  showPrintButton={true}
                  currencySymbol={currencySymbol}
                />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Payment was recorded. Reopen the receipt from Orders.
              </p>
            )}
          </div>

          <div className="flex shrink-0 gap-3 border-t border-border px-4 py-3">
            <button
              disabled={inline && submitting}
              onClick={() => {
                const update = paidUpdate();
                setReceiptData(null);
                if (!inline) onClose();
                onPaid(update);
              }}
              className="flex-1 rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
            >
              Done
            </button>
          </div>
        </div>
      </div>,
      "Payment complete",
    );
  }

  const table = inline ? tableLabel(order.table_name_snapshot, order.table_number_snapshot) : null;

  // Payment form
  return renderPayment(
    <div
      role={inline ? undefined : "dialog"}
      aria-modal={inline ? undefined : true}
      aria-labelledby="collect-payment-title"
      inert={inline && showDiscount}
      className={
        inline
          ? "flex min-h-0 flex-1 flex-col"
          : "fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      }
    >
      {!inline && (
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      )}

      <div
        className={
          inline
            ? "flex min-h-0 flex-1 flex-col"
            : "relative max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-card shadow-2xl sm:rounded-3xl"
        }
      >
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-b border-border ${inline ? "bg-primary/5 py-4 pr-12 pl-4" : "px-6 py-4"}`}
        >
          <div className="min-w-0 flex-1">
            <h3
              id="collect-payment-title"
              ref={heading}
              tabIndex={inline ? -1 : undefined}
              className="text-base font-bold text-foreground"
            >
              Collect Payment — Order {orderNumber(order)}
            </h3>
            {table && (
              <p className="mt-1 wrap-anywhere text-sm font-semibold text-primary">Table {table}</p>
            )}
          </div>
          {!inline && (
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="grid size-[44px] shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className={inline ? "min-h-0 flex-1 overflow-y-auto overscroll-contain" : undefined}>
          {inline && (
            <details className="group border-b border-border px-4">
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                Order items
                <ChevronDown className="size-4 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <ul className="space-y-1 pb-3 text-sm">
                {order.items.map((item) => (
                  <li key={item.id} className="wrap-anywhere">
                    {item.quantity}× {item.name}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div className="border-b border-border px-6 py-4">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="numeric">
                  {formatCurrency(Number(order.subtotal), currencySymbol)}
                </span>
              </div>
              {Number(order.discount_amount) > 0 && (
                <div className="flex justify-between text-success">
                  <span>Discount</span>
                  <span className="numeric">
                    -{formatCurrency(Number(order.discount_amount), currencySymbol)}
                  </span>
                </div>
              )}
              {(order.tax_breakdown ?? []).length > 0
                ? (order.tax_breakdown ?? []).map((tax, i) => (
                    <div key={i} className="flex justify-between text-muted-foreground">
                      <span>
                        {tax.name} ({Number(tax.rate)}%)
                      </span>
                      <span className="numeric">
                        {formatCurrency(Number(tax.amount), currencySymbol)}
                      </span>
                    </div>
                  ))
                : Number(order.tax_amount) > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Tax</span>
                      <span className="numeric">
                        {formatCurrency(Number(order.tax_amount), currencySymbol)}
                      </span>
                    </div>
                  )}
            </div>
            {!inline && (
              <div className="mt-3 text-center">
                <p className="text-xs text-muted-foreground">Amount to pay</p>
                <p className="numeric mt-1 text-3xl font-bold tracking-tight text-ink">
                  {formatCurrency(total, currencySymbol)}
                </p>
              </div>
            )}
            {canDiscount && (
              <button
                ref={discountButton}
                type="button"
                onClick={() => setShowDiscount(true)}
                disabled={queued}
                title={queued ? "Needs a connection — not available offline" : undefined}
                className="mx-auto mt-3 flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Percent className="h-4 w-4" aria-hidden="true" />
                {Number(order.discount_amount) > 0 ? "Edit Discount" : "Apply Discount"}
              </button>
            )}
          </div>

          {!inline && discount}

          {inline && (
            <h4 className="px-4 pt-3 text-sm font-bold text-foreground">Payment method</h4>
          )}

          {inline && methodOptions.length === 1 ? (
            <p className="px-4 pt-3 pb-2 text-sm font-bold text-foreground">
              {methodOptions[0].label} payment
            </p>
          ) : (
            <div
              role="group"
              aria-label="Payment method"
              className={`grid grid-cols-3 gap-2 ${inline ? "px-4 pt-2 pb-3" : "px-6 py-4 sm:grid-cols-5"}`}
            >
              {methodOptions.map((pm) => {
                const Icon = pm.icon;
                const active = method === pm.key;
                return (
                  <button
                    key={pm.key}
                    onClick={() => setMethod(pm.key as PaymentMethod)}
                    aria-pressed={active}
                    className={`flex flex-col items-center gap-1.5 rounded-xl p-3 text-xs font-medium transition-colors ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="truncate">{pm.label}</span>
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
            <div className={inline ? "px-4 pb-4" : "px-6 pb-4"}>
              <label
                htmlFor="pos-bill-cash"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Cash received
              </label>
              <input
                id="pos-bill-cash"
                type="number"
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                placeholder="0.00"
                min={0}
                step="0.10"
                className="w-full rounded-xl border border-border bg-muted/50 px-4 py-3 text-lg font-bold focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
              />
              <div className={inline ? "mt-2 grid grid-cols-3 gap-2" : "mt-2 flex gap-2"}>
                {cashPresets.map((amt) => (
                  <button
                    key={amt}
                    onClick={() => setCashReceived(amt.toFixed(2))}
                    className="min-h-[44px] flex-1 rounded-lg bg-muted px-1 py-2.5 text-xs font-medium text-muted-foreground hover:bg-muted/80"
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

          {method !== "cash" && method !== "debit" && (
            <div className="px-6 pb-4">
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Reference / Transaction ID (optional)
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. TXN-123456"
                className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-sm focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
              />
            </div>
          )}

          {method === "debit" && (
            <div className="px-6 pb-4">
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Select debit account
              </label>{" "}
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
                            <p className="text-xs text-muted-foreground">{account.contact_phone}</p>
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
            </div>
          )}

          {(method === "card" || method === "mobile_wallet") && (
            <p className="px-6 pb-4 text-center text-xs text-muted-foreground">
              Confirm once the customer has paid. It's recorded as {PAYMENT_METHOD_LABELS[method]}.
            </p>
          )}
        </div>
        <div
          className={
            inline
              ? "shrink-0 space-y-2 border-t border-dashed border-primary/25 bg-primary/5 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
              : "space-y-2 px-6 pb-6"
          }
        >
          {(error || (inline && queued)) && (
            <p
              role="alert"
              className="max-h-[20dvh] overflow-y-auto rounded-lg bg-destructive/10 p-2 text-xs text-destructive"
            >
              {error ?? "Reconnect before collecting payment here."}
            </p>
          )}
          {inline && (
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-bold text-muted-foreground uppercase">
                Amount to pay
              </span>
              <span className="numeric wrap-anywhere text-right text-2xl font-extrabold">
                {formatCurrency(total, currencySymbol)}
              </span>
            </div>
          )}
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-40"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Check className="h-4 w-4" />
                {inline
                  ? "Confirm payment"
                  : `Confirm Payment — ${formatCurrency(total, currencySymbol)}`}
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    `Collect Payment — Order ${orderNumber(order)}`,
  );
}
