import { Link, useNavigate } from "@tanstack/react-router";
import { useStore, type CartItem } from "@/shared/lib/store";
import { TopBar, MobileShell } from "@/shared/components/MobileShell";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { useAuth } from "@/shared/lib/auth";
import { offersApi, type OfferClaim } from "@/features/offers/api/offers";
import { menuApi } from "@/features/catalog/api/menu";
import { orderApi } from "@/features/transactions/api/orders";
import type {
  MenuCatalog,
  MenuItem,
  OrderPreview,
} from "@/shared/types/api.types";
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
  const [catalog, setCatalog] = useState<MenuCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState("");
  const [sym, setSym] = useState("Rs");
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [editing, setEditing] = useState<{ line: CartItem; item: MenuItem } | null>(null);
  const { user } = useAuth();
  const [claims, setClaims] = useState<OfferClaim[]>([]);
  const [claimId, setClaimId] = useState<number | null>(null);
  const [rewardChoice, setRewardChoice] = useState<{
    menu_item_id: number;
    selections?: Array<{ group_id: number; option_id: number }>;
  } | null>(null);

  // The customer's saved offers for this store, for checkout.
  useEffect(() => {
    setClaimId(null);
    setRewardChoice(null);
    if (!selectedMerchantId || user?.role !== "customer") {
      setClaims([]);
      return;
    }
    offersApi
      .mine("available", selectedMerchantId)
      .then((list) =>
        setClaims(list.filter((c) => c.status === "available" && c.offer.channels !== "in_store")),
      )
      .catch(() => setClaims([]));
  }, [selectedMerchantId, user?.role]);

  const symFromCatalog = catalog?.merchant.currency_symbol || sym;

  useEffect(() => {
    loadMenu();
  }, [selectedMerchantId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function loadMenu() {
    if (!selectedMerchantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await menuApi.catalog(selectedMerchantId);
      setCatalog(data);
      // Drop persisted cart lines not on this merchant's menu so a stale cart
      // can't show as a phantom item/total in the cart.
      pruneCart(new Set((data.items ?? []).map((i) => String(i.id))));
      if (data.merchant.currency_symbol) setSym(data.merchant.currency_symbol);
    } catch {
      setCatalog(null);
    } finally {
      setLoading(false);
    }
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

  const quantity = cart.reduce((sum, line) => sum + line.qty, 0);
  const storeName = catalog?.merchant.name;
  const money = (amount: number | string) =>
    formatCurrency(amount, symFromCatalog, Number.isInteger(Number(amount)) ? 0 : 2);

  return (
    <MobileShell wide>
      <TopBar compact />
      <main className="mx-5 pb-10 pt-4 sm:mx-7 sm:pt-5 lg:mx-8">
        <header className="mb-5 border-b border-border pb-4 sm:mb-6 sm:pb-5">
          <Link
            to="/menu"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-primary underline-offset-4 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to menu
          </Link>
          <h1 className="font-editorial text-[48px] leading-none sm:text-[62px]">Your bag</h1>
          {quantity > 0 && (
            <p className="mt-2 wrap-break-word text-sm text-muted-foreground">
              {quantity} {quantity === 1 ? "item" : "items"}
              {storeName ? ` · ${storeName}` : ""}
            </p>
          )}
        </header>

        {cart.length === 0 ? (
          <section className="grid justify-items-center rounded-2xl border border-dashed border-border bg-card px-5 py-14 text-center sm:py-20">
            <span className="grid size-14 place-items-center rounded-full bg-muted text-primary">
              <ShoppingBag className="size-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-editorial text-4xl leading-none">Your bag is empty</h2>
            <p className="mt-2 max-w-xs text-sm text-muted-foreground">
              Anything you add from the menu will appear here.
            </p>
            <Link
              to="/menu"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90"
            >
              Browse menu
            </Link>
          </section>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-7">
            <div className="min-w-0 space-y-5">
              <CartFulfillmentOptions fulfillmentType={fulfillmentType} setFulfillmentType={setFulfillmentType} activeTable={activeTable} />

              <CartItemsSection
                loading={loading}
                catalog={catalog}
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
            </div>

            <CartCheckoutSummary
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
          </div>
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
