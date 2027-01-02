import { Link } from "@tanstack/react-router";
import { useStore, cartTotals, cartCount } from "@/shared/lib/store";
import {
  useMenuCatalog,
  useMerchantList,
  useMerchantSpecials,
} from "@/features/customer-management/hooks/useCustomerData";
import type { MenuItem } from "@/shared/types/api.types";
import ProductDetailSheet from "@/features/catalog/components/ProductDetailSheet";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";
import { formatCurrency } from "@/shared/lib/currency";
import { ArrowRight, ArrowLeftRight, ShoppingBag } from "lucide-react";
import {
  useState,
  useCallback,
  useEffect,
  useMemo,
  useDeferredValue,
  type CSSProperties,
} from "react";

import { SpecialBanner } from "../components/CustomerMenuCards";
import { lineUnitPrice } from "@/shared/lib/menu-utils";
import { menuResults, type MenuSort } from "../components/MenuPresentation";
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
  const selectedMerchantId = useStore((s) => s.selectedMerchantId);
  const setSelectedMerchant = useStore((s) => s.setSelectedMerchant);
  const cart = useStore((s) => s.cart);
  const addLine = useStore((s) => s.addLine);
  const pruneCart = useStore((s) => s.pruneCart);
  const [sort, setSort] = useState<MenuSort>("default");
  const [cat, setCat] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);

  const storeListQuery = useMerchantList(!selectedMerchantId);
  const findingStore =
    typeof window === "undefined" ||
    (!selectedMerchantId && (storeListQuery.isLoading || storeListQuery.isPending));

  useEffect(() => {
    if (selectedMerchantId) return;
    const response = storeListQuery.data;
    if (!response) return;
    const list = Array.isArray(response)
      ? response
      : ((response as { results?: typeof response }).results ?? []);
    const latest = list[list.length - 1];
    if (latest && !useStore.getState().selectedMerchantId) {
      setSelectedMerchant(String(latest.id));
    }
  }, [selectedMerchantId, storeListQuery.data, setSelectedMerchant]);

  const catalogQuery = useMenuCatalog(selectedMerchantId);
  const catalog = catalogQuery.data ?? null;
  const loading = Boolean(selectedMerchantId) && catalogQuery.isLoading;
  const merchantSlug = catalog?.merchant.slug ?? null;
  const specialsQuery = useMerchantSpecials(merchantSlug);
  const specials = specialsQuery.data ?? [];

  useEffect(() => {
    setActiveItem(null);
    setSearch("");
    setCat(null);
  }, [selectedMerchantId]);

  useEffect(() => {
    if (!catalog) return;
    // Keep the persisted bag limited to items on the active café's menu.
    pruneCart(new Set((catalog.items ?? []).map((i) => String(i.id))));
  }, [catalog, pruneCart]);

  const merchant = catalog?.merchant;
  const items = useMemo(() => catalog?.items ?? [], [catalog]);
  const currencySymbol = merchant?.currency_symbol || "Rs";
  const merchantAccent = getMerchantAccent(merchant?.store_theme_color);

  const categories = useMemo(() => {
    const used = new Set(items.map((item) => item.category_name || item.category).filter(Boolean));
    const ordered = new Set<string>();
    for (const entry of catalog?.categories ?? []) {
      if (entry.is_active !== false && used.has(entry.name)) ordered.add(entry.name);
    }
    return [...new Set([...ordered, ...used])];
  }, [catalog, items]);
  const category = cat && categories.includes(cat) ? cat : null;
  const query = useDeferredValue(search.trim());
  const filteredItems = useMemo(
    () => menuResults(items, category, query, sort),
    [items, category, query, sort],
  );
  const special = specials[0];
  const linkedItem =
    special?.linked_menu_item != null
      ? items.find((item) => String(item.id) === String(special.linked_menu_item))
      : undefined;
  const count = cartCount(cart);
  const total = cartTotals(cart);
  const bagTotal = formatCurrency(total, currencySymbol, Number.isInteger(total) ? 0 : 2);
  const quantities = useMemo(() => {
    const byItem = new Map<string, number>();
    for (const line of cart) byItem.set(line.itemId, (byItem.get(line.itemId) ?? 0) + line.qty);
    return byItem;
  }, [cart]);
  const quickAdd = useCallback(
    (item: MenuItem) => {
      addLine({
        itemId: String(item.id),
        qty: 1,
        unitPrice: lineUnitPrice(item),
        selections: [],
        specialInstructions: "",
      });
    },
    [addLine],
  );
  const reset = useCallback(() => {
    setSearch("");
    setCat(null);
  }, []);
  const { refetch } = catalogQuery;

  return (
    <MobileShell wide>
      <TopBar
        compact
        right={
          <Link
            to="/stores"
            search={{ view: "list" }}
            aria-label="Change café"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full bg-accent px-3 text-[13px] font-bold text-accent-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            <span className="hidden min-[360px]:inline">Change café</span>
          </Link>
        }
      />
      <main
        className={`min-w-0 px-4 pt-4 md:px-7 lg:px-8 [&_article]:scroll-mt-16 [&_article]:scroll-mb-44 ${count > 0 ? "pb-24" : "pb-6"}`}
      >
        <CustomerMenuFilters
          search={search}
          setSearch={setSearch}
          merchantName={merchant?.name}
          merchantAccent={merchantAccent}
          categories={categories}
          category={category}
          setCat={setCat}
          sort={sort}
          setSort={setSort}
        />
        {!selectedMerchantId && !findingStore ? (
          <section className="mt-4 rounded-[24px] bg-mist p-8 text-center">
            <p className="text-lg font-bold">Choose a store</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Pick a store in Discover to see its menu.
            </p>
            <Link
              to="/stores"
              search={{ view: "list" }}
              className="mt-5 inline-flex h-12 items-center justify-center rounded-full bg-foreground px-6 text-sm font-bold text-background"
            >
              Discover stores
            </Link>
          </section>
        ) : (
          <>
            {special && !query && !category && (
              <SpecialBanner
                key={special.id}
                special={special}
                currencySymbol={currencySymbol}
                onOrder={linkedItem ? () => setActiveItem(linkedItem) : undefined}
              />
            )}
            <CustomerMenuResults
              filtered={!!(category || query)}
              onReset={reset}
              loading={findingStore || loading}
              hasCatalog={!!catalog}
              onRetry={refetch}
              filteredItems={filteredItems}
              currencySymbol={currencySymbol}
              setActiveItem={setActiveItem}
              onAdd={quickAdd}
              quantities={quantities}
            />
          </>
        )}
      </main>
      <div role="status" className="sr-only">
        {count} {count === 1 ? "item" : "items"} in bag, {bagTotal}
      </div>
      {count > 0 && (
        <Link
          to="/cart"
          aria-label={`View bag, ${count} ${count === 1 ? "item" : "items"}, ${bagTotal}`}
          className="fixed inset-x-4 bottom-[calc(6.6rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[410px] items-center justify-between gap-2 rounded-full bg-[#103e2b] px-5 py-3.5 text-white shadow-[0_8px_32px_-4px_rgba(0,0,0,.25)] ring-2 ring-card/60 lg:bottom-7 lg:left-60 motion-safe:transition-transform motion-safe:hover:-translate-y-0.5"
          style={merchantAccent}
        >
          <span className="flex items-center gap-2 text-sm font-bold">
            <ShoppingBag className="size-[18px] shrink-0" aria-hidden="true" /> View bag ({count})
          </span>
          <span className="inline-flex items-center gap-2 font-bold tabular-nums">
            {bagTotal} <ArrowRight className="size-4" aria-hidden="true" />
          </span>
        </Link>
      )}
      <ProductDetailSheet
        open={!!activeItem}
        item={activeItem}
        currencySymbol={currencySymbol}
        onClose={() => setActiveItem(null)}
        onAdd={addLine}
      />
    </MobileShell>
  );
}
