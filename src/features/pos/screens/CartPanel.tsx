import { usePosStore, cartToOrderItems } from "../store";
import { useState, useMemo, useEffect } from "react";
import { PosReceiptData, PosCustomer, posAuthorizeFreeItem, posCreateOrder } from "../api";
import FreeItemPinDialog from "./FreeItemPinDialog";
import { toast } from "sonner";
import { safeUuid } from "@/shared/lib/utils";
import { formatCurrency } from "@/shared/lib/currency";
import { usePosCartPricing } from "../hooks/usePosCartPricing";
import { usePendingOfferRefresh } from "../offers";
import { lineSelectionsText } from "@/shared/lib/menu-utils";
import CustomerSearchModal from "./CustomerSearchModal";
import TableSelector from "./TableSelector";
import {
  Minus,
  Plus,
  Trash2,
  MessageSquare,
  ShoppingBag,
  Percent,
  Ticket,
  FileText,
  User,
  ChevronRight,
  Check,
  Gift,
  Star,
  Pencil,
  PackageMinus,
  Sparkles,
} from "lucide-react";
import ProductDetailSheet, {
  type ProductDraft,
} from "@/features/catalog/components/ProductDetailSheet";
import CustomItemSheet, { type CustomItemDraft } from "./CustomItemSheet";
import type { MenuItemSelectable } from "@/shared/types/api.types";
import MinusStockModal from "./MinusStockModal";
import { useOnlineStatus } from "../offline/hooks";
import { hasStaffPermission } from "@/shared/lib/staff-session";
import { receiptToEscPos } from "../printing/escpos";
import { dispatchPrint } from "../printing/print-bridge";

interface CartPanelProps {
  onCheckout: () => void;
  onDiscount: () => void;
  onRedeemOffer: () => void;
}

export default function CartPanel({ onCheckout, onDiscount, onRedeemOffer }: CartPanelProps) {
  const cart = usePosStore((s) => s.cart);
  const cartNotes = usePosStore((s) => s.cartNotes);
  const fulfillmentType = usePosStore((s) => s.fulfillmentType);
  const posSettings = usePosStore((s) => s.posSettings);
  const canCreateOrders = hasStaffPermission("orders.create");
  const canAddCustom = hasStaffPermission("items.custom");
  const canApplyDiscount = hasStaffPermission("discounts.apply");
  const canManageCustomers = hasStaffPermission("customers.manage");
  const canManageRewards = hasStaffPermission("rewards.manage");
  // Free items: the merchant switches them on, the role must allow them and,
  // when the merchant set one, the PIN is asked for. The server checks all three.
  const canGiveFree = Boolean(posSettings?.free_items_enabled) && hasStaffPermission("items.free");
  const freePinNeeded = Boolean(posSettings?.free_item_pin_set);
  const setCartItemFree = usePosStore((s) => s.setCartItemFree);
  const freeItemPin = usePosStore((s) => s.freeItemPin);
  const setFreeItemPin = usePosStore((s) => s.setFreeItemPin);
  const [freePinFor, setFreePinFor] = useState<{ idx: number; name: string } | null>(null);
  const [staffFreePin, setStaffFreePin] = useState("");
  const merchant = usePosStore((s) => s.merchant);
  const currentWorker = usePosStore((s) => s.currentWorker);
  const device = usePosStore((s) => s.device);
  const menu = usePosStore((s) => s.menu);
  const tables = usePosStore((s) => s.tables);
  const selectedTableId = usePosStore((s) => s.selectedTableId);
  const addItemToCart = usePosStore((s) => s.addItemToCart);
  const updateCartItemQty = usePosStore((s) => s.updateCartItemQty);
  const updateCartItem = usePosStore((s) => s.updateCartItem);
  const removeItemFromCart = usePosStore((s) => s.removeItemFromCart);
  const clearCart = usePosStore((s) => s.clearCart);
  const setCartNotes = usePosStore((s) => s.setCartNotes);
  const setFulfillmentType = usePosStore((s) => s.setFulfillmentType);
  const setSelectedTable = usePosStore((s) => s.setSelectedTable);
  const selectedCustomerId = usePosStore((s) => s.selectedCustomerId);
  const setSelectedCustomer = usePosStore((s) => s.setSelectedCustomer);
  const pendingDiscount = usePosStore((s) => s.pendingDiscount);
  const setPendingDiscount = usePosStore((s) => s.setPendingDiscount);
  const pendingOffer = usePosStore((s) => s.pendingOffer);
  const setPendingOffer = usePosStore((s) => s.setPendingOffer);
  usePendingOfferRefresh();
  // Customers, discounts, offers, staff comps and stock all live on the
  // server, so those controls are switched off while it cannot be reached.
  const offline = !useOnlineStatus();
  const offlineTitle = offline ? "Needs a connection — not available offline" : undefined;

  const currencySymbol = posSettings?.currency_symbol || "Rs";

  const [showNotes, setShowNotes] = useState(false);
  const [printingBill, setPrintingBill] = useState(false);
  const [showCustomerSearch, setShowCustomerSearch] = useState(false);
  const [pickedCustomer, setPickedCustomer] = useState<PosCustomer | null>(null);
  // clearCart() drops the store's customer after an order is placed; only show
  // the card while that customer is still the one attached to the cart.
  const linkedCustomer =
    pickedCustomer && pickedCustomer.id === selectedCustomerId ? pickedCustomer : null;
  const activeShift = usePosStore((s) => s.activeShift);
  const [showFreeConfirm, setShowFreeConfirm] = useState(false);
  const [freeOrderLoading, setFreeOrderLoading] = useState(false);
  const [freeOrderError, setFreeOrderError] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [showCustomSheet, setShowCustomSheet] = useState(false);
  const [showMinusStock, setShowMinusStock] = useState(false);
  const [selectedMinusStockItem, setSelectedMinusStockItem] = useState<{
    name: string;
    menu_item_id?: number | null;
    quantity?: number;
  } | null>(null);

  const menuItemById = useMemo(() => {
    const map = new Map<number, MenuItemSelectable>();
    if (menu) {
      for (const items of Object.values(menu.categories)) {
        for (const it of items) map.set(it.id, it);
      }
    }
    return map;
  }, [menu]);

  useEffect(() => {
    if (!showFreeConfirm) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowFreeConfirm(false);
        setFreeOrderError(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showFreeConfirm]);

  // Preview only: the order is priced by the server when it is created.
  const pricing = usePosCartPricing();
  const subtotal = pricing.subtotalValue;
  const tax = pricing.taxValue;
  const total = pricing.totalValue;
  const taxBreakdown = pricing.taxes;
  const discountLabel = pendingDiscount
    ? pendingDiscount.type === "percentage"
      ? `Discount (${pendingDiscount.value}%)`
      : "Discount"
    : "Discount";
  const selectedTable = tables.find((t) => t.id === selectedTableId);
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const isEmpty = cart.length === 0;
  const editingLine = cart.find((item) => item.key === editingKey) ?? null;
  const editingMenuItem = editingLine
    ? editingLine.menu_item_id != null
      ? (menuItemById.get(editingLine.menu_item_id) ?? null)
      : null
    : null;

  function handleEditLine(draft: ProductDraft) {
    if (!editingLine) return;
    updateCartItem(editingLine.key, {
      menu_item_id: Number(draft.itemId),
      name: editingMenuItem?.name ?? editingLine.name,
      price: draft.unitPrice,
      quantity: draft.qty,
      subtotal: draft.unitPrice * draft.qty,
      selections: draft.selections,
      special_instructions: draft.specialInstructions,
    });
    setEditingKey(null);
  }

  /** Add a one-off custom line the cashier priced by hand. */
  function handleAddCustom(draft: CustomItemDraft) {
    addItemToCart({
      key: `custom:${safeUuid()}`,
      menu_item_id: null,
      name: draft.name,
      price: draft.price,
      quantity: draft.quantity,
      subtotal: draft.price * draft.quantity,
      selections: [],
      special_instructions: draft.special_instructions,
      is_custom: true,
    });
  }

  /** Update a custom line, keeping its key so it stays a distinct line. */
  function handleEditCustom(draft: CustomItemDraft) {
    if (!editingLine) return;
    updateCartItem(editingLine.key, {
      key: editingLine.key,
      menu_item_id: null,
      name: draft.name,
      price: draft.price,
      quantity: draft.quantity,
      subtotal: draft.price * draft.quantity,
      selections: [],
      special_instructions: draft.special_instructions,
      is_custom: true,
      is_free: editingLine.is_free,
    });
    setEditingKey(null);
  }

  async function handlePrintBill() {
    if (isEmpty) return;
    setPrintingBill(true);

    // Build a bill receipt from cart data
    const billData: PosReceiptData = {
      type: "bill",
      order_id: 0,
      order_uuid: "",
      order_number: "DRAFT",
      kot_number: null,
      status: "pending",
      source: "pos",
      created_at: new Date().toISOString(),
      client_created_at: null,
      merchant: {
        id: 0,
        name: merchant?.business_name ?? "ZENTRO",
        address: merchant?.address ?? "",
        phone: merchant?.phone ?? "",
        logo_url: merchant?.logo_url ?? "",
        gst_number: merchant?.gst_number ?? posSettings?.gst_number ?? "",
        tagline: merchant?.tagline ?? "",
        footer_text: merchant?.receipt_footer_text ?? "",
      },
      table: selectedTable
        ? { name: selectedTable.name, number: selectedTable.table_number }
        : null,
      fulfillment_type: fulfillmentType,
      customer_name: linkedCustomer?.full_name ?? null,
      worker_name: currentWorker?.display_name ?? null,
      items: cart.map((item) => ({
        name: item.name,
        price: String(item.price),
        quantity: item.quantity,
        subtotal: String(item.subtotal),
      })),
      subtotal: pricing.subtotal,
      discounts: pendingDiscount
        ? [
            {
              type: pendingDiscount.type,
              value: String(pendingDiscount.value),
              amount: pricing.discountTotal,
              reason: pendingDiscount.reason,
              authorized_by: null,
            },
          ]
        : [],
      discount_amount: pricing.discountTotal,
      tax_amount: pricing.taxTotal,
      tax_breakdown: taxBreakdown,
      service_charge: pricing.chargeTotal,
      total_amount: pricing.grandTotal,
      payments: [],
      total_paid: "0.00",
      change: "0.00",
      payment_status: "unpaid",
      payment_method: "",
      is_offline_receipt: false,
      sync_status: "synced",
    };

    // Routed printers (e.g. reception only) get the draft bill silently via
    // the print bridge; the popup below is the fallback path.
    try {
      const { mode } = await dispatchPrint("bill", (paper) => receiptToEscPos(billData, paper));
      if (mode === "bridge") {
        setPrintingBill(false);
        return;
      }
    } catch {
      // bridge dispatch never throws — kept defensive so a broken settings
      // payload can never take the draft bill down with it
    }

    // Open print window with bill content
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setPrintingBill(false);
      return;
    }
    const receiptHtml = `
      <div style="font-family: 'Courier New', monospace; font-size: 12px; line-height: 1.35; width: 72mm; padding: 4mm; color: #000; background: #fff;">
        <div style="text-align: center; margin-bottom: 8px; width: 100%;">
          ${billData.merchant.logo_url ? `<img src="${billData.merchant.logo_url}" alt="" style="height: 48px; width: 48px; object-fit: contain; display: block; margin: 0 auto 4px auto;" />` : ""}
          <p style="font-size: 16px; font-weight: bold; margin: 0 0 2px 0; text-align: center;">${billData.merchant.name}</p>
          ${billData.merchant.tagline ? `<p style="font-size: 11px; font-style: italic; color: #333; margin: 1px 0 2px 0; text-align: center;">${billData.merchant.tagline}</p>` : ""}
          ${billData.merchant.gst_number ? `<p style="font-size: 11px; font-weight: bold; margin: 2px 0; text-align: center;">GST: ${billData.merchant.gst_number}</p>` : ""}
          ${billData.merchant.address ? `<p style="font-size: 11px; color: #444; margin: 2px 0; text-align: center;">${billData.merchant.address}</p>` : ""}
          ${billData.merchant.phone ? `<p style="font-size: 11px; color: #444; margin: 2px 0; text-align: center;">Phone: ${billData.merchant.phone}</p>` : ""}
          <p style="font-size: 10px; color: #666; margin: 3px 0 0 0; text-align: center;">** DRAFT BILL **</p>
        </div>
        <hr style="border: none; border-top: 1px dashed #000; margin: 6px 0;">
        <div style="font-size: 11px;">
          <div style="display: flex; justify-content: space-between;"><span>Date</span><span>${new Date().toLocaleString("en-MY")}</span></div>
          <div style="display: flex; justify-content: space-between;"><span>Type</span><span>${billData.fulfillment_type}</span></div>
          ${billData.table ? `<div style="display: flex; justify-content: space-between;"><span>Table</span><span>${billData.table.name || "#" + billData.table.number}</span></div>` : ""}
          ${billData.worker_name ? `<div style="display: flex; justify-content: space-between;"><span>Served by</span><span>${billData.worker_name}</span></div>` : ""}
          ${billData.customer_name ? `<div style="display: flex; justify-content: space-between;"><span>Customer</span><span>${billData.customer_name}</span></div>` : ""}
        </div>
        <hr style="border: none; border-top: 2px solid #000; margin: 8px 0;">
        <div style="font-size: 11px;">
          ${billData.items
            .map(
              (item) => `
            <div style="display: flex; justify-content: space-between; margin-bottom: 3px;">
              <span style="font-weight: bold;">${item.quantity}x ${item.name}</span>
              <span>${Number(item.price) === 0 ? "FREE" : formatCurrency(Number(item.subtotal), currencySymbol)}</span>
            </div>
            ${item.quantity > 1 && Number(item.price) > 0 ? `<div style="text-align: right; font-size: 10px; color: #666;">@ ${formatCurrency(Number(item.price), currencySymbol)} each</div>` : ""}
          `,
            )
            .join("")}
        </div>
        <hr style="border: none; border-top: 1px dashed #000; margin: 6px 0;">
        <div style="font-size: 11px;">
          <div style="display: flex; justify-content: space-between;"><span>Subtotal</span><span>${formatCurrency(subtotal, currencySymbol)}</span></div>
          ${pricing.discountValue > 0 ? `<div style="display: flex; justify-content: space-between;"><span>${discountLabel}</span><span>-${formatCurrency(pricing.discountValue, currencySymbol)}</span></div>` : ""}
          ${pricing.chargeValue > 0 ? `<div style="display: flex; justify-content: space-between;"><span>Service charge</span><span>${formatCurrency(pricing.chargeValue, currencySymbol)}</span></div>` : ""}
          ${taxBreakdown.map((item) => `<div style="display: flex; justify-content: space-between;"><span>${item.name} (${item.rate}%)</span><span>${formatCurrency(item.amount, currencySymbol)}</span></div>`).join("")}
          <hr style="border: none; border-top: 2px solid #000; margin: 6px 0;">
          <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 14px;">
            <span>TOTAL</span><span>${formatCurrency(total, currencySymbol)}</span>
          </div>
        </div>
        <hr style="border: none; border-top: 1px dashed #000; margin: 8px 0;">
        <div style="text-align: center; font-size: 11px; font-weight: bold;">** AWAITING PAYMENT **</div>
        ${billData.merchant.footer_text ? `<p style="font-size: 11px; margin: 6px 0 0 0; text-align: center; white-space: pre-wrap;">${billData.merchant.footer_text}</p>` : ""}
      </div>
    `;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html><head><title>Bill - ${billData.merchant.name}</title>
      <style>
        @page { size: 80mm auto; margin: 3mm; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { width: 72mm; }
        @media print {
          html, body { width: 72mm; }
          .no-print { display: none !important; }
        }
      </style>
      </head><body>
        <div class="no-print" style="padding: 8px; text-align: center; border-bottom: 1px solid #ccc; margin-bottom: 8px;">
          <button onclick="window.print(); window.close();" style="padding: 8px 16px; font-size: 14px; cursor: pointer; background: #1a1a1a; color: white; border: none; border-radius: 8px;">Print Bill</button>
        </div>
        ${receiptHtml}
      </body></html>
    `);
    printWindow.document.close();
    setPrintingBill(false);
  }

  /** Give one cart line free (or charge it again). */
  async function toggleFree(idx: number) {
    const line = cart[idx];
    if (!line) return;
    if (line.is_free) {
      setCartItemFree(idx, false);
      return;
    }
    if (freePinNeeded && !freeItemPin) {
      setFreePinFor({ idx, name: line.name });
      return;
    }
    try {
      await posAuthorizeFreeItem({
        worker_id: currentWorker?.id,
        pin: freeItemPin ?? undefined,
      });
      setCartItemFree(idx, true);
    } catch (err: unknown) {
      setFreeItemPin(null);
      toast.error(err instanceof Error && err.message ? err.message : "Could not give this free.");
    }
  }

  async function handleStaffFreeOrder() {
    if (!merchant || !currentWorker || !device || cart.length === 0) return;
    setFreeOrderLoading(true);
    setFreeOrderError(null);
    try {
      await posCreateOrder({
        merchant_id: merchant.id,
        items: cartToOrderItems(cart),
        notes: `Staff free order — ${cartNotes || "No notes"}`,
        fulfillment_type: fulfillmentType,
        free_item_pin: staffFreePin || undefined,
        order_type: "staff_comp",
        shift_id: activeShift?.id ?? undefined,
        worker_id: currentWorker.id,
        device_id: device.id,
        client_mutation_id: safeUuid(),
      });
      clearCart();
      setShowFreeConfirm(false);
      setStaffFreePin("");
    } catch (err: any) {
      setFreeOrderError(err?.message || "Failed to create free order");
    } finally {
      setFreeOrderLoading(false);
    }
  }

  return (
    <section aria-label="Current order" className="flex h-full min-h-0 flex-col bg-card">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* ── Header ── */}
        <div className="space-y-3 border-b border-border px-4 py-4 sm:px-5">
          <div className="flex min-h-[44px] items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h2 className="text-xl leading-tight font-extrabold tracking-tight text-foreground">
                Current order
              </h2>
              {!isEmpty && (
                <span className="numeric shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold text-foreground">
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </span>
              )}
            </div>
            {!isEmpty && (
              <button
                onClick={clearCart}
                className="min-h-[44px] shrink-0 rounded-lg px-2 text-xs font-bold text-destructive transition-colors hover:bg-destructive/10"
              >
                Clear
              </button>
            )}
          </div>

          {/* Order type segmented control */}
          <div
            role="group"
            aria-label="Order type"
            className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-muted/60 p-1"
          >
            {[
              { key: "dine-in", label: "Dine in" },
              { key: "takeaway", label: "Takeaway" },
              { key: "delivery", label: "Delivery" },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => {
                  setFulfillmentType(key);
                  if (key !== "dine-in") setSelectedTable(null);
                }}
                aria-pressed={fulfillmentType === key}
                className={`min-h-[44px] rounded-lg px-1 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
                  fulfillmentType === key
                    ? "bg-primary text-primary-foreground focus-visible:outline-primary-foreground"
                    : "text-foreground hover:bg-card"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Table selector for dine-in */}
          {fulfillmentType === "dine-in" && tables.length > 0 && <TableSelector />}

          {/* Customer link */}
          <div>
            {linkedCustomer ? (
              <div className="flex items-center gap-2.5 rounded-xl border border-primary/20 bg-primary/4 px-3 py-2">
                <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <User className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {linkedCustomer.full_name}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {linkedCustomer.phone || linkedCustomer.email || "No contact"}
                    {linkedCustomer.membership_number && ` · ${linkedCustomer.membership_number}`}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-xs">
                    <span className="flex items-center gap-1 font-semibold text-amber-600">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {linkedCustomer.loyalty_points} pts
                    </span>
                    <span className="text-muted-foreground">
                      {linkedCustomer.total_orders}{" "}
                      {linkedCustomer.total_orders === 1 ? "previous order" : "previous orders"}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button
                    onClick={() => setShowCustomerSearch(true)}
                    disabled={offline}
                    title={offlineTitle}
                    className="min-h-[44px] rounded-lg px-2 text-right text-xs font-bold text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Change
                  </button>
                  <button
                    onClick={() => {
                      setPickedCustomer(null);
                      setSelectedCustomer(null);
                    }}
                    className="min-h-[44px] rounded-lg px-2 text-right text-xs font-semibold text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowCustomerSearch(true)}
                disabled={offline || !canManageCustomers}
                title={!canManageCustomers ? "No permission to manage customers" : offlineTitle}
                className="flex min-h-[48px] w-full items-center gap-2.5 rounded-lg border border-border bg-card px-3 text-left transition-colors hover:border-primary/30 hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-card"
              >
                <div className="grid size-7 shrink-0 place-items-center rounded-md bg-muted">
                  <User className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">Link customer</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            )}
          </div>
        </div>

        {/* Customer Search Modal */}
        {showCustomerSearch && (
          <CustomerSearchModal
            onSelect={(customer) => {
              setPickedCustomer(customer);
              setSelectedCustomer(customer.id || null);
              setShowCustomerSearch(false);
            }}
            onClose={() => setShowCustomerSearch(false)}
          />
        )}

        {/* --- Order items --- */}
        <div className="border-b border-border">
          {isEmpty ? (
            <div className="m-4 flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/25 px-3 py-4 text-center sm:mx-5">
              <ShoppingBag className="mb-2 size-5 text-primary" aria-hidden="true" />
              <p className="text-sm font-bold text-foreground">No items yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Tap a menu item to start the order.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {cart.map((item, idx) => {
                const meta =
                  item.menu_item_id != null ? menuItemById.get(item.menu_item_id) : undefined;
                const optionsText = meta ? lineSelectionsText(meta, item.selections ?? []) : "";
                return (
                  <div
                    key={item.key ?? `${item.menu_item_id}-${idx}`}
                    className="flex items-start gap-2.5 px-4 py-3 sm:px-5"
                  >
                    {/* Thumbnail */}
                    <div className="hidden size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground min-[360px]:grid">
                      {meta?.image_url ? (
                        <img
                          src={meta.image_url}
                          alt=""
                          className="h-full w-full object-cover"
                          crossOrigin="anonymous"
                        />
                      ) : item.is_custom ? (
                        <Sparkles className="h-5 w-5 text-muted-foreground" />
                      ) : (
                        <ShoppingBag className="size-4" aria-hidden="true" />
                      )}
                    </div>

                    {/* Details */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 wrap-anywhere text-sm leading-snug font-bold text-foreground">
                          {item.name}
                        </p>
                        {item.price === 0 || item.is_free ? (
                          <span className="shrink-0 rounded-full bg-success/10 px-2 py-0.5 text-xs font-bold text-success">
                            FREE
                          </span>
                        ) : (
                          <p className="numeric shrink-0 text-sm font-bold text-foreground">
                            {formatCurrency(item.subtotal, currencySymbol)}
                          </p>
                        )}
                      </div>
                      <p className="numeric text-xs text-muted-foreground">
                        {item.is_free
                          ? `Free · normally ${formatCurrency(item.subtotal, currencySymbol)}`
                          : item.price === 0
                            ? "No charge"
                            : `${formatCurrency(item.price, currencySymbol)} each`}
                      </p>
                      {optionsText ? (
                        <p className="mt-0.5 wrap-anywhere text-xs text-muted-foreground/90">
                          {optionsText}
                        </p>
                      ) : null}
                      {item.is_custom ? (
                        <span className="mt-0.5 inline-block rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                          Custom
                        </span>
                      ) : null}
                      {item.special_instructions ? (
                        <p className="mt-0.5 wrap-anywhere text-xs italic text-muted-foreground/90">
                          &ldquo;{item.special_instructions}&rdquo;
                        </p>
                      ) : null}

                      {/* Quantity controls */}
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => setEditingKey(item.key)}
                          disabled={!meta && !item.is_custom}
                          title={
                            item.is_custom
                              ? "Edit this custom item"
                              : "Edit item options and instructions"
                          }
                          aria-label={`Edit ${item.name}`}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-bold text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        <div className="flex items-center rounded-lg border border-border bg-muted/40">
                          <button
                            onClick={() =>
                              item.quantity > 1
                                ? updateCartItemQty(idx, item.quantity - 1)
                                : removeItemFromCart(idx)
                            }
                            title={item.quantity > 1 ? "Decrease quantity" : "Remove item"}
                            aria-label={
                              item.quantity > 1
                                ? `Decrease ${item.name} quantity`
                                : `Remove ${item.name}`
                            }
                            className="grid size-[44px] place-items-center rounded-l-lg text-muted-foreground transition-colors hover:bg-mist hover:text-foreground"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="numeric min-w-5 text-center text-sm font-bold text-foreground">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateCartItemQty(idx, item.quantity + 1)}
                            title="Increase quantity"
                            aria-label={`Increase ${item.name} quantity`}
                            className="grid size-[44px] place-items-center rounded-r-lg text-muted-foreground transition-colors hover:bg-mist hover:text-foreground"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                        <button
                          onClick={() => removeItemFromCart(idx)}
                          title="Remove item"
                          aria-label={`Remove ${item.name}`}
                          className="grid size-[44px] place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                        {canGiveFree && item.price > 0 && (
                          <button
                            type="button"
                            onClick={() => toggleFree(idx)}
                            disabled={offline}
                            aria-pressed={Boolean(item.is_free)}
                            title={
                              offlineTitle ??
                              (item.is_free ? "Charge for this item again" : "Give this item free")
                            }
                            className={`flex min-h-[44px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                              item.is_free
                                ? "border-success bg-success text-white"
                                : "border-success/40 bg-success/10 text-success hover:bg-success/20"
                            }`}
                          >
                            <Gift className="h-3.5 w-3.5" />
                            <span>{item.is_free ? "Free ✓" : "Free"}</span>
                          </button>
                        )}
                        {fulfillmentType === "dine-in" && !item.is_custom && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMinusStockItem({
                                name: item.name,
                                menu_item_id: item.menu_item_id,
                                quantity: item.quantity,
                              });
                              setShowMinusStock(true);
                            }}
                            disabled={offline}
                            title={offlineTitle ?? "Minus stock for this item"}
                            className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 text-xs font-semibold text-destructive hover:bg-destructive/20 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <PackageMinus className="h-3.5 w-3.5" />
                            <span>Minus Stock</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {editingLine && editingMenuItem && (
          <ProductDetailSheet
            open
            item={editingMenuItem}
            currencySymbol={currencySymbol}
            resetKey={editingLine.key}
            initialQty={editingLine.quantity}
            initialSelections={editingLine.selections}
            initialInstructions={editingLine.special_instructions}
            submitLabel="Update item"
            onClose={() => setEditingKey(null)}
            onAdd={handleEditLine}
          />
        )}

        {editingLine?.is_custom && (
          <CustomItemSheet
            key={editingLine.key}
            open
            currencySymbol={currencySymbol}
            submitLabel="Update item"
            initial={{
              name: editingLine.name,
              price: editingLine.price,
              quantity: editingLine.quantity,
              special_instructions: editingLine.special_instructions,
            }}
            onClose={() => setEditingKey(null)}
            onSubmit={handleEditCustom}
          />
        )}

        {showCustomSheet && (
          <CustomItemSheet
            open
            currencySymbol={currencySymbol}
            onClose={() => setShowCustomSheet(false)}
            onSubmit={handleAddCustom}
          />
        )}

        {/* ── Notes ── */}
        {!isEmpty && (
          <div className="px-4 py-1 sm:px-5">
            <button
              onClick={() => setShowNotes(!showNotes)}
              className="flex min-h-[44px] items-center gap-2 rounded-lg text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {showNotes ? "Hide note" : cartNotes ? "Edit order note" : "Add order note"}
            </button>
            {showNotes && (
              <textarea
                value={cartNotes}
                onChange={(e) => setCartNotes(e.target.value)}
                placeholder="No sugar, extra hot..."
                rows={2}
                className="mt-2 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-ember focus:outline-none focus:ring-1 focus:ring-ember"
              />
            )}
          </div>
        )}

        {/* ── Pricing summary ── */}
        <div className="space-y-1.5 border-t border-border px-4 py-3 sm:px-5">
          <div className="flex items-center justify-between text-[13px] text-muted-foreground">
            <span>Subtotal</span>
            <span className="numeric font-medium text-foreground">
              {formatCurrency(subtotal, currencySymbol)}
            </span>
          </div>
          {pendingOffer && (
            <div className="flex items-center justify-between text-[13px] text-muted-foreground">
              <span className="flex min-w-0 items-center gap-1.5">
                <Ticket className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {pendingOffer.customerFirstName
                    ? `${pendingOffer.customerFirstName}'s offer`
                    : "Offer"}
                  : {pendingOffer.summary}
                </span>
                <button
                  onClick={() => setPendingOffer(null)}
                  className="shrink-0 text-[11px] font-medium text-ember hover:underline"
                >
                  Remove
                </button>
              </span>
              <span className="numeric shrink-0 font-medium text-success">
                -{formatCurrency(pricing.discountValue, currencySymbol)}
              </span>
            </div>
          )}
          {pendingOffer ? null : pendingDiscount ? (
            <div className="flex items-center justify-between text-[13px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Percent className="h-3.5 w-3.5" />
                {discountLabel}
                <button
                  onClick={() => setPendingDiscount(null)}
                  className="text-[11px] font-medium text-ember hover:underline"
                >
                  Remove
                </button>
              </span>
              <span className="numeric font-medium text-success">
                -{formatCurrency(pricing.discountValue, currencySymbol)}
              </span>
            </div>
          ) : canApplyDiscount ? (
            <button
              onClick={onDiscount}
              disabled={offline}
              title={offlineTitle}
              className="flex min-h-[44px] w-full items-center justify-between rounded-lg text-[13px] text-muted-foreground transition-colors hover:bg-muted/50 hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span className="flex items-center gap-1.5">
                <Percent className="h-3.5 w-3.5" />
                Discount
              </span>
              <span className="font-bold text-primary">Add</span>
            </button>
          ) : null}
          {pricing.charges.map((charge) => (
            <div
              key={charge.kind}
              className="flex items-center justify-between text-[13px] text-muted-foreground"
            >
              <span>{charge.label}</span>
              <span className="numeric font-medium text-foreground">
                {formatCurrency(charge.amount, currencySymbol)}
              </span>
            </div>
          ))}
          {taxBreakdown.map((item, i) => (
            <div
              key={i}
              className="flex items-center justify-between text-[13px] text-muted-foreground"
            >
              <span>
                {item.name} ({item.rate}%){pricing.pricesIncludeTax ? " incl." : ""}
              </span>
              <span className="numeric font-medium text-foreground">
                {formatCurrency(item.amount, currencySymbol)}
              </span>
            </div>
          ))}
        </div>

        {/* Order tools stay scrollable so only checkout needs to be pinned. */}
        <div className="border-t border-border px-4 py-3 sm:px-5">
          {(canAddCustom ||
            (!isEmpty && posSettings?.receipt_printing_enabled) ||
            (posSettings?.discounts_enabled && canApplyDiscount) ||
            canManageRewards ||
            (!isEmpty && canCreateOrders && canGiveFree) ||
            fulfillmentType === "dine-in") && (
            <h3 className="mb-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">
              Order actions
            </h3>
          )}
          <div className="grid grid-cols-2 gap-2">
            {canAddCustom && (
              <button
                onClick={() => setShowCustomSheet(true)}
                title="Add a one-off item with your own price"
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-card px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-mist hover:text-foreground"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Add Custom Item
              </button>
            )}
            {!isEmpty && posSettings?.receipt_printing_enabled && (
              <button
                onClick={handlePrintBill}
                disabled={printingBill}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-mist hover:text-foreground"
              >
                <FileText className="h-3.5 w-3.5" />
                {printingBill ? "Printing..." : "Print Bill"}
              </button>
            )}
            {posSettings?.discounts_enabled && canApplyDiscount && (
              <button
                onClick={onDiscount}
                disabled={offline}
                title={offlineTitle}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-mist hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Percent className="h-3.5 w-3.5" />
                Apply Discount
              </button>
            )}
            {canManageRewards && (
              <button
                onClick={onRedeemOffer}
                disabled={offline}
                title={offlineTitle}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-mist hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Ticket className="h-3.5 w-3.5" />
                Redeem
              </button>
            )}
            {!isEmpty && canCreateOrders && canGiveFree && (
              <button
                onClick={() => setShowFreeConfirm(true)}
                disabled={offline}
                title={offlineTitle}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-dashed border-success/40 bg-success/10 px-2 text-xs font-medium text-success transition-colors hover:bg-success/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Gift className="h-3.5 w-3.5" />
                Staff Free
              </button>
            )}
            {fulfillmentType === "dine-in" && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMinusStockItem(null);
                  setShowMinusStock(true);
                }}
                disabled={offline}
                title={offlineTitle}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-2 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/20 shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
              >
                <PackageMinus className="h-3.5 w-3.5" />
                Minus Stock
              </button>
            )}
          </div>
        </div>
      </div>

      <footer className="shrink-0 space-y-2 border-t border-border bg-card px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            Order total
          </span>
          <span className="numeric wrap-anywhere text-right text-2xl font-extrabold tracking-tight text-foreground">
            {formatCurrency(total, currencySymbol)}
          </span>
        </div>
        <button
          onClick={onCheckout}
          disabled={isEmpty || !canCreateOrders}
          title={!canCreateOrders ? "No permission to create orders" : undefined}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-extrabold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
        >
          <Check className="h-5 w-5" strokeWidth={2.5} />
          {!canCreateOrders
            ? "No permission to create orders"
            : isEmpty
              ? "Add items to place order"
              : "Place order"}
        </button>
      </footer>

      {/* ── Staff Free Order Confirmation ── */}
      {showFreeConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-free-order-title"
            className="mx-4 w-full max-w-sm rounded-3xl border border-border bg-background p-6 shadow-xl"
          >
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-success/10">
              <Gift className="h-6 w-6 text-success" />
            </div>
            <h3 id="staff-free-order-title" className="text-lg font-bold text-foreground">
              Staff Free Order
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Create a free order for staff. All items will be recorded at Rs 0 — no payment
              required.
            </p>
            <div className="mt-3 rounded-xl bg-mist px-4 py-3 text-xs text-muted-foreground">
              {cart.length} item{cart.length !== 1 && "s"} · Total:{" "}
              <span className="numeric font-bold text-foreground">
                {formatCurrency(total, currencySymbol)}
              </span>{" "}
              → <span className="font-bold text-success">FREE</span>
            </div>
            {freePinNeeded && (
              <label className="mt-3 block">
                <span className="mb-1 block text-xs font-medium text-muted-foreground">
                  Free item PIN
                </span>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={8}
                  value={staffFreePin}
                  onChange={(e) => setStaffFreePin(e.target.value.replace(/\D/g, ""))}
                  className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-center text-lg tracking-[0.4em] focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
                />
              </label>
            )}
            {freeOrderError && <p className="mt-2 text-xs text-destructive">{freeOrderError}</p>}
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => {
                  setShowFreeConfirm(false);
                  setFreeOrderError(null);
                }}
                disabled={freeOrderLoading}
                className="flex-1 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-mist"
              >
                Cancel
              </button>
              <button
                onClick={handleStaffFreeOrder}
                disabled={freeOrderLoading || (freePinNeeded && staffFreePin.length < 4)}
                className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
              >
                {freeOrderLoading ? "Creating..." : "Confirm Free"}
              </button>
            </div>
          </div>
        </div>
      )}

      {freePinFor && (
        <FreeItemPinDialog
          subject={freePinFor.name}
          onClose={() => setFreePinFor(null)}
          onSubmit={async (pin) => {
            await posAuthorizeFreeItem({ worker_id: currentWorker?.id, pin });
            setFreeItemPin(pin);
            setCartItemFree(freePinFor.idx, true);
            setFreePinFor(null);
          }}
        />
      )}

      {/* ── Minus Stock Modal ── */}
      {showMinusStock && (
        <MinusStockModal
          open={showMinusStock}
          onClose={() => {
            setShowMinusStock(false);
            setSelectedMinusStockItem(null);
          }}
          tableName={
            selectedTable ? selectedTable.name || `Table ${selectedTable.table_number}` : null
          }
          initialItem={selectedMinusStockItem}
          orderItems={cart.map((item) => ({
            name: item.name,
            menu_item_id: item.menu_item_id,
            quantity: item.quantity,
          }))}
          onStockDeducted={() => {
            // stock updated
          }}
        />
      )}
    </section>
  );
}
