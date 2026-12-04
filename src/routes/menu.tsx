import { createFileRoute, Link } from "@tanstack/react-router";
import { useStore, cartTotals, cartCount } from "@/lib/store";
import {
  menuApi,
  merchantApi,
  specialApi,
  type MenuCatalog,
  type MenuItem,
  type TodaySpecial,
} from "@/lib/api";
import ProductDetailSheet, {
  type ProductDraft,
} from "@/features/catalog/components/ProductDetailSheet";
import { MobileShell, TopBar } from "@/components/MobileShell";
import {
  ArrowRight,
  Coffee,
  Loader2,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  X,
} from "lucide-react";
import { requireAuth } from "@/lib/auth-guard";
import { useState, useEffect, useMemo, type ReactNode } from "react";
import { formatCurrency } from "@/lib/currency";
import { fromPrice, baseDiscount } from "@/lib/menu-utils";

export const Route = createFileRoute("/menu")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Zentro — Menu" },
      { name: "description", content: "Browse the menu and add items to your cart." },
    ],
  }),
  component: MenuPage,
});

function menuPrice(amount: number, symbol: string) {
  return formatCurrency(amount, symbol, Number.isInteger(amount) ? 0 : 2);
}

function MenuItemCard({
  item,
  currencySymbol,
  onTap,
}: {
  item: MenuItem;
  currencySymbol: string;
  onTap: () => void;
}) {
  const [failedImage, setFailedImage] = useState<string>();
  const hasImage = item.image_url && failedImage !== item.image_url;
  const soldOut = !item.is_available;
  const price = fromPrice(item);
  const discount = baseDiscount(item);
  const hasPricedVariant = item.groups
    ?.find((g) => g.kind === "variant")
    ?.options.some((o) => Number.isFinite(parseFloat(o.price ?? "")));
  const description = item.short_description || item.description;

  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`View ${item.name}${soldOut ? " (sold out)" : ""}`}
      className="group flex h-full w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card text-left transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="relative block aspect-16/10 w-full overflow-hidden bg-muted">
        {hasImage ? (
          <img
            src={item.image_url}
            alt=""
            className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
            onError={() => setFailedImage(item.image_url)}
            loading="lazy"
          />
        ) : (
          <span
            aria-hidden="true"
            className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_center,var(--card),transparent_75%)] text-4xl sm:text-5xl"
          >
            <span className="absolute size-20 rounded-full border border-primary/10 ring-8 ring-primary/5 sm:size-24" />
            <span className="relative">
              {item.emoji || <Coffee className="size-9 text-primary/70" strokeWidth={1.2} />}
            </span>
          </span>
        )}
        <span className="absolute inset-x-2 top-2 flex flex-wrap gap-1 sm:inset-x-3 sm:top-3">
          {soldOut || item.status === "archived" ? (
            <span className="rounded-full bg-card px-2 py-1 text-[11px] font-bold text-foreground">
              {item.status === "archived" ? "Archived" : "Sold out"}
            </span>
          ) : item.is_featured ? (
            <span className="rounded-full border border-gold/30 bg-card px-2 py-1 text-[11px] font-bold text-foreground">
              Featured
            </span>
          ) : null}
          {discount?.percentLabel && (
            <span className="rounded-full bg-primary px-2 py-1 text-[11px] font-bold text-primary-foreground">
              {discount.percentLabel}
            </span>
          )}
        </span>
      </span>
      <span className="flex w-full flex-1 flex-col px-3 pb-3 pt-2.5 sm:p-4">
        {item.category && (
          <span className="mb-1 line-clamp-1 text-[10px] font-bold uppercase tracking-[0.13em] text-muted-foreground">
            {item.category}
          </span>
        )}
        <span className="wrap-break-word font-editorial text-[23px] leading-none text-card-foreground sm:text-[27px]">
          {item.name}
        </span>
        {description && (
          <span className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">
            {description}
          </span>
        )}
        <span className="mt-auto flex flex-wrap items-end justify-between gap-x-1 gap-y-1 pt-3">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 self-center">
            {hasPricedVariant && <span className="text-[11px] text-muted-foreground">From</span>}
            <span className="text-[15px] font-extrabold tabular-nums text-card-foreground">
              {menuPrice(price, currencySymbol)}
            </span>
            {discount && (
              <span className="text-[11px] tabular-nums text-muted-foreground line-through">
                {menuPrice(discount.original, currencySymbol)}
              </span>
            )}
          </span>
          {!soldOut && (
            <span
              aria-hidden="true"
              className="ml-auto grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"
            >
              <Plus className="size-4" />
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

function SpecialBanner({
  special,
  currencySymbol,
  onOrder,
}: {
  special: TodaySpecial;
  currencySymbol: string;
  onOrder?: () => void;
}) {
  const [failedImage, setFailedImage] = useState<string>();
  const price = Number.parseFloat(special.linked_menu_item_price ?? "");
  const discounted =
    Number.isFinite(price) && special.discount_value && special.discount_type !== "none"
      ? Math.max(
          0,
          special.discount_type === "percentage"
            ? price * (1 - special.discount_value / 100)
            : price - special.discount_value,
        )
      : null;

  return (
    <section
      aria-label="Today's special"
      className="grid min-w-0 grid-cols-[1fr_auto] items-stretch overflow-hidden rounded-2xl border border-gold/30 bg-card"
    >
      <div className="min-w-0 self-center p-3.5 sm:p-5">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
          <Sparkles className="size-3.5" aria-hidden="true" /> Today&apos;s special
        </p>
        <h2 className="mt-1 wrap-break-word font-editorial text-[28px] leading-none sm:text-4xl">
          {special.title}
        </h2>
        {special.description && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-snug text-muted-foreground">
            {special.description}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          {Number.isFinite(price) && (
            <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-bold tabular-nums">
              {discounted != null && <span>{menuPrice(discounted, currencySymbol)}</span>}
              <span
                className={
                  discounted != null ? "text-xs text-muted-foreground line-through" : undefined
                }
              >
                {menuPrice(price, currencySymbol)}
              </span>
            </p>
          )}
          {onOrder && (
            <button
              type="button"
              onClick={onOrder}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-left text-sm font-bold text-primary underline-offset-4 hover:underline"
            >
              {special.cta_label || "Order special"}{" "}
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <div className="relative grid w-24 place-items-center overflow-hidden border-l border-gold/20 bg-muted sm:w-40 lg:w-52">
        {special.image_url && failedImage !== special.image_url ? (
          <img
            src={special.image_url}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            onError={() => setFailedImage(special.image_url)}
          />
        ) : (
          <Sparkles className="size-10 text-primary/60" strokeWidth={1.1} aria-hidden="true" />
        )}
      </div>
    </section>
  );
}

function CatalogState({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center rounded-2xl border border-dashed border-border bg-card px-5 py-10 text-center sm:py-14">
      <span className="grid size-12 place-items-center rounded-full bg-muted text-primary">
        <Coffee className="size-5" aria-hidden="true" />
      </span>
      <h2 className="mt-3 font-editorial text-3xl leading-none">{title}</h2>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">{detail}</p>
      {children}
    </div>
  );
}

const stateAction =
  "mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90";

function MenuPage() {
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
            <section className="mt-5 space-y-3 sm:mt-6" aria-label="Find menu items">
              <div className="flex min-h-[48px] items-center gap-2 rounded-xl border border-border bg-card pl-3 pr-1 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary sm:max-w-xl sm:pl-4">
                <Search className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <input
                  type="text"
                  inputMode="search"
                  aria-label="Search menu"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search the menu"
                  className="min-w-0 flex-1 self-stretch bg-transparent text-[16px] text-foreground outline-none placeholder:text-muted-foreground"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="grid size-[44px] shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
              <div
                role="group"
                aria-label="Menu categories"
                className="flex gap-2 overflow-x-auto px-1 pb-2 pt-1 sm:flex-wrap"
              >
                {[null, ...categories].map((name) => (
                  <button
                    key={name ?? ""}
                    type="button"
                    aria-pressed={category === name}
                    onClick={() => setCat(name)}
                    className="min-h-[44px] shrink-0 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  >
                    {name ?? "All items"}
                  </button>
                ))}
              </div>
            </section>
            <section
              aria-labelledby="menu-results"
              className="mt-4 border-t border-border pt-4 sm:mt-5"
            >
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 sm:mb-4">
                <h2
                  id="menu-results"
                  className="wrap-break-word font-editorial text-3xl leading-none sm:text-4xl"
                >
                  {query ? "Search results" : (category ?? "All items")}
                </h2>
                <p role="status" className="min-w-0 wrap-break-word text-sm text-muted-foreground">
                  {filteredItems.length} {filteredItems.length === 1 ? "item" : "items"}
                  {query ? ` for “${query}”` : ""}
                </p>
              </div>
              {filteredItems.length === 0 ? (
                category || query ? (
                  <CatalogState
                    title="No matching items"
                    detail="Try another search or browse the full menu."
                  >
                    <button
                      type="button"
                      className={stateAction}
                      onClick={() => {
                        setSearch("");
                        setCat(null);
                      }}
                    >
                      Clear filters
                    </button>
                  </CatalogState>
                ) : (
                  <CatalogState
                    title="Nothing on the menu yet"
                    detail="Try another café or check back later."
                  >
                    <Link to="/stores" className={stateAction}>
                      Change café <ArrowRight className="size-4" />
                    </Link>
                  </CatalogState>
                )
              ) : (
                <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 xl:gap-4">
                  {filteredItems.map((item) => (
                    <li key={item.id} className="min-w-0">
                      <MenuItemCard
                        item={item}
                        currencySymbol={currencySymbol}
                        onTap={() => setActiveItem(item)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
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
