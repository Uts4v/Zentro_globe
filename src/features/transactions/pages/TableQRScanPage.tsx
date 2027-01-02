import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
import { Loader2, ShoppingBag, Sparkles, Star, Gift, Zap, Check, Clock, ChefHat, CheckCircle2 } from "lucide-react";
import { tableApi } from "@/features/tables/api/tables";
import { menuApi } from "@/features/catalog/api/menu";
import { orderApi } from "@/features/transactions/api/orders";
import { type TableResolution } from "@/shared/types/api.types";
import { offersApi, type PublicOffer } from "@/features/offers/api/offers";
import { useAuth } from "@/shared/lib/auth";
import { useTheme } from "@/shared/lib/theme";
import { useStore, cartTotals, type CartItem } from "@/shared/lib/store";
import { safeUuid } from "@/shared/lib/utils";
import { formatCurrency } from "@/shared/lib/currency";
import { fromPrice } from "@/shared/lib/menu-utils";
import type { MenuItem, MenuCatalog } from "@/shared/types/api.types";
import ProductDetailSheet, {
  type ProductDraft,
} from "@/features/catalog/components/ProductDetailSheet";
import { MenuItemCard } from "../components/TableMenuItemCard";
import { TableOrderConfirmation } from "../components/TableOrderConfirmation";
import { TableOrderCheckout } from "../components/TableOrderCheckout";
import { TableMenuBrowseHeader } from "../components/TableMenuBrowseHeader";
import { TableMenuOffers } from "../components/TableMenuOffers";

const routeApi = getRouteApi("/m/$slug/table/$token");

export function TableQRScanPage() {
  const params = routeApi.useParams();
  const slug = params.slug;
  const token = params.token;
  const navigate = useNavigate();
  const { user } = useAuth();
  const { resolved: themeResolved, setTheme } = useTheme();
  const {
    cart,
    addLine,
    replaceLine,
    setQty,
    removeLine,
    pruneCart,
    setActiveTable,
    setSelectedMerchant,
    setGuestSession,
    activeTable,
    guestSession,
    setGuestName,
    placeOrder,
    placeGuestOrder,
  } = useStore();

  const [resolution, setResolution] = useState<TableResolution | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<MenuCatalog | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [cat, setCat] = useState("All");
  const [search, setSearch] = useState("");
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [editing, setEditing] = useState<CartItem | null>(null);
  const [showCheckout, setShowCheckout] = useState(false);
  const [guestName, setLocalGuestName] = useState(guestSession?.guestName || "");
  const [notes, setNotes] = useState("");
  const [placing, setPlacing] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<{ orderId: string } | null>(null);
  const [waiterStatus, setWaiterStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [waiterCooldown, setWaiterCooldown] = useState(0);

  // Offers and live guest tracking state
  const [offers, setOffers] = useState<PublicOffer[]>([]);
  const [trackedOrder, setTrackedOrder] = useState<any | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  const currencySymbol = catalog?.merchant?.currency_symbol || "Rs";

  // Fetch available offers for guest discovery
  useEffect(() => {
    offersApi
      .list({ limit: 4 })
      .then((res) => {
        setOffers(res.results || []);
      })
      .catch(() => {});
  }, []);

  // Poll live guest order tracking while the order is active and the tab is visible.
  // Stops automatically once the order is completed/cancelled and pauses when the
  // phone screen is locked/hidden, refreshing immediately when the customer returns.
  useEffect(() => {
    if (!orderSuccess?.orderId) {
      setTrackedOrder(null);
      return;
    }
    let cancelled = false;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let consecutiveFailures = 0;
    let isTerminal = false;
    setTrackingLoading(true);

    const schedule = () => {
      if (timer !== null) clearTimeout(timer);
      if (cancelled || isTerminal) return;
      const delay =
        consecutiveFailures === 0
          ? 6_000
          : Math.min(30_000, 6_000 * 2 ** (consecutiveFailures - 1));
      timer = setTimeout(() => {
        timer = null;
        if (cancelled || isTerminal) return;
        if (document.visibilityState === "visible" && navigator.onLine) {
          void pollStatus();
        } else {
          schedule();
        }
      }, delay);
    };

    const pollStatus = async () => {
      if (inFlight || cancelled || isTerminal) return;
      inFlight = true;
      try {
        const order = await orderApi.trackGuest({
          order_id: orderSuccess.orderId,
          table_token: token,
          guest_session_id: guestSession?.guestId,
        });
        consecutiveFailures = 0;
        if (!cancelled) {
          setTrackedOrder(order);
          setTrackingLoading(false);
          if (order.status === "completed" || order.status === "cancelled") {
            isTerminal = true;
          }
        }
      } catch {
        consecutiveFailures = Math.min(consecutiveFailures + 1, 4);
        if (!cancelled) setTrackingLoading(false);
      } finally {
        inFlight = false;
        schedule();
      }
    };

    const onVisibleOrOnline = () => {
      if (cancelled || isTerminal) return;
      if (document.visibilityState === "visible" && navigator.onLine) {
        consecutiveFailures = 0;
        void pollStatus();
      }
    };

    void pollStatus();
    document.addEventListener("visibilitychange", onVisibleOrOnline);
    window.addEventListener("online", onVisibleOrOnline);
    return () => {
      cancelled = true;
      if (timer !== null) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibleOrOnline);
      window.removeEventListener("online", onVisibleOrOnline);
    };
  }, [orderSuccess?.orderId, token, guestSession?.guestId]);

  // Resolve table token
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    tableApi
      .resolve(slug, token)
      .then((r) => {
        if (!cancelled) setResolution(r);
      })
      .catch(() => {
        if (!cancelled) setError("Invalid or expired table QR code. Please scan again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, token]);

  // Set table context once resolved
  useEffect(() => {
    if (loading || !resolution) return;

    const tableCtx = {
      merchantSlug: slug,
      tableToken: token,
      tableId: resolution.table.id,
      tableName: resolution.table.name,
      scannedAt: Date.now(),
    };
    setActiveTable(tableCtx);
    setSelectedMerchant(String(resolution.merchant.id));

    // Auto-create guest session if not already initialized
    if (!guestSession) {
      setGuestSession({
        guestId: safeUuid(),
        guestName: user?.customer_profile?.full_name || user?.first_name || "",
        joinedAt: Date.now(),
      });
    }

    if (user?.role === "merchant") {
      navigate({ to: "/merchant", replace: true });
      return;
    }
  }, [
    loading,
    resolution,
    user,
    slug,
    token,
    navigate,
    setActiveTable,
    setSelectedMerchant,
    setGuestSession,
    guestSession,
  ]);

  // Load menu once resolution is ready.
  // `catalog` (not `forMerchant`) is required: it is the only public payload
  // that carries each item's variant/modifier groups.
  useEffect(() => {
    if (!resolution) return;
    let cancelled = false;
    setMenuLoading(true);

    menuApi
      .catalog(String(resolution.merchant.id))
      .then((c) => {
        if (cancelled) return;
        setCatalog(c);
        setMenuItems(c.items ?? []);
        setMenuError(null);
        // Drop persisted cart lines that aren't on this merchant's menu so a
        // stale cart can't show a phantom count/total after scanning a table.
        pruneCart(new Set((c.items ?? []).map((i) => String(i.id))));
      })
      .catch(() => {
        if (!cancelled) setMenuError("Couldn't load this menu. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setMenuLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [resolution, pruneCart]);

  const cats = useMemo(
    () => ["All", ...Array.from(new Set(menuItems.map((m) => m.category).filter(Boolean)))],
    [menuItems],
  );

  const filteredItems = useMemo(() => {
    let result = cat === "All" ? menuItems : menuItems.filter((m) => m.category === cat);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (m) => m.name.toLowerCase().includes(q) || (m.description ?? "").toLowerCase().includes(q),
      );
    }
    return result;
  }, [menuItems, cat, search]);

  const cartCount = cart.reduce((s, c) => s + c.qty, 0);
  // Option-aware: every cart line already stores its priced unit price.
  const total = cartTotals(cart);

  const itemById = useMemo(() => {
    const m = new Map<string, MenuItem>();
    for (const i of menuItems) m.set(String(i.id), i);
    return m;
  }, [menuItems]);

  /** Total qty of an item across every distinct configuration in the cart. */
  function qtyInCart(itemId: string) {
    return cart.filter((c) => String(c.itemId) === String(itemId)).reduce((s, c) => s + c.qty, 0);
  }

  function handleCardTap(item: MenuItem) {
    const hasOptions = (item.groups ?? []).some((g) => g.is_active !== false);
    if (!hasOptions) {
      // Simple item: one tap adds it, reusing the identical cart line.
      addLine({ itemId: String(item.id), qty: 1, unitPrice: fromPrice(item) });
      return;
    }
    setEditing(null);
    setActiveItem(item);
  }

  function handleSheetAdd(draft: ProductDraft) {
    if (editing) {
      replaceLine(editing.key, {
        itemId: draft.itemId,
        qty: draft.qty,
        selections: draft.selections,
        specialInstructions: draft.specialInstructions,
        unitPrice: draft.unitPrice,
      });
      setEditing(null);
      return;
    }
    addLine({
      itemId: draft.itemId,
      qty: draft.qty,
      selections: draft.selections,
      specialInstructions: draft.specialInstructions,
      unitPrice: draft.unitPrice,
    });
  }

  function handleEditLine(line: CartItem) {
    const item = itemById.get(String(line.itemId));
    if (!item) return;
    setEditing(line);
    setActiveItem(item);
  }

  async function handlePlaceOrder() {
    if (placing || cart.length === 0 || !activeTable) return;
    setPlacing(true);
    try {
      let orderId: string;
      if (user) {
        try {
          orderId = await placeOrder(notes);
        } catch {
          // If authenticated order creation fails, fallback to guest order
          setGuestName(guestName);
          orderId = await placeGuestOrder(notes, guestName);
        }
      } else {
        setGuestName(guestName);
        orderId = await placeGuestOrder(notes, guestName);
      }
      setOrderSuccess({ orderId });
      setShowCheckout(false);
      tableApi.resolve(slug, token).then((r) => setResolution(r)).catch(() => {});
    } catch (err: any) {
      alert(err?.message || "Failed to place order");
    } finally {
      setPlacing(false);
    }
  }

  // Count down the waiter-call cooldown, then re-enable the button.
  useEffect(() => {
    if (waiterStatus !== "sent") return;
    const timer = setInterval(() => {
      setWaiterCooldown((c) => {
        if (c <= 1) {
          setWaiterStatus("idle");
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [waiterStatus]);

  async function handleCallWaiter() {
    if (waiterStatus === "sending" || waiterCooldown > 0 || !resolution) return;
    setWaiterStatus("sending");
    try {
      await orderApi.callWaiter({
        merchant_id: String(resolution.merchant.id),
        table_token: token,
        guest_name:
          user?.customer_profile?.full_name ||
          user?.first_name ||
          guestName.trim() ||
          guestSession?.guestName?.trim() ||
          "",
      });
      setWaiterStatus("sent");
      setWaiterCooldown(60);
    } catch {
      setWaiterStatus("idle");
      alert("Couldn't reach the waiter. Please try again.");
    }
  }

  // Loading state — only block on table resolution, not auth.
  // The page handles logged-in vs guest states after resolution.
  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-xs text-muted-foreground">Reserving your table...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !resolution) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-5 text-center bg-background">
        <p className="text-5xl">🪑</p>
        <p className="text-sm text-muted-foreground">{error ?? "Table not found."}</p>
        <Link
          to="/"
          className="text-sm font-medium text-foreground underline-offset-4 hover:underline"
        >
          Back to home
        </Link>
      </div>
    );
  }

  const merchant = resolution.merchant;
  const table = resolution.table;

  // Order success screen with live guest tracking & offers
  if (orderSuccess) {
    const statusText = trackedOrder?.status || "pending";
    const statusMap: Record<string, { label: string; bg: string; text: string; icon: any }> = {
      pending: { label: "Order Received · Dispatching", bg: "bg-amber-500/10 border-amber-500/20", text: "text-amber-600", icon: Clock },
      confirmed: { label: "Confirmed by Staff", bg: "bg-blue-500/10 border-blue-500/20", text: "text-blue-600", icon: CheckCircle2 },
      preparing: { label: "Cooking in Kitchen", bg: "bg-purple-500/10 border-purple-500/20", text: "text-purple-600", icon: ChefHat },
      ready: { label: "Ready to Serve ✨", bg: "bg-emerald-500/10 border-emerald-500/20", text: "text-emerald-600", icon: Sparkles },
      completed: { label: "Served & Completed", bg: "bg-emerald-500/10 border-emerald-500/20", text: "text-emerald-600", icon: Check },
      cancelled: { label: "Cancelled", bg: "bg-rose-500/10 border-rose-500/20", text: "text-rose-600", icon: Check },
    };
    const currentStatus = statusMap[statusText] || statusMap.pending;
    const StatusIcon = currentStatus.icon;

    return (
      <TableOrderConfirmation
        activeTable={activeTable}
        merchant={merchant}
        trackingLoading={trackingLoading}
        orderSuccess={orderSuccess}
        currentStatus={currentStatus}
        StatusIcon={StatusIcon}
        trackedOrder={trackedOrder}
        currencySymbol={currencySymbol}
        offers={offers}
        setOrderSuccess={setOrderSuccess}
        slug={slug}
        token={token}
        setResolution={setResolution}
        handleCallWaiter={handleCallWaiter}
        waiterStatus={waiterStatus}
        waiterCooldown={waiterCooldown}
      />
    );
  }

  // Checkout view
  if (showCheckout) {
    return (
      <TableOrderCheckout
        setShowCheckout={setShowCheckout}
        activeTable={activeTable}
        merchant={merchant}
        resolution={resolution}
        guestName={guestName}
        setLocalGuestName={setLocalGuestName}
        notes={notes}
        setNotes={setNotes}
        cart={cart}
        itemById={itemById}
        currencySymbol={currencySymbol}
        setQty={setQty}
        handleEditLine={handleEditLine}
        removeLine={removeLine}
        total={total}
        handlePlaceOrder={handlePlaceOrder}
        placing={placing}
        user={user}
        slug={slug}
      />
    );
  }

  // Main menu view (the primary experience)
  return (
    <div className="mx-auto min-h-dvh max-w-lg bg-background">
      {/* Sticky header: merchant + table + cart */}
      <TableMenuBrowseHeader
        merchant={merchant}
        table={table}
        handleCallWaiter={handleCallWaiter}
        waiterStatus={waiterStatus}
        waiterCooldown={waiterCooldown}
        setTheme={setTheme}
        themeResolved={themeResolved}
        setShowCheckout={setShowCheckout}
        cartCount={cartCount}
        total={total}
        currencySymbol={currencySymbol}
        resolution={resolution}
        search={search}
        setSearch={setSearch}
        cats={cats}
        setCat={setCat}
        cat={cat}
      />

      {/* Membership status banner */}
      {user ? (
        <div className="mx-5 mt-3 rounded-2xl border border-emerald-500/20 bg-linear-to-r from-emerald-500/10 to-teal-500/5 p-3.5">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-foreground">
                Logged in as {user.customer_profile?.full_name || user.first_name || "Member"}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Orders placed at this table earn loyalty points automatically.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mx-5 mt-3 rounded-2xl border border-amber-200 bg-linear-to-r from-amber-50/80 to-orange-50/50 p-3.5">
          <div className="flex items-start gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100">
              <Sparkles className="h-4 w-4 text-amber-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-amber-800">Join Zentro — it's free</p>
              <p className="mt-0.5 text-[11px] text-amber-700/80 leading-relaxed">
                Earn points on every order, unlock rewards & member-only offers.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  { icon: Star, text: "Earn points" },
                  { icon: Gift, text: "Rewards" },
                  { icon: Zap, text: "B2G1 deals" },
                ].map(({ icon: Icon, text }) => (
                  <span
                    key={text}
                    className="inline-flex items-center gap-1 rounded-full bg-amber-100/80 px-2 py-0.5 text-[10px] font-medium text-amber-700"
                  >
                    <Icon className="h-2.5 w-2.5" /> {text}
                  </span>
                ))}
              </div>
            </div>
            <Link
              to="/auth/signup"
              search={{ redirect: `/customer/merchant/${slug}` }}
              className="shrink-0 rounded-xl bg-amber-600 px-3 py-1.5 text-[11px] font-semibold text-white active:scale-95 transition-transform"
            >
              Join Free
            </Link>
          </div>
        </div>
      )}

      {/* Special Offers Section */}
      {offers.length > 0 && (
        <TableMenuOffers offers={offers} />
      )}

      {/* Menu grid */}
      <div className="px-5 mt-4 pb-32">
        {menuLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : menuError ? (
          <div className="py-20 text-center">
            <p className="mb-2 text-4xl">📡</p>
            <p className="text-sm text-muted-foreground">{menuError}</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-4xl mb-2">🍽</p>
            <p className="text-sm text-muted-foreground">No items found</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredItems.map((item) => (
              <MenuItemCard
                key={item.id}
                item={item}
                currencySymbol={currencySymbol}
                inCart={qtyInCart(item.id)}
                onTap={() => handleCardTap(item)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Floating cart bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-20 flex justify-center px-5 pb-5">
          <button
            onClick={() => setShowCheckout(true)}
            className="flex w-full max-w-[460px] items-center justify-between rounded-2xl bg-foreground px-6 py-4 text-background shadow-xl transition-all active:scale-[0.98]"
          >
            <span className="flex items-center gap-2 text-sm font-medium">
              <ShoppingBag className="h-4 w-4" /> {cartCount} {cartCount === 1 ? "item" : "items"}
            </span>
            <span className="font-display text-lg">
              {formatCurrency(total, currencySymbol, 0)} →
            </span>
          </button>
        </div>
      )}

      {/* Variant / modifier selection. Rendered last so it stacks above the
          sticky header and floating cart bar. */}
      <ProductDetailSheet
        open={!!activeItem}
        item={activeItem}
        currencySymbol={currencySymbol}
        onClose={() => {
          setActiveItem(null);
          setEditing(null);
        }}
        onAdd={handleSheetAdd}
        submitLabel={editing ? "Update item" : "Add to order"}
        initialQty={editing?.qty}
        initialSelections={editing?.selections}
        initialInstructions={editing?.specialInstructions}
        resetKey={editing?.key}
      />
    </div>
  );
}
