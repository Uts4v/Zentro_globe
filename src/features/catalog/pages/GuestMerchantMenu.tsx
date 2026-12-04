import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
import { Loader2, ShoppingBag, Utensils, ArrowRight } from "lucide-react";
import { menuApi } from "@/features/catalog/api/menu";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import { type MerchantProfile } from "@/shared/types/api.types";
import { offersApi, type PublicOffer } from "@/features/offers/api/offers";
import { useStore, cartTotal, type MenuItem } from "@/shared/lib/store";
import { GuestMenuItemCard } from "../components/GuestMenuItemCard";
import { GuestMenuCheckout } from "../components/GuestMenuCheckout";
import { GuestMenuHeader } from "../components/GuestMenuHeader";
import { GuestMenuOffers } from "../components/GuestMenuOffers";

const routeApi = getRouteApi("/guest/merchant/$slug");

export function GuestMerchantMenu() {
  const { slug } = routeApi.useParams();
  const navigate = useNavigate();
  const {
    cart,
    add,
    remove,
    activeTable,
    guestSession,
    setGuestName,
    placeGuestOrder,
    setSelectedMerchant,
    pruneCart,
  } = useStore();

  const [merchant, setMerchant] = useState<MerchantProfile | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState("All");
  const [search, setSearch] = useState("");
  const [showCheckout, setShowCheckout] = useState(false);
  const [guestName, setLocalGuestName] = useState(guestSession?.guestName || "");
  const [notes, setNotes] = useState("");
  const [placing, setPlacing] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<{ orderId: string; tableNum: number } | null>(
    null,
  );
  const [offers, setOffers] = useState<PublicOffer[]>([]);

  useEffect(() => {
    offersApi
      .list({ limit: 4 })
      .then((res) => {
        setOffers(res.results || []);
      })
      .catch(() => {});
  }, []);

  // Load merchant + menu
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      merchantApi.bySlug(slug).then((m) => {
        if (!cancelled) {
          setMerchant(m);
          // Bind the cart to this merchant so a cart from another store is
          // discarded (and guest orders go to the right merchant).
          setSelectedMerchant(String(m.id));
        }
      }),
      merchantApi.bySlug(slug).then((m) =>
        menuApi.forMerchant(String(m.id)).then((items) => {
          if (!cancelled) {
            const mapped = items.map((i) => ({
              id: String(i.id),
              name: i.name,
              description: i.description ?? "",
              price: Number(i.price),
              category: i.category ?? "",
              emoji: i.emoji ?? "☕",
              points_per_item: i.points_per_item ?? 0,
              is_available: i.is_available,
              image_url: i.image_url,
            }));
            setMenuItems(mapped);
            // Drop any persisted cart lines not on this menu so the badge and
            // the checkout list always agree.
            pruneCart(new Set(mapped.map((i) => String(i.id))));
          }
        }),
      ),
    ]).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [slug, setSelectedMerchant, pruneCart]);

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
  const total = cartTotal(cart, menuItems);

  // If no table context, redirect to home
  useEffect(() => {
    if (!loading && !activeTable) {
      navigate({ to: "/", replace: true });
    }
  }, [loading, activeTable, navigate]);

  async function handlePlaceOrder() {
    if (placing || cart.length === 0 || !activeTable) return;
    setPlacing(true);
    try {
      setGuestName(guestName);
      const orderId = await placeGuestOrder(notes, guestName);
      setOrderSuccess({ orderId, tableNum: activeTable.tableId });
    } catch (err: any) {
      alert(err?.message || "Failed to place order");
    } finally {
      setPlacing(false);
    }
  }

  // Order success screen
  if (orderSuccess) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-5 text-center">
        <div className="text-6xl mb-4">🎉</div>
        <h1 className="font-display text-3xl text-foreground">Order Placed!</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your order has been sent to the kitchen.
        </p>
        {activeTable && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-muted/60 px-4 py-2">
            <Utensils className="h-4 w-4 text-ember" />
            <span className="text-sm font-medium">Table {activeTable.tableName}</span>
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">Order #{orderSuccess.orderId}</p>
        <button
          onClick={() => {
            setOrderSuccess(null);
          }}
          className="mt-8 flex h-12 items-center gap-2 rounded-2xl bg-foreground px-8 text-sm font-medium text-background active:scale-[0.98]"
        >
          Order More <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  // Checkout sheet
  if (showCheckout) {
    return (
      <GuestMenuCheckout
        setShowCheckout={setShowCheckout}
        activeTable={activeTable}
        guestName={guestName}
        setLocalGuestName={setLocalGuestName}
        notes={notes}
        setNotes={setNotes}
        cart={cart}
        menuItems={menuItems}
        total={total}
        handlePlaceOrder={handlePlaceOrder}
        placing={placing}
      />
    );
  }

  // Main menu view
  return (
    <div className="mx-auto min-h-dvh max-w-lg bg-background">
      {/* Header */}
      <GuestMenuHeader
        merchant={merchant}
        activeTable={activeTable}
        setShowCheckout={setShowCheckout}
        cartCount={cartCount}
        total={total}
        search={search}
        setSearch={setSearch}
        cats={cats}
        setCat={setCat}
        cat={cat}
      />

      {/* Membership banner (subtle, not blocking) */}
      <div className="mx-5 mt-2 rounded-2xl border border-amber-200 bg-amber-50/50 p-3">
        <p className="text-xs text-amber-700">
          <span className="font-semibold">Join Zentro</span> — earn points on every order, unlock
          rewards & member-only offers.{" "}
          <Link
            to="/auth/signup"
            search={{ redirect: `/customer/merchant/${slug}` }}
            className="font-semibold underline"
          >
            Join Free →
          </Link>
        </p>
      </div>

      {/* Special Offers Section */}
      {offers.length > 0 && (
        <GuestMenuOffers offers={offers} />
      )}

      {/* Menu grid */}
      <div className="px-5 mt-4 pb-32">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-4xl mb-2">🍽</p>
            <p className="text-sm text-muted-foreground">No items found</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredItems.map((item) => {
              const cartEntry = cart.find((c) => c.itemId === item.id);
              return (
                <GuestMenuItemCard
                  key={item.id}
                  item={item}
                  qty={cartEntry?.qty ?? 0}
                  onAdd={() => add(item.id)}
                  onRemove={() => remove(item.id)}
                />
              );
            })}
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
            <span className="font-display text-lg">NPR {total.toLocaleString()} →</span>
          </button>
        </div>
      )}
    </div>
  );
}
