import { Link } from "@tanstack/react-router";
import { useStore, cartTotals, cartCount } from "@/shared/lib/store";
import { menuApi } from "@/features/catalog/api/menu";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import { specialApi } from "@/features/catalog/api/specials";
import {
  type MenuCatalog,
  type MenuItem,
  type TodaySpecial,
} from "@/shared/types/api.types";
import ProductDetailSheet, {
  type ProductDraft,
} from "@/features/catalog/components/ProductDetailSheet";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";
import { ArrowRight, Coffee, Loader2, ShoppingBag, Store } from "lucide-react";
import { useState, useEffect, useMemo } from "react";


import { CatalogState, SpecialBanner, menuPrice } from "../components/CustomerMenuCards";
import { CustomerMenuFilters } from "../components/CustomerMenuFilters";
import { CustomerMenuResults } from "../components/CustomerMenuResults";
import { stateAction } from "../components/MenuPresentation";

export function MenuPage() {
  const { cart, addLine, pruneCart, selectedMerchantId, setSelectedMerchant } = useStore();
  const [catalog, setCatalog] = useState<MenuCatalog | null>(null);
  const [findingStore, setFindingStore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [cat, setCat] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [specials, setSpecials] = useState<TodaySpecial[]>([]);

  useEffect(() => {
    if (useStore.getState().selectedMerchantId) {
      setFindingStore(false);
      return;
    }
    let cancelled = false;
    merchantApi
      .list()
      .then((response) => {
        const list = Array.isArray(response)
          ? response
          : ((response as { results?: typeof response }).results ?? []);
        const latest = list[list.length - 1];
        if (!cancelled && latest && !useStore.getState().selectedMerchantId) {
          setSelectedMerchant(String(latest.id));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setFindingStore(false);
      });
    return () => {
      cancelled = true;
    };
  }, [setSelectedMerchant]);

  useEffect(() => {
    setCatalog(null);
    setSpecials([]);
    setActiveItem(null);
    if (!selectedMerchantId) return;
    let cancelled = false;
    setLoading(true);
    menuApi
      .catalog(selectedMerchantId)
      .then((result) => {
        if (cancelled) return;
        setCatalog(result);
        // Keep the persisted bag limited to items on the active café's menu.
        pruneCart(new Set((result.items ?? []).map((i) => String(i.id))));
      })
      .catch(() => {
        if (!cancelled) setCatalog(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    merchantApi
      .get(selectedMerchantId)
      .then((m) => {
        if (!cancelled && m.slug)
          return specialApi.forSlug(m.slug).then((data) => {
            if (!cancelled) setSpecials(data);
          });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedMerchantId, attempt, pruneCart]);

  const merchant = catalog?.merchant;
  const items = useMemo(() => catalog?.items ?? [], [catalog]);
  const currencySymbol = merchant?.currency_symbol || "Rs";
  const categories = useMemo(
    () => [
      ...new Set([
        ...(catalog?.categories ?? []).filter((c) => c.is_active !== false).map((c) => c.name),
        ...items.map((item) => item.category).filter(Boolean),
      ]),
    ],
    [catalog, items],
  );
  const category = cat && categories.includes(cat) ? cat : null;
  const query = search.trim();
  const filteredItems = useMemo(() => {
    const q = query.toLowerCase();
    return items.filter(
      (item) =>
        (!category || item.category === category) &&
        (!q ||
          [item.name, item.description, item.short_description].some((text) =>
            text?.toLowerCase().includes(q),
          )),
    );
  }, [items, category, query]);
  const special = specials[0];
  const linkedItem =
    special?.linked_menu_item != null
      ? items.find((item) => String(item.id) === String(special.linked_menu_item))
      : undefined;
  const busy = findingStore || Boolean(selectedMerchantId && loading);
  const count = cartCount(cart);
  const total = cartTotals(cart);

  function handleAdd(draft: ProductDraft) {
    addLine({
      itemId: draft.itemId,
      qty: draft.qty,
      selections: draft.selections,
      specialInstructions: draft.specialInstructions,
      unitPrice: draft.unitPrice,
    });
  }

  return (
    <MobileShell wide>
      <TopBar compact />
      <main className={`mx-5 pt-5 sm:mx-7 sm:pt-7 lg:mx-8 ${count > 0 ? "pb-24" : "pb-8"}`}>
        <header className="relative isolate flex flex-wrap items-end justify-between gap-x-5 gap-y-3 overflow-hidden rounded-2xl bg-primary px-5 py-5 text-primary-foreground sm:px-7 sm:py-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-20 -z-10 grid size-64 rotate-[-17deg] place-items-center rounded-full border border-gold/30 ring-12 ring-primary-foreground/5 lg:right-20"
          >
            <Coffee className="mt-20 size-20 text-primary-foreground/15" strokeWidth={0.7} />
          </div>
          <div className="min-w-0 max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em]">The café menu</p>
            <h1 className="mt-1 wrap-break-word font-editorial text-[44px] leading-none sm:text-[60px]">
              {merchant?.name || "Explore the menu"}
            </h1>
            <p className="mt-2 hidden text-sm leading-snug text-primary-foreground/85 sm:block">
              Browse the menu and customize your order.
            </p>
          </div>
          {selectedMerchantId && (
            <Link
              to="/stores"
              className="relative inline-flex min-h-[44px] items-center gap-2 rounded-full border border-primary-foreground/30 bg-primary px-3 text-sm font-bold hover:bg-primary-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground sm:px-4"
            >
              <Store className="size-4" aria-hidden="true" /> Change café{" "}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </header>

        {busy ? (
          <div
            role="status"
            className="mt-6 flex items-center justify-center gap-2 rounded-2xl border border-border bg-card py-12 text-sm text-muted-foreground"
          >
            <Loader2 className="size-4 motion-safe:animate-spin" /> Loading menu…
          </div>
        ) : !selectedMerchantId ? (
          <div className="mt-5">
            <CatalogState
              title="Choose a café"
              detail="Find a café nearby to browse its menu and start an order."
            >
              <Link to="/map" className={stateAction}>
                Discover cafés <ArrowRight className="size-4" />
              </Link>
            </CatalogState>
          </div>
        ) : !catalog ? (
          <div className="mt-5">
            <CatalogState
              title="Menu unavailable"
              detail="We couldn’t load this café’s menu right now."
            >
              <button
                type="button"
                className={stateAction}
                onClick={() => setAttempt((n) => n + 1)}
              >
                Try again
              </button>
            </CatalogState>
          </div>
        ) : (
          <>
            {special && (
              <div className="mt-4 sm:mt-5">
                <SpecialBanner
                  key={special.id}
                  special={special}
                  currencySymbol={currencySymbol}
                  onOrder={linkedItem ? () => setActiveItem(linkedItem) : undefined}
                />
              </div>
            )}
            <CustomerMenuFilters
              search={search}
              setSearch={setSearch}
              categories={categories}
              category={category}
              setCat={setCat}
            />
            <CustomerMenuResults
              query={query}
              category={category}
              filteredItems={filteredItems}
              setSearch={setSearch}
              setCat={setCat}
              currencySymbol={currencySymbol}
              setActiveItem={setActiveItem}
            />
          </>
        )}
      </main>

      {count > 0 && (
        <Link
          to="/cart"
          className="fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex min-h-[52px] w-[calc(100%-2.5rem)] max-w-[410px] items-center justify-between gap-2 rounded-full border border-primary-foreground/20 bg-primary px-4 py-2 text-primary-foreground shadow-lg hover:bg-primary/95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:inset-x-auto lg:bottom-6 lg:right-8 lg:w-auto lg:gap-7"
        >
          <span className="flex items-center gap-2 text-sm font-bold">
            <ShoppingBag className="size-4 shrink-0" aria-hidden="true" /> View bag{" "}
            <span className="grid min-w-5 place-items-center rounded-full bg-primary-foreground/15 px-1.5 py-0.5 text-xs tabular-nums">
              {count}
            </span>
          </span>
          <span className="flex items-center gap-2 text-sm font-bold tabular-nums">
            {menuPrice(total, currencySymbol)}{" "}
            <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
          </span>
        </Link>
      )}

      <ProductDetailSheet
        open={!!activeItem}
        item={activeItem}
        currencySymbol={currencySymbol}
        onClose={() => setActiveItem(null)}
        onAdd={handleAdd}
      />
    </MobileShell>
  );
}
