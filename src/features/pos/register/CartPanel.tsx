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
import { currencyExponent } from "@/shared/lib/pricing/preview";
import { usePosCartPricing } from "./usePosCartPricing";
import { usePendingOfferRefresh } from "../offers";
import { lineSelectionsText } from "@/shared/lib/menu-utils";
import { CustomerLookup } from "../orders/CustomerSearchModal";
import {
  Armchair,
  ArrowLeft,
  ArrowRight,
  Ellipsis,
  FileText,
  Minus,
  Plus,
  Trash2,
  Gift,
  Pencil,
  PackageMinus,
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
import { MerchantModal } from "@/shared/components/MerchantModal";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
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
const cartActionStyle = "min-w-0 rounded-md px-1 text-xs whitespace-normal disabled:opacity-70";
const summaryRowStyle = "flex justify-between gap-3";
const summaryAmountStyle = "numeric shrink-0 text-right";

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
  const [changingCustomer, setChangingCustomer] = useState(false);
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
  const [showClearCart, setShowClearCart] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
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
  const total = pricing.totalValue;
  const taxBreakdown = pricing.taxes;
  const taxNames = (taxBreakdown.length ? taxBreakdown : (posSettings?.tax_components ?? []))
    .map(({ name }) => name.trim())
    .filter(Boolean);
  const taxLabel = [...new Set(taxNames)].join(" + ") || "VAT";
  // Show the priced tax and charges as-is, even when they depend on the discount.
  const totalBeforeDiscount = total + pricing.discountValue;
  const summaryCurrency = posSettings?.currency_code || currencySymbol;
  const summaryDecimals = currencyExponent(posSettings?.currency_code || "NPR");
  const formatSummaryAmount = (amount: number | string) =>
    formatCurrency(amount, summaryCurrency, summaryDecimals);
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
  const canClearCart = hasDraft && !freeOrderLoading && !savedBill?.busy && !savedBill?.pending;
  const canPrintBill = !savedBill && !isEmpty && posSettings?.receipt_printing_enabled;
  const canCreateFreeOrder = !savedBill && !isEmpty && canCreateOrders && canGiveFree;
  const canMinusStock = isDineIn && !savedBill;
  const hasOrderTools = canPrintBill || canCreateFreeOrder || canMinusStock;
  const canEditNote = !isEmpty && !savedBill?.busy && !savedBill?.pending;
  const canOpenDiscount =
    !offline && (posSettings?.discounts_enabled || (!isEmpty && !pendingOffer && !pendingDiscount));
  const editingLine = cart.find((item) => item.key === editingKey) ?? null;
  const editingMenuItem = editingLine
    ? editingLine.menu_item_id != null
      ? (menuItemById.get(editingLine.menu_item_id) ?? null)
      : null
    : null;
  const showItemForm = Boolean(editingLine?.is_custom || editingMenuItem);

  function closeItemForm() {
    setEditingKey(null);
  }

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
      <header className="relative flex min-h-[52px] shrink-0 items-center gap-2 border-b border-border px-3 min-[820px]:px-4">
        <button
          type="button"
          onClick={onBackToMenu}
          aria-label="Back to menu"
          className="grid size-[44px] shrink-0 place-items-center rounded-lg text-primary hover:bg-primary/10 min-[820px]:hidden"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </button>
        <h2 ref={orderHeading} tabIndex={-1} className="sr-only">
          Current order
        </h2>
        {canManageCustomers ? (
          linkedCustomer && !changingCustomer ? (
            <div className="flex min-w-0 flex-1 items-center gap-1 text-sm">
              <p className="min-w-0 flex-1 truncate font-medium">
                {linkedCustomer.full_name || linkedCustomer.email || linkedCustomer.phone}
              </p>
              <Button
                type="button"
                variant="ghost"
                disabled={offline}
                title={offlineTitle}
                className="shrink-0 px-2 text-xs"
                onClick={() => setChangingCustomer(true)}
              >
                Change
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => {
                  setPickedCustomer(null);
                  setSelectedCustomer(null);
                }}
                aria-label="Unlink customer"
                className="shrink-0 text-muted-foreground hover:text-destructive"
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          ) : (
            <CustomerLookup
              inline
              autoFocus={changingCustomer && !offline}
              disabled={offline}
              onSelect={(customer) => {
                setPickedCustomer(customer);
                setSelectedCustomer(customer.id);
                setChangingCustomer(false);
                orderHeading.current?.focus({ preventScroll: true });
              }}
              onDismiss={() => setChangingCustomer(false)}
            />
          )
        ) : (
          <div className="flex-1" />
        )}
        <span className="numeric shrink-0 text-xs text-muted-foreground">
          {itemCount} {itemCount === 1 ? "item" : "items"}
        </span>
        {hasOrderTools && (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0"
                aria-label="More order actions"
                title="More order actions"
              >
                <Ellipsis aria-hidden="true" />
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={4}
                collisionPadding={8}
                className="z-50 min-w-40 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md"
              >
                {canPrintBill && (
                  <DropdownMenu.Item
                    onSelect={handlePrintBill}
                    disabled={printingBill}
                    className={lineActionStyle}
                  >
                    <FileText aria-hidden="true" />
                    {printingBill ? "Printing…" : "Print Bill"}
                  </DropdownMenu.Item>
                )}
                {canCreateFreeOrder && (
                  <DropdownMenu.Item
                    onSelect={() => setShowFreeConfirm(true)}
                    disabled={offline}
                    title={offlineTitle}
                    className={lineActionStyle}
                  >
                    <Gift aria-hidden="true" /> Staff Free
                  </DropdownMenu.Item>
                )}
                {canMinusStock && (
                  <DropdownMenu.Item
                    onSelect={() => {
                      setSelectedMinusStockItem(null);
                      setShowMinusStock(true);
                    }}
                    disabled={offline}
                    title={offlineTitle}
                    className={lineActionStyle}
                  >
                    <PackageMinus aria-hidden="true" /> Minus Stock
                  </DropdownMenu.Item>
                )}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}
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
          <div role="group" aria-label="Order type" className="grid grid-cols-3 gap-1">
            {[
              { key: "dine-in", label: "Dine in" },
              { key: "takeaway", label: "Takeaway" },
              { key: "delivery", label: "Delivery" },
            ].map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setFulfillmentType(key);
                  if (key !== "dine-in") setSelectedTable(null);
                }}
                aria-pressed={fulfillmentType === key}
                className={`min-h-[44px] rounded-md border px-1 text-sm font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
                  fulfillmentType === key
                    ? "border-primary text-primary"
                    : "border-border hover:bg-muted"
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
        </div>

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
            !savedBill && <p className="px-4 py-6 text-sm text-muted-foreground">No items yet.</p>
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
                      <p className="min-w-0 wrap-anywhere text-sm leading-snug font-medium">
                        {item.name}
                        {item.is_custom && (
                          <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                            · Custom
                          </span>
                        )}
                      </p>
                      {item.price === 0 || item.is_free ? (
                        <span className="shrink-0 text-sm font-medium">Free</span>
                      ) : (
                        <p className="numeric max-w-[45%] wrap-anywhere text-right text-sm font-medium">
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
                      <div className="flex shrink-0 items-center">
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
                          className="grid size-[44px] place-items-center rounded-md hover:bg-muted"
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
                          className="grid size-[44px] place-items-center rounded-md hover:bg-muted"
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

        <Dialog open={showItemForm} onOpenChange={(open) => !open && closeItemForm()}>
          <DialogContent
            className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md flex-col gap-0 overflow-hidden rounded-lg p-0"
            onInteractOutside={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              orderHeading.current?.focus({ preventScroll: true });
            }}
            aria-describedby={undefined}
          >
            <DialogTitle className="shrink-0 wrap-anywhere border-b border-border px-4 py-4 pr-12">
              Edit {editingLine?.name ?? "item"}
            </DialogTitle>
            {editingLine && editingMenuItem && (
              <ProductDetailSheet
                open
                embedded
                item={editingMenuItem}
                currencySymbol={currencySymbol}
                resetKey={editingLine.key}
                initialQty={editingLine.quantity}
                initialSelections={editingLine.selections}
                initialInstructions={editingLine.special_instructions}
                submitLabel="Update item"
                onClose={closeItemForm}
                onAdd={handleEditLine}
              />
            )}
            {editingLine?.is_custom && (
              <CustomItemSheet
                key={editingLine.key}
                open
                embedded
                currencySymbol={currencySymbol}
                submitLabel="Update item"
                initial={{
                  name: editingLine.name,
                  price: editingLine.price,
                  quantity: editingLine.quantity,
                  special_instructions: editingLine.special_instructions,
                }}
                onClose={closeItemForm}
                onSubmit={handleEditCustom}
              />
            )}
          </DialogContent>
        </Dialog>

        {showCustomSheet && (
          <CustomItemSheet
            open
            currencySymbol={currencySymbol}
            onClose={() => setShowCustomSheet(false)}
            onSubmit={handleAddCustom}
          />
        )}
      </div>

      <footer className="shrink-0 space-y-2 border-t border-border px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {(!savedBill || !isEmpty) && (
          <section aria-label="Price breakdown" className="max-h-[45dvh] overflow-y-auto text-sm">
            <p className="mb-2 border-b border-border pb-1 wrap-anywhere whitespace-pre-wrap text-muted-foreground">
              <span className="font-medium text-foreground">Note:</span> {cartNotes}
            </p>
            <dl className="space-y-1 border-b border-border pb-2">
              <div className={summaryRowStyle}>
                <dt>Sub Total</dt>
                <dd className={summaryAmountStyle}>{formatSummaryAmount(subtotal)}</dd>
              </div>
              <div className={summaryRowStyle}>
                <dt className="min-w-0 wrap-anywhere">
                  {taxLabel}
                  {pricing.pricesIncludeTax ? " (included)" : ""}
                </dt>
                <dd className={summaryAmountStyle}>{formatSummaryAmount(pricing.taxTotal)}</dd>
              </div>
              {pricing.charges.map((charge) => (
                <div key={charge.kind} className={summaryRowStyle}>
                  <dt>{charge.label}</dt>
                  <dd className={summaryAmountStyle}>{formatSummaryAmount(charge.amount)}</dd>
                </div>
              ))}
              <div className={summaryRowStyle}>
                <dt>Total</dt>
                <dd className={summaryAmountStyle}>{formatSummaryAmount(totalBeforeDiscount)}</dd>
              </div>
              <div className={summaryRowStyle}>
                <dt className="min-w-0">
                  Overall Discount
                  {pendingDiscount?.type === "percentage" ? ` (${pendingDiscount.value}%)` : ""}
                  {(pendingOffer || pendingDiscount) && (
                    <button
                      type="button"
                      aria-label={pendingOffer ? "Remove offer" : "Remove discount"}
                      disabled={savedBill?.busy || savedBill?.pending}
                      onClick={() =>
                        pendingOffer ? setPendingOffer(null) : setPendingDiscount(null)
                      }
                      className="ml-2 text-xs text-primary underline-offset-2 hover:underline disabled:opacity-50"
                    >
                      Remove
                    </button>
                  )}
                  {pendingOffer && (
                    <p className="wrap-anywhere text-xs text-muted-foreground">
                      {pendingOffer.customerFirstName
                        ? `${pendingOffer.customerFirstName}'s offer`
                        : "Offer"}
                      : {pendingOffer.summary}
                    </p>
                  )}
                </dt>
                <dd className={summaryAmountStyle}>
                  {pricing.discountValue > 0 ? "−" : ""}
                  {formatSummaryAmount(pricing.discountTotal)}
                </dd>
              </div>
              <div className={`${summaryRowStyle} pt-1 font-semibold`}>
                <dt>{savedBill ? "Unsent items estimate" : "Grand Total"}</dt>
                <dd className={summaryAmountStyle}>{formatSummaryAmount(total)}</dd>
              </div>
            </dl>
          </section>
        )}
        {savedBill && (
          <div className={`${summaryRowStyle} text-sm font-semibold`}>
            <span>Saved bill total</span>
            <span className={summaryAmountStyle}>
              {formatSummaryAmount(savedBill.order.total_amount)}
            </span>
          </div>
        )}
        <div
          role="group"
          aria-label="Cart actions"
          className="relative grid auto-cols-fr grid-flow-col gap-1"
        >
          {canAddCustom && (
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Add custom item"
              title="Add custom item"
              disabled={savedBill?.busy || savedBill?.pending}
              onClick={() => setShowCustomSheet(true)}
              className="self-center justify-self-center rounded-full min-[820px]:absolute min-[820px]:top-18 min-[820px]:right-full min-[820px]:z-10 min-[820px]:mr-7 min-[820px]:-translate-y-1/2 min-[820px]:shadow-sm [&_svg]:size-5"
            >
              <Plus aria-hidden="true" />
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            size="lg"
            aria-haspopup="dialog"
            disabled={!canClearCart}
            className={cartActionStyle}
            onClick={() => setShowClearCart(true)}
          >
            Clear cart
          </Button>
          <MerchantModal
            isOpen={showClearCart}
            onClose={() => setShowClearCart(false)}
            title="Clear cart?"
            description={
              savedBill
                ? "This discards only the unsent items and notes. The saved bill won’t change."
                : "This removes the draft’s items, notes, table, customer, and any discounts or rewards. Saved orders won’t change."
            }
            size="max-w-sm"
            onCloseAutoFocus={(event) => {
              if (!canClearCart) {
                event.preventDefault();
                orderHeading.current?.focus({ preventScroll: true });
              }
            }}
          >
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setShowClearCart(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={!canClearCart}
                onClick={() => {
                  clearCart();
                  setShowClearCart(false);
                }}
              >
                Clear cart
              </Button>
            </div>
          </MerchantModal>
          <Dialog>
            <DialogTrigger asChild>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                disabled={!canEditNote}
                className={cartActionStyle}
                onClick={() => setNoteDraft(cartNotes)}
              >
                Note
              </Button>
            </DialogTrigger>
            <DialogContent
              className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-lg"
              aria-describedby={undefined}
            >
              <DialogTitle>Order note</DialogTitle>
              <Textarea
                aria-label="Order note"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                disabled={!canEditNote}
                placeholder="Special instructions…"
                rows={3}
              />
              <DialogFooter className="flex-row justify-end gap-2 sm:space-x-0">
                <DialogClose asChild>
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button
                    type="button"
                    disabled={!canEditNote}
                    onClick={() => setCartNotes(noteDraft)}
                  >
                    Save note
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          {canApplyDiscount && (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              disabled={!canOpenDiscount}
              title={offlineTitle}
              className={cartActionStyle}
              onClick={onDiscount}
            >
              Discount
            </Button>
          )}
          {canManageRewards && (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              disabled={offline}
              title={offlineTitle}
              className={cartActionStyle}
              onClick={onRedeemOffer}
            >
              Redeem
            </Button>
          )}
        </div>
        {savedBill ? (
          <>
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
          <Button
            ref={checkoutButtonRef}
            type="submit"
            form={checkoutFormId}
            disabled={isEmpty || !canCreateOrders}
            title={!canCreateOrders ? "No permission to create orders" : undefined}
            className="w-full"
          >
            {!canCreateOrders
              ? "No permission to create orders"
              : isEmpty
                ? "Add items to continue"
                : isDineIn
                  ? "Place order · Pay later"
                  : "Continue to payment"}
          </Button>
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
