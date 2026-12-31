import { Link, useNavigate } from "@tanstack/react-router";
import { useStore, cartCount, type CartItem } from "@/shared/lib/store";
import { TopBar, MobileShell } from "@/shared/components/MobileShell";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/shared/lib/auth";
import {
  useMenuCatalog,
  useMyOfferClaims,
} from "@/features/customer-management/hooks/useCustomerData";
import { orderApi } from "@/features/transactions/api/orders";
import type { MenuItem, OrderPreview } from "@/shared/types/api.types";
import ProductDetailSheet, {
  type ProductDraft,
} from "@/features/catalog/components/ProductDetailSheet";
import { useState, useEffect, useCallback, useMemo } from "react";
import { formatCurrency } from "@/shared/lib/currency";

import { CartFulfillmentOptions } from "../components/CartFulfillmentOptions";
import { CartItemsSection } from "../components/CartItemsSection";
import { CartOfferPicker } from "../components/CartOfferPicker";
import { CartCheckoutSummary } from "../components/CartCheckoutSummary";

export function CartPage() {
  const {
    cart,
    setQty,
    replaceLine,
    removeLine,
    pruneCart,
    placeOrder,
    selectedMerchantId,
    activeTable,
    fulfillmentType,
    setFulfillmentType,
  } = useStore();
  const nav = useNavigate();
  const [placing, setPlacing] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [editing, setEditing] = useState<{ line: CartItem; item: MenuItem } | null>(null);
  const { user } = useAuth();
  const [claimId, setClaimId] = useState<number | null>(null);
  const [rewardChoice, setRewardChoice] = useState<{
    menu_item_id: number;
    selections?: Array<{ group_id: number; option_id: number }>;
  } | null>(null);

  const catalogQuery = useMenuCatalog(selectedMerchantId);
  const catalog = catalogQuery.data ?? null;
  const loading = Boolean(selectedMerchantId) && catalogQuery.isLoading;
  const symFromCatalog = catalog?.merchant.currency_symbol || "Rs";

  // The customer's saved offers for this store, for checkout.
  useEffect(() => {
    setClaimId(null);
    setRewardChoice(null);
  }, [selectedMerchantId, user?.role]);

  const claimsQuery = useMyOfferClaims("available", selectedMerchantId, user?.role === "customer");
  const claims = useMemo(
    () =>
      (claimsQuery.data ?? []).filter(
        (c) => c.status === "available" && c.offer.channels !== "in_store",
      ),
    [claimsQuery.data],
  );

  useEffect(() => {
    if (!catalog) return;
    // Drop persisted cart lines not on this merchant's menu so a stale cart
    // can't show as a phantom item/total in the cart.
    pruneCart(new Set((catalog.items ?? []).map((i) => String(i.id))));
  }, [catalog, pruneCart]);

  async function loadMenu() {
    await catalogQuery.refetch();
  }

  const itemsById = useMemo(() => {
    const map = new Map<string, MenuItem>();
    for (const i of catalog?.items ?? []) map.set(String(i.id), i);
    return map;
  }, [catalog]);

  const previewPayload = useMemo(
    () => ({
      merchant_id: String(selectedMerchantId ?? ""),
      items: cart.map((c) => ({
        menu_item_id: c.itemId,
        quantity: c.qty,
        selections: c.selections,
        special_instructions: c.specialInstructions,
        name: "",
        price: c.unitPrice,
        points_per_item: 0,
      })),
      fulfillment_type: fulfillmentType,
      ...(claimId ? { claim_id: claimId, reward_choice: rewardChoice ?? undefined } : {}),
    }),
    [cart, selectedMerchantId, fulfillmentType, claimId, rewardChoice],
  );

  const runPreview = useCallback(async () => {
    if (!selectedMerchantId || cart.length === 0) {
      setPreview(null);
      return;
    }
    setPreviewing(true);
    try {
      const p = await orderApi.preview(previewPayload);
      setPreview(p);
      setError("");
    } catch (e: unknown) {
      const msg = (e as { message?: string })?.message;
      if (msg && /sold out|unavailable|no longer active/i.test(msg)) {
        setError(msg);
      } else {
        setPreview(null);
      }
    } finally {
      setPreviewing(false);
    }
  }, [previewPayload, cart.length, selectedMerchantId]);

  useEffect(() => {
    if (cart.length === 0) {
      setPreview(null);
      return;
    }
    const t = setTimeout(runPreview, 350);
    return () => clearTimeout(t);
  }, [runPreview, cart]);

  const clientSubtotal = cart.reduce((s, c) => s + (c.unitPrice || 0) * c.qty, 0);
  const subtotal = preview ? parseFloat(preview.subtotal) : clientSubtotal;
  const taxValue = preview ? parseFloat(preview.tax_amount) : 0;
  const total = preview ? parseFloat(preview.total_amount) : clientSubtotal;
  const points = preview?.points_earned ?? cart.reduce((s, c) => s + c.qty, 0);

  async function handlePlaceOrder() {
    if (placing) return;
    if (fulfillmentType === "dine_in" && !activeTable) {
      setError("Scan a table QR code to place a dine-in order.");
      return;
    }
    if (claimId && preview?.offer && !preview.offer.eligible) {
      setError(
        preview.offer.error || "This offer can't be used on this order. Remove it to continue.",
      );
      return;
    }
    setPlacing(true);
    setError("");
    try {
      const id = await placeOrder(
        "",
        claimId ? { claimId, rewardChoice: rewardChoice ?? undefined } : null,
      );
      nav({ to: "/orders/$id", params: { id } });
    } catch (e: unknown) {
      setError((e as { message?: string }).message || "Failed to place order");
    } finally {
      setPlacing(false);
    }
  }

  const quantity = cartCount(cart);
  const money = (amount: number | string) =>
    formatCurrency(amount, symFromCatalog, Number.isInteger(Number(amount)) ? 0 : 2);

  return (
    <MobileShell>
      <TopBar
        right={
          <Link
            to="/menu"
            aria-label="Back to menu"
            className="glass grid size-9 place-items-center rounded-full"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        }
      />
      <main>
        <header className="px-5">
          <h1 className="font-display text-4xl text-foreground">Your bag</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {quantity === 0
              ? "Quiet for now. Add something lovely."
              : `${quantity} ${quantity === 1 ? "item" : "items"} ready to brew.`}
          </p>
        </header>

        <CartFulfillmentOptions
          fulfillmentType={fulfillmentType}
          setFulfillmentType={setFulfillmentType}
          activeTable={activeTable}
        />

        {cart.length > 0 && (
          <>
            <CartItemsSection
              loading={loading}
              hasCatalog={!!catalog}
              loadMenu={loadMenu}
              cart={cart}
              itemsById={itemsById}
              money={money}
              setQty={setQty}
              removeLine={removeLine}
              setEditing={setEditing}
            />

            {claims.length > 0 && (
              <CartOfferPicker
                setClaimId={setClaimId}
                setRewardChoice={setRewardChoice}
                claimId={claimId}
                claims={claims}
                preview={preview}
                rewardChoice={rewardChoice}
              />
            )}

            <CartCheckoutSummary
              fulfillmentType={fulfillmentType}
              activeTable={activeTable}
              previewing={previewing}
              money={money}
              subtotal={subtotal}
              preview={preview}
              taxValue={taxValue}
              total={total}
              points={points}
              error={error}
              handlePlaceOrder={handlePlaceOrder}
              placing={placing}
            />
          </>
        )}
      </main>

      {editing && (
        <ProductDetailSheet
          open
          item={editing.item}
          currencySymbol={symFromCatalog}
          resetKey={editing.line.key}
          initialQty={editing.line.qty}
          initialSelections={editing.line.selections}
          initialInstructions={editing.line.specialInstructions}
          submitLabel="Update item"
          onClose={() => setEditing(null)}
          onAdd={(draft: ProductDraft) => {
            replaceLine(editing.line.key, {
              itemId: draft.itemId,
              qty: draft.qty,
              selections: draft.selections,
              specialInstructions: draft.specialInstructions,
              unitPrice: draft.unitPrice,
            });
          }}
        />
      )}
    </MobileShell>
  );
}
