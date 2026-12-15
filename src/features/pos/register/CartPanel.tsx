import { usePosStore, cartToOrderItems } from "../store";
import { useState, useMemo, useEffect, useRef } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  PosReceiptData,
  PosCustomer,
  posAuthorizeFreeItem,
  posCreateOrder,
  type PosOrder,
} from "../api";
import FreeItemPinDialog from "./FreeItemPinDialog";
import { toast } from "sonner";
import { safeUuid } from "@/shared/lib/utils";
import { formatCurrency } from "@/shared/lib/currency";
import { usePosCartPricing } from "./usePosCartPricing";
import { usePendingOfferRefresh } from "../offers";
import { lineSelectionsText } from "@/shared/lib/menu-utils";
import CustomerSearchModal from "../orders/CustomerSearchModal";
import {
  Armchair,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Ellipsis,
  Minus,
  Plus,
  Trash2,
  MessageSquare,
  ShoppingBag,
  Percent,
  Ticket,
  FileText,
  User,
  Gift,
  Pencil,
  PackageMinus,
  Sparkles,
} from "lucide-react";
import ProductDetailSheet, {
  type ProductDraft,
} from "@/features/catalog/components/ProductDetailSheet";
import CustomItemSheet, { type CustomItemDraft } from "../orders/CustomItemSheet";
import type { MenuItemSelectable } from "@/shared/types/api.types";
import MinusStockModal from "../orders/MinusStockModal";
import { useOnlineStatus } from "../offline/hooks";
import { hasStaffPermission } from "@/shared/lib/staff-session";
import { receiptToEscPos } from "../printing/escpos";
import { dispatchPrint } from "../printing/print-bridge";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/components/ui/dialog";

interface CartPanelProps {
  onBackToMenu: () => void;
  onChooseTable: () => void;
  checkoutFormId: string;
  checkoutButtonRef: React.Ref<HTMLButtonElement>;
  onDiscount: () => void;
  onRedeemOffer: () => void;
  savedBill?: {
    order: PosOrder;
    busy: boolean;
    pending: boolean;
    error: string;
    canAppend: boolean;
    canPay: boolean;
    onSend: () => void;
    onPay: () => void;
    onClose: () => void;
  };
}

const lineActionStyle =
  "flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md px-2 text-sm outline-none data-[highlighted]:bg-muted data-[disabled]:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0";

export default function CartPanel({
  onBackToMenu,
  onChooseTable,
  checkoutFormId,
  checkoutButtonRef,
  onDiscount,
  onRedeemOffer,
  savedBill,
}: CartPanelProps) {
  const cart = usePosStore((s) => s.cart);
  const cartNotes = usePosStore((s) => s.cartNotes);
  const fulfillmentType = usePosStore((s) => s.fulfillmentType);
  const posSettings = usePosStore((s) => s.posSettings);
  const canCreateOrders = hasStaffPermission("orders.create");
  const canAddCustom = (!savedBill || savedBill.canAppend) && hasStaffPermission("items.custom");
  const canApplyDiscount = !savedBill && hasStaffPermission("discounts.apply");
  const canManageCustomers = !savedBill && hasStaffPermission("customers.manage");
  const canManageRewards = !savedBill && hasStaffPermission("rewards.manage");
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

  const orderHeading = useRef<HTMLHeadingElement>(null);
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
  const savedItems = savedBill?.order.items ?? [];
  const itemCount = [...savedItems, ...cart].reduce((sum, item) => sum + item.quantity, 0);
  const isDineIn = fulfillmentType === "dine-in";
  const isEmpty = cart.length === 0;
  const hasDraft =
    !isEmpty ||
    Boolean(cartNotes || selectedTableId || selectedCustomerId || pendingDiscount || pendingOffer);
  const hasOrderTools =
    !isEmpty || canAddCustom || canManageCustomers || canManageRewards || (isDineIn && !savedBill);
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
      <header className="flex min-h-[52px] shrink-0 items-center gap-2 border-t-2 border-b border-t-primary border-b-border bg-primary/5 px-3 min-[820px]:px-4">
        <button
          type="button"
          onClick={onBackToMenu}
          aria-label="Back to menu"
          className="grid size-[44px] shrink-0 place-items-center rounded-lg text-primary hover:bg-primary/10 min-[820px]:hidden"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </button>
        <h2
          ref={orderHeading}
          tabIndex={-1}
          className="flex-1 text-lg font-extrabold tracking-tight text-foreground"
        >
          Current order
        </h2>
        <span className="numeric shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
          {itemCount} {itemCount === 1 ? "item" : "items"}
        </span>
        <Dialog>
          <DialogTrigger asChild>
            <button
              type="button"
              disabled={!hasDraft || freeOrderLoading || savedBill?.busy || savedBill?.pending}
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-destructive hover:bg-destructive/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-destructive disabled:text-muted-foreground disabled:opacity-50 disabled:hover:bg-transparent"
            >
              <Trash2 className="size-3.5" aria-hidden="true" /> Clear cart
            </button>
          </DialogTrigger>
          <DialogContent
            className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-lg"
            onCloseAutoFocus={(event) => {
              if (!hasDraft) {
                event.preventDefault();
                orderHeading.current?.focus({ preventScroll: true });
              }
            }}
          >
            <DialogHeader className="pr-5 text-left">
              <DialogTitle>Clear cart?</DialogTitle>
              <DialogDescription>
                {savedBill
                  ? "This discards only the unsent items and notes. The saved bill won’t change."
                  : "This removes the draft’s items, notes, table, customer, and any discounts or rewards. Saved orders won’t change."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex-row justify-end gap-2 sm:space-x-0">
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <DialogClose asChild>
                <Button type="button" variant="destructive" onClick={clearCart}>
                  Clear cart
                </Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </header>

      <div
        inert={savedBill?.busy || savedBill?.pending}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {savedBill && (
          <div className="flex min-h-[52px] items-center justify-between gap-2 border-b border-border px-4 py-2">
            <div className="min-w-0">
              <p className="wrap-anywhere text-sm font-bold">
                {savedBill.order.table_name_snapshot ||
                  `Table ${savedBill.order.table_number_snapshot ?? ""}`}
              </p>
              <p className="text-xs text-muted-foreground">Saved bill #{savedBill.order.id}</p>
            </div>
            <button
              type="button"
              onClick={savedBill.onClose}
              disabled={hasDraft}
              className="min-h-[44px] shrink-0 rounded-lg px-2 text-xs font-bold text-primary hover:bg-primary/10 disabled:opacity-40"
            >
              Leave bill
            </button>
          </div>
        )}
        <div className={savedBill ? "hidden" : "space-y-1 border-b border-border px-4 py-2"}>
          <div
            role="group"
            aria-label="Order type"
            className="grid grid-cols-3 gap-1 rounded-xl bg-muted/70 p-0.5"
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

          {isDineIn && tables.length > 0 && (
            <button
              type="button"
              onClick={onChooseTable}
              className="flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            >
              <Armchair className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">
                {selectedTable
                  ? selectedTable.name || `Table ${selectedTable.table_number}`
                  : "Choose table"}
              </span>
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </button>
          )}

          {linkedCustomer && (
            <div className="flex min-h-[44px] items-center gap-2 px-2 text-sm">
              <User className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{linkedCustomer.full_name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {linkedCustomer.phone || linkedCustomer.email || "No contact"} ·{" "}
                  {linkedCustomer.loyalty_points} pts
                </p>
              </div>
              <button
                onClick={() => setShowCustomerSearch(true)}
                disabled={offline}
                title={offlineTitle}
                className="min-h-[44px] shrink-0 rounded-lg px-2 text-xs font-bold text-primary hover:bg-primary/10 disabled:opacity-40"
              >
                Change
              </button>
              <button
                onClick={() => {
                  setPickedCustomer(null);
                  setSelectedCustomer(null);
                }}
                aria-label="Unlink customer"
                className="grid size-[44px] shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}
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
        {savedBill && (
          <section aria-label="Saved items" className="border-b border-border px-4 py-3">
            <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
              Saved items
            </h3>
            <ul className="divide-y divide-border">
              {savedItems.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0 wrap-anywhere">
                    <p className="font-semibold">
                      {item.quantity} × {item.name}
                    </p>
                    {item.options?.length ? (
                      <p className="text-xs text-muted-foreground">
                        {item.options.map((option) => option.option_name).join(", ")}
                      </p>
                    ) : null}
                    {item.special_instructions && (
                      <p className="text-xs text-muted-foreground">{item.special_instructions}</p>
                    )}
                  </div>
                  <span className="numeric shrink-0 font-semibold">
                    {formatCurrency(Number(item.subtotal), currencySymbol)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="border-b border-border">
          {isEmpty ? (
            !savedBill && (
              <div className="m-4 flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/25 px-3 py-4 text-center sm:mx-5">
                <ShoppingBag className="mb-2 size-5 text-primary" aria-hidden="true" />
                <p className="text-sm font-bold text-foreground">No items yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Tap a menu item to start the order.
                </p>
              </div>
            )
          ) : (
            <ul
              aria-label={savedBill ? "Unsent items" : "Order items"}
              className="divide-y divide-border"
            >
              {savedBill && (
                <li className="px-4 pt-3 text-xs font-bold tracking-wide text-muted-foreground uppercase">
                  Unsent items
                </li>
              )}
              {cart.map((item, idx) => {
                const meta =
                  item.menu_item_id != null ? menuItemById.get(item.menu_item_id) : undefined;
                const optionsText = meta ? lineSelectionsText(meta, item.selections ?? []) : "";
                return (
                  <li
                    key={item.key ?? `${item.menu_item_id}-${idx}`}
                    className="px-4 pt-2.5 pb-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 wrap-anywhere text-sm leading-snug font-bold text-foreground">
                        {item.name}
                        {item.is_custom && (
                          <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                            · Custom
                          </span>
                        )}
                      </p>
                      {item.price === 0 || item.is_free ? (
                        <span className="shrink-0 rounded-full bg-success/10 px-2 py-0.5 text-xs font-bold text-success">
                          FREE
                        </span>
                      ) : (
                        <p className="numeric max-w-[45%] wrap-anywhere text-right text-sm font-bold text-foreground">
                          {formatCurrency(item.subtotal, currencySymbol)}
                        </p>
                      )}
                    </div>
                    {optionsText ? (
                      <p className="mt-0.5 wrap-anywhere text-xs text-muted-foreground/90">
                        {optionsText}
                      </p>
                    ) : null}

                    {item.special_instructions ? (
                      <p className="mt-0.5 wrap-anywhere text-xs italic text-muted-foreground/90">
                        &ldquo;{item.special_instructions}&rdquo;
                      </p>
                    ) : null}

                    <div className="mt-1 flex items-center gap-2">
                      <div className="flex shrink-0 items-center rounded-lg bg-muted/65">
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
                      <span className="numeric min-w-0 flex-1 wrap-anywhere text-xs text-muted-foreground">
                        {item.price > 0 && (item.is_free || item.quantity > 1)
                          ? `${formatCurrency(item.price, currencySymbol)} each${item.is_free ? " before comp" : ""}`
                          : null}
                      </span>
                      <DropdownMenu.Root>
                        <DropdownMenu.Trigger
                          aria-label={`Actions for ${item.name}`}
                          className="grid size-[44px] shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Ellipsis className="size-5" aria-hidden="true" />
                        </DropdownMenu.Trigger>
                        <DropdownMenu.Portal>
                          <DropdownMenu.Content
                            align="end"
                            sideOffset={4}
                            collisionPadding={8}
                            className="z-50 min-w-40 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg"
                          >
                            {(meta || item.is_custom) && (
                              <DropdownMenu.Item
                                onSelect={() => setEditingKey(item.key)}
                                className={lineActionStyle}
                              >
                                <Pencil aria-hidden="true" /> Edit item
                              </DropdownMenu.Item>
                            )}
                            {canGiveFree && item.price > 0 && (
                              <DropdownMenu.Item
                                disabled={offline}
                                title={offlineTitle}
                                onSelect={() => toggleFree(idx)}
                                className={lineActionStyle}
                              >
                                <Gift aria-hidden="true" />{" "}
                                {item.is_free ? "Charge for item" : "Give item free"}
                              </DropdownMenu.Item>
                            )}
                            {isDineIn && !item.is_custom && (
                              <DropdownMenu.Item
                                disabled={offline}
                                title={offlineTitle}
                                onSelect={() => {
                                  setSelectedMinusStockItem({
                                    name: item.name,
                                    menu_item_id: item.menu_item_id,
                                    quantity: item.quantity,
                                  });
                                  setShowMinusStock(true);
                                }}
                                className={lineActionStyle}
                              >
                                <PackageMinus aria-hidden="true" /> Minus stock
                              </DropdownMenu.Item>
                            )}
                            <DropdownMenu.Item
                              onSelect={() => removeItemFromCart(idx)}
                              className={`${lineActionStyle} text-destructive`}
                            >
                              <Trash2 aria-hidden="true" /> Remove item
                            </DropdownMenu.Item>
                          </DropdownMenu.Content>
                        </DropdownMenu.Portal>
                      </DropdownMenu.Root>
                    </div>
                  </li>
                );
              })}
            </ul>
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

        {!isEmpty && (
          <details className="group border-b border-border px-4">
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold hover:text-primary [&::-webkit-details-marker]:hidden">
              <span>Price breakdown</span>
              {(pendingOffer || pendingDiscount) && (
                <span className="numeric ml-auto text-xs text-success">
                  −{formatCurrency(pricing.discountValue, currencySymbol)}
                </span>
              )}
              <ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-1.5 pb-3">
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
          </details>
        )}

        {hasOrderTools && (
          <details className="group px-4">
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold hover:text-primary [&::-webkit-details-marker]:hidden">
              <span>More order actions{cartNotes ? " · Note added" : ""}</span>
              <ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
            </summary>
            {!isEmpty && (
              <label className="mb-3 block text-xs font-semibold text-muted-foreground">
                <span className="flex items-center gap-2">
                  <MessageSquare className="size-3.5" aria-hidden="true" /> Order note
                </span>
                <textarea
                  value={cartNotes}
                  onChange={(e) => setCartNotes(e.target.value)}
                  placeholder="Special instructions…"
                  rows={2}
                  className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm font-normal text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            )}
            <div className="grid grid-cols-2 gap-2 pb-3">
              {!linkedCustomer && canManageCustomers && (
                <button
                  onClick={() => setShowCustomerSearch(true)}
                  disabled={offline}
                  title={offlineTitle}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-border px-2 text-xs font-medium text-muted-foreground hover:bg-mist hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <User className="size-3.5" aria-hidden="true" /> Link customer
                </button>
              )}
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
              {!savedBill && !isEmpty && posSettings?.receipt_printing_enabled && (
                <button
                  onClick={handlePrintBill}
                  disabled={printingBill}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-mist hover:text-foreground"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {printingBill ? "Printing..." : "Print Bill"}
                </button>
              )}
              {canApplyDiscount &&
                (posSettings?.discounts_enabled ||
                  (!isEmpty && !pendingOffer && !pendingDiscount)) && (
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
              {!savedBill && !isEmpty && canCreateOrders && canGiveFree && (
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
              {isDineIn && !savedBill && (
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
          </details>
        )}
      </div>

      <footer className="shrink-0 space-y-2 border-t border-dashed border-primary/25 bg-primary/5 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            {savedBill ? "Saved bill total" : "Order total"}
          </span>
          <span className="numeric wrap-anywhere text-right text-2xl font-extrabold tracking-tight text-foreground">
            {formatCurrency(
              savedBill ? Number(savedBill.order.total_amount) : total,
              currencySymbol,
            )}
          </span>
        </div>
        {savedBill ? (
          <>
            {!isEmpty && (
              <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                <span>Unsent items estimate</span>
                <span className="numeric">{formatCurrency(total, currencySymbol)}</span>
              </div>
            )}
            {savedBill.error && (
              <p role="alert" className="text-xs text-destructive">
                {savedBill.error}
              </p>
            )}
            {!savedBill.error && savedBill.pending && !savedBill.busy && (
              <p role="status" className="text-xs text-muted-foreground">
                Retry sending to confirm the previous submission.
              </p>
            )}
            {!savedBill.error && savedBill.order.payment_status !== "unpaid" && (
              <p className="text-xs text-muted-foreground">
                {savedBill.order.payment_status === "paid"
                  ? "This bill is already paid."
                  : "Review the payment status in Orders."}
              </p>
            )}
            {offline && (
              <p className="text-xs text-muted-foreground">
                Reconnect to send items or take payment.
              </p>
            )}
            {!isEmpty || savedBill.pending ? (
              <Button
                type="button"
                className="w-full"
                disabled={!savedBill.canAppend || savedBill.busy}
                onClick={savedBill.onSend}
              >
                {savedBill.busy
                  ? "Sending…"
                  : savedBill.pending
                    ? "Retry sending items"
                    : "Send added items"}
              </Button>
            ) : (
              <Button
                ref={checkoutButtonRef}
                type="button"
                className="w-full"
                disabled={!savedBill.canPay || savedBill.busy || Boolean(cartNotes)}
                onClick={savedBill.onPay}
              >
                {savedBill.busy ? "Checking bill…" : "Pay bill"}
              </Button>
            )}
          </>
        ) : (
          <button
            ref={checkoutButtonRef}
            type="submit"
            form={checkoutFormId}
            disabled={isEmpty || !canCreateOrders}
            title={!canCreateOrders ? "No permission to create orders" : undefined}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-extrabold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
          >
            {!canCreateOrders
              ? "No permission to create orders"
              : isEmpty
                ? "Add items to continue"
                : isDineIn
                  ? "Place order · Pay later"
                  : "Continue to payment"}
            {!isEmpty && canCreateOrders && <ArrowRight className="size-4" aria-hidden="true" />}
          </button>
        )}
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
