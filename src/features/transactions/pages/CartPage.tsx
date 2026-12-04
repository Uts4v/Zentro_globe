import { Link, useNavigate } from "@tanstack/react-router";
import { useStore, type CartItem } from "@/lib/store";
import { TopBar, MobileShell } from "@/components/MobileShell";
import {
  Minus,
  Plus,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Utensils,
  ShoppingBag,
  Truck,
  Scan,
  Pencil,
  Trash2,
  Ticket,
  Coffee,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { offersApi, type OfferClaim } from "@/lib/api/offers";
import { menuApi, orderApi } from "@/lib/api";
import type { MenuCatalog, MenuItem, OrderPreview } from "@/lib/api";
import ProductDetailSheet, {
  type ProductDraft,
} from "@/features/catalog/components/ProductDetailSheet";
import { useState, useEffect, useCallback, useMemo } from "react";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { lineSelectionsText } from "@/lib/menu-utils";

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
              <section
                aria-labelledby="bag-fulfillment"
                className="rounded-2xl border border-border bg-card p-4 sm:p-5"
              >
                <h2 id="bag-fulfillment" className="mb-3 font-editorial text-[27px] leading-none">
                  Order type
                </h2>
                <div
                  className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1"
                  role="group"
                  aria-label="Order type"
                >
                  {fulfillmentOptions.map(({ key, label, icon: Icon }) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={fulfillmentType === key}
                      onClick={() => setFulfillmentType(key)}
                      className="flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 text-[12px] font-bold text-foreground transition-colors hover:bg-card aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:flex-row sm:gap-2 sm:text-sm"
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" /> {label}
                    </button>
                  ))}
                </div>
                {fulfillmentType === "dine_in" &&
                  (activeTable ? (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-border bg-background p-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-primary">
                        <Utensils className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="wrap-break-word text-sm font-bold">{activeTable.tableName}</p>
                        <p className="text-xs text-muted-foreground">Scanned · Table order</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFulfillmentType("pickup")}
                        className="min-h-[44px] shrink-0 px-1 text-xs font-bold text-primary underline-offset-4 hover:underline"
                      >
                        Change
                      </button>
                    </div>
                  ) : (
                    <Link
                      to="/"
                      className="mt-3 flex items-center gap-3 rounded-xl border border-dashed border-primary/30 bg-background p-3 hover:bg-muted"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-primary">
                        <Scan className="size-4" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block text-sm font-bold">Scan your table QR</span>
                        <span className="block text-xs text-muted-foreground">
                          Required for dine-in orders
                        </span>
                      </span>
                    </Link>
                  ))}
              </section>

              <section
                aria-labelledby="bag-items"
                className="overflow-hidden rounded-2xl border border-border bg-card"
              >
                <div className="flex flex-wrap items-center justify-between gap-x-3 px-4 py-3 sm:px-5">
                  <h2 id="bag-items" className="font-editorial text-[27px] leading-none">
                    Items in your bag
                  </h2>
                  {loading && (
                    <span
                      role="status"
                      className="flex items-center gap-1 text-xs text-muted-foreground"
                    >
                      <Loader2 className="size-3 motion-safe:animate-spin" /> Loading details…
                    </span>
                  )}
                </div>
                {!loading && !catalog && (
                  <div className="flex flex-wrap items-center justify-between gap-1 border-t border-border bg-muted px-4 py-1 text-sm">
                    <span>Item details couldn’t be loaded.</span>
                    <button
                      type="button"
                      onClick={loadMenu}
                      className="min-h-[44px] px-1 font-bold text-primary underline-offset-4 hover:underline"
                    >
                      Try again
                    </button>
                  </div>
                )}
                <ul className="divide-y divide-border border-t border-border">
                  {cart.map((line) => {
                    const item = itemsById.get(String(line.itemId));
                    return (
                      <CartLine
                        key={line.key}
                        line={line}
                        item={item}
                        total={line.unitPrice === 0 ? "Free" : money(line.unitPrice * line.qty)}
                        onQuantity={(qty) => setQty(line.key, qty)}
                        onRemove={() => removeLine(line.key)}
                        onEdit={item ? () => setEditing({ line, item }) : undefined}
                      />
                    );
                  })}
                </ul>
              </section>

              {claims.length > 0 && (
                <section
                  aria-labelledby="bag-offers"
                  className="rounded-2xl border border-border bg-card p-4 sm:p-5"
                >
                  <h2
                    id="bag-offers"
                    className="mb-3 flex items-center gap-2 font-editorial text-[27px] leading-none"
                  >
                    <Ticket className="size-5 text-primary" aria-hidden="true" /> Saved offers
                  </h2>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Choose an offer">
                    <button
                      type="button"
                      onClick={() => {
                        setClaimId(null);
                        setRewardChoice(null);
                      }}
                      aria-pressed={claimId === null}
                      className={offerOption}
                    >
                      No offer
                    </button>
                    {claims.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setClaimId(c.id);
                          setRewardChoice(null);
                        }}
                        aria-pressed={claimId === c.id}
                        className={offerOption}
                      >
                        {c.offer.summary}
                      </button>
                    ))}
                  </div>
                  {claimId && preview?.offer && !preview.offer.eligible && (
                    <div className="mt-3">
                      <p role="status" className="text-sm text-destructive">
                        {preview.offer.error}
                      </p>
                      {(preview.offer.reward_options?.length ?? 0) > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {preview.offer.reward_options!.map((o) => (
                            <button
                              type="button"
                              key={`${o.menu_item_id}-${o.selections.map((x) => x.option_id).join(".")}`}
                              onClick={() =>
                                setRewardChoice({
                                  menu_item_id: o.menu_item_id,
                                  selections: o.selections,
                                })
                              }
                              className={offerOption}
                            >
                              {o.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {claimId && preview?.offer?.eligible && (
                    <p role="status" className="mt-3 text-sm font-bold text-primary">
                      Offer applied{rewardChoice ? " with your free item" : ""}.
                    </p>
                  )}
                </section>
              )}
            </div>

            <section
              aria-labelledby="bag-summary"
              className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card lg:sticky lg:top-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold/25 bg-primary px-4 py-4 text-primary-foreground sm:px-5">
                <h2 id="bag-summary" className="font-editorial text-[30px] leading-none">
                  Order summary
                </h2>
                {previewing && (
                  <span role="status" className="inline-flex items-center gap-1.5 text-xs">
                    <Loader2 className="size-3.5 motion-safe:animate-spin" /> Updating
                  </span>
                )}
              </div>
              <div className="p-4 sm:p-5">
                <dl className="space-y-1">
                  <Row label="Subtotal" value={money(subtotal)} />
                  {preview && Number(preview.discount_amount ?? 0) > 0 && (
                    <Row label="Discount" value={`−${money(preview.discount_amount ?? 0)}`} />
                  )}
                  {preview?.charges
                    ?.filter((c) => Number(c.amount) > 0)
                    .map((c) => (
                      <Row key={c.kind} label={c.label} value={money(c.amount)} />
                    ))}
                  {preview &&
                    taxValue > 0 &&
                    (preview.tax_breakdown.length > 0 ? (
                      preview.tax_breakdown.map((t) => (
                        <Row
                          key={t.name}
                          label={`${t.name || "Tax"} (${t.rate}%)${preview.prices_include_tax ? " incl." : ""}`}
                          value={money(t.amount)}
                        />
                      ))
                    ) : (
                      <Row label="Tax" value={money(taxValue)} />
                    ))}
                  <Row label={preview ? "Total" : "Estimated total"} value={money(total)} bold />
                </dl>
                <p className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-muted px-3 py-2.5 text-sm">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Sparkles className="size-4 text-primary" aria-hidden="true" /> You’ll earn
                  </span>
                  <span className="font-bold tabular-nums text-primary">+{points} pts</span>
                </p>
                {error && (
                  <div
                    role="alert"
                    className="mt-3 flex items-start gap-2 rounded-xl bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {error}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handlePlaceOrder}
                  disabled={placing || !!error}
                  className="mt-4 flex min-h-[52px] w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                >
                  {placing ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="size-4 motion-safe:animate-spin" /> Placing order…
                    </span>
                  ) : (
                    <>
                      <span>Place order</span>
                      <span className="tabular-nums">{money(total)}</span>
                    </>
                  )}
                </button>
              </div>
            </section>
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

const fulfillmentOptions = [
  { key: "dine_in", label: "Dine-in", icon: Utensils },
  { key: "pickup", label: "Pickup", icon: ShoppingBag },
  { key: "delivery", label: "Delivery", icon: Truck },
] as const;

const offerOption =
  "min-h-[44px] max-w-full break-words rounded-full border border-border bg-background px-3 py-1.5 text-sm font-bold text-foreground hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground";

function CartLine({
  line,
  item,
  total,
  onQuantity,
  onRemove,
  onEdit,
}: {
  line: CartItem;
  item: MenuItem | undefined;
  total: string;
  onQuantity: (qty: number) => void;
  onRemove: () => void;
  onEdit?: () => void;
}) {
  const [failedImage, setFailedImage] = useState<string>();
  const name = item?.name || "Menu item";
  const options = item ? lineSelectionsText(item, line.selections) : "";
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 px-4 py-3 sm:px-5">
      <span
        aria-hidden="true"
        className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted text-xl text-primary sm:row-span-2"
      >
        {item?.image_url && failedImage !== item.image_url ? (
          <img
            src={item.image_url}
            alt=""
            className="size-full object-cover"
            loading="lazy"
            onError={() => setFailedImage(item.image_url)}
          />
        ) : (
          item?.emoji || <Coffee className="size-5" />
        )}
      </span>
      <div className="min-w-0 self-center">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <p className="min-w-0 wrap-break-word text-[15px] font-bold leading-snug">{name}</p>
          <p className="text-[15px] font-extrabold tabular-nums">{total}</p>
        </div>
        {options && <p className="mt-1 wrap-break-word text-xs text-muted-foreground">{options}</p>}
        {line.specialInstructions && (
          <p className="mt-1 wrap-break-word text-xs text-muted-foreground">
            “{line.specialInstructions}”
          </p>
        )}
      </div>
      <div className="col-span-2 flex flex-wrap items-center justify-between gap-1 sm:col-span-1 sm:col-start-2">
        <div className="inline-flex items-center gap-0.5 rounded-full border border-border bg-background">
          <button
            type="button"
            onClick={() => onQuantity(line.qty - 1)}
            aria-label={`Decrease quantity of ${name}`}
            className="grid size-[44px] place-items-center rounded-full text-primary hover:bg-muted"
          >
            <Minus className="size-4" />
          </button>
          <span className="min-w-5 text-center text-sm font-bold tabular-nums">{line.qty}</span>
          <button
            type="button"
            onClick={() => onQuantity(line.qty + 1)}
            aria-label={`Increase quantity of ${name}`}
            className="grid size-[44px] place-items-center rounded-full text-primary hover:bg-muted"
          >
            <Plus className="size-4" />
          </button>
        </div>
        <div className="flex items-center gap-1">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${name}`}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-2.5 text-xs font-bold text-primary hover:bg-muted"
            >
              <Pencil className="size-3" aria-hidden="true" /> Edit
            </button>
          )}
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${name}`}
            className="grid size-[44px] place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
    </li>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-3 py-1 text-sm",
        bold && "mt-3 border-t border-dashed border-border pt-3 font-bold",
      )}
    >
      <dt className={bold ? "text-foreground" : "text-muted-foreground"}>{label}</dt>
      <dd className={cn("shrink-0 text-right tabular-nums", bold && "text-xl tracking-tight")}>
        {value}
      </dd>
    </div>
  );
}
