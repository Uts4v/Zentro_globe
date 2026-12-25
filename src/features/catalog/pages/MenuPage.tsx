import { Link } from "@tanstack/react-router";
import { useStore, cartTotals, cartCount } from "@/shared/lib/store";
import { menuApi } from "@/features/catalog/api/menu";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import { specialApi } from "@/features/catalog/api/specials";
import type { MenuCatalog, MenuItem, TodaySpecial } from "@/shared/types/api.types";
import ProductDetailSheet, {
  type ProductDraft,
} from "@/features/catalog/components/ProductDetailSheet";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";
import { formatCurrency } from "@/shared/lib/currency";
import { ArrowRight, Loader2, ShoppingBag } from "lucide-react";
import { useState, useEffect, useMemo, type CSSProperties } from "react";

import { SpecialBanner } from "../components/CustomerMenuCards";
import { CustomerMenuFilters } from "../components/CustomerMenuFilters";
import { CustomerMenuResults } from "../components/CustomerMenuResults";

function getMerchantAccent(color: string | null | undefined): CSSProperties | undefined {
  if (!color || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color)) return;
  const hex = color.length === 4 ? color.slice(1).replace(/./g, "$&$&") : color.slice(1);
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Choose the stronger contrast independent of the customer's light/dark theme.
  return { backgroundColor: color, color: luminance > 0.179 ? "#000" : "#fff" };
}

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
  const merchantAccent = getMerchantAccent(merchant?.store_theme_color);
  const categories = useMemo(() => {
    const categoryEmojis = new Map<string, string>();
    for (const entry of catalog?.categories ?? []) {
      if (entry.is_active !== false && !categoryEmojis.has(entry.name)) {
        categoryEmojis.set(entry.name, entry.emoji || "🍽️");
      }
    }
    for (const { category } of items) {
      if (category && !categoryEmojis.has(category)) categoryEmojis.set(category, "🍽️");
    }
    return Array.from(categoryEmojis, ([name, emoji]) => ({ name, emoji }));
  }, [catalog, items]);
  const category = categories.some(({ name }) => name === cat) ? cat : null;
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
  const count = cartCount(cart);
  const total = cartTotals(cart);
  const bagTotal = formatCurrency(total, currencySymbol, Number.isInteger(total) ? 0 : 2);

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
    <MobileShell>
      <TopBar title="Menu" />
      <main className={`flex flex-col gap-4 ${count > 0 ? "pb-24" : "pb-6"}`}>
        {!selectedMerchantId && findingStore ? (
          <div role="status" className="flex justify-center py-12">
            <Loader2
              className="size-6 text-muted-foreground motion-safe:animate-spin"
              aria-hidden="true"
            />
            <span className="sr-only">Loading menu…</span>
          </div>
        ) : !selectedMerchantId ? (
          <section className="px-5">
            <div className="rounded-[24px] bg-mist p-8 text-center">
              <p className="text-sm font-semibold text-foreground">No store selected</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Pick a store from the map to view its menu.
              </p>
              <Link
                to="/map"
                className="mt-5 inline-flex h-10 items-center justify-center rounded-full bg-foreground px-6 text-xs font-medium text-background transition-transform active:scale-95"
              >
                Discover stores
              </Link>
            </div>
          </section>
        ) : (
          <>
            {special && (
              <div className="px-5">
                <SpecialBanner
                  key={special.id}
                  special={special}
                  currencySymbol={currencySymbol}
                  onOrder={linkedItem ? () => setActiveItem(linkedItem) : undefined}
                />
              </div>
            )}
            {(merchant || !loading) && (
              <div className="flex items-center justify-between gap-2 px-5">
                {merchant && (
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="grid size-6 shrink-0 place-items-center rounded-lg bg-ember/15 text-xs text-ember"
                    >
                      ☕
                    </span>
                    <p className="truncate text-xs font-semibold text-foreground">
                      {merchant.name}
                    </p>
                  </div>
                )}
                <Link
                  to="/stores" search={{ view: "list", q: undefined, category: undefined, merchant: undefined }}
                  className="ml-auto inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
                >
                  Change café <ArrowRight className="size-3" aria-hidden="true" />
                </Link>
              </div>
            )}
            <CustomerMenuFilters
              search={search}
              setSearch={setSearch}
              merchantName={merchant?.name}
              merchantAccent={merchantAccent}
              categories={categories}
              category={category}
              setCat={setCat}
            />
            <CustomerMenuResults
              query={query}
              loading={loading}
              hasCatalog={!!catalog}
              onRetry={() => setAttempt((n) => n + 1)}
              filteredItems={filteredItems}
              currencySymbol={currencySymbol}
              setActiveItem={setActiveItem}
            />
          </>
        )}
      </main>

      {count > 0 && (
        <Link
          to="/cart"
          aria-label={`View bag: ${count} ${count === 1 ? "item" : "items"}, ${bagTotal}`}
          className="fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[400px] items-center justify-between gap-2 rounded-full bg-foreground px-5 py-3.5 text-background transition-colors"
          style={{
            ...merchantAccent,
            boxShadow: "0 8px 32px -4px rgba(0,0,0,0.25)",
            width: "calc(100% - 40px)",
          }}
        >
          <span className="flex items-center gap-2 text-sm font-medium">
            <ShoppingBag className="size-4 shrink-0" aria-hidden="true" /> {count}{" "}
            {count === 1 ? "item" : "items"}
          </span>
          <span className="font-display text-lg">
            {bagTotal} <span aria-hidden="true">→</span>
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
