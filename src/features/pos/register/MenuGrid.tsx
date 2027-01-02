import { usePosStore } from "../store";
import { requestPosRefresh } from "../offline/loader";
import { useOnlineStatus } from "../offline/hooks";
import { useState, useEffect, useRef } from "react";
import { formatCurrency } from "@/shared/lib/currency";
import { baseDiscount, fromPrice } from "@/shared/lib/menu-utils";
import type { MenuItemSelectable } from "@/shared/types/api.types";
import ProductDetailSheet, {
  type ProductDraft,
} from "@/features/catalog/components/ProductDetailSheet";
import TableSelector, { type SelectTable } from "./TableSelector";
import {
  Search,
  Plus,
  Star,
  Coffee,
  Check,
  RefreshCw,
  SlidersHorizontal,
  Command,
  Sliders,
  ReceiptText,
} from "lucide-react";

/** A product as the POS menu snapshot describes it. */
type PosMenuItem = MenuItemSelectable & {
  id: number;
  is_featured: boolean;
  loyalty_reward: boolean;
  points_per_item: number;
};

export default function MenuGrid({
  showTables,
  onShowTablesChange,
  tablesButtonRef,
  onSelectTable,
  canAddItems,
  onOpenBills,
  billsButtonRef,
}: {
  showTables: boolean;
  onShowTablesChange: (show: boolean) => void;
  tablesButtonRef: React.Ref<HTMLButtonElement>;
  onSelectTable: SelectTable;
  canAddItems: boolean;
  onOpenBills?: () => void;
  billsButtonRef?: React.Ref<HTMLButtonElement>;
}) {
  const menu = usePosStore((s) => s.menu);
  const addItemToCart = usePosStore((s) => s.addItemToCart);
  const posSettings = usePosStore((s) => s.posSettings);
  const savedDataFrom = usePosStore((s) => s.savedDataFrom);
  const isOnline = useOnlineStatus();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [lastAddedId, setLastAddedId] = useState<number | null>(null);
  const [detailItem, setDetailItem] = useState<PosMenuItem | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const allItemsButton = useRef<HTMLButtonElement>(null);

  const currencySymbol = posSettings?.currency_symbol || "Rs";

  /**
   * The POS menu only changes when a merchant edits it, so the terminal cannot
   * know about a new dish on its own. Ask for it: the layout's reload button
   * re-runs the same bootstrap, and this is the one a cashier is already
   * looking at.
   */
  function requestRefresh() {
    requestPosRefresh();
  }

  useEffect(() => {
    if (showTables) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showTables]);

  function browseItems(category: string | null) {
    if (showTables) setSearch("");
    setSelectedCategory(category);
    onShowTablesChange(false);
  }

  if (!menu) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        <p>Loading menu...</p>
      </div>
    );
  }

  const categories = Object.keys(menu.categories);
  const allItems = Array.from(
    new Map(
      Object.values(menu.categories)
        .flat()
        .map((item) => [item.id, item]),
    ).values(),
  );

  function isVisible(item: PosMenuItem) {
    return showUnavailable || item.is_available;
  }

  /**
   * The items the server filed under `cat`.
   *
   * The server groups by `item.category or "Uncategorized"` but still sends the
   * raw `category` on each entry, so a dish saved with no category arrives with
   * `category: ""` while its section is keyed "Uncategorized". Matching the
   * section key against the raw field therefore matched nothing and those
   * dishes were never painted — read the bucket the server actually built.
   */
  function itemsInSection(cat: string) {
    return (menu?.categories[cat] ?? []).filter(isVisible);
  }

  function matchesSearch(item: PosMenuItem) {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) || (item.description ?? "").toLowerCase().includes(q)
    );
  }

  const searchResults = allItems.filter((item) => isVisible(item) && matchesSearch(item));

  function hasOptions(item: PosMenuItem) {
    return (item.groups ?? []).some((g) => g.is_active !== false);
  }

  function flashAdded(id: number) {
    setLastAddedId(id);
    window.setTimeout(() => {
      setLastAddedId((cur) => (cur === id ? null : cur));
    }, 650);
  }

  function handleAdd(item: PosMenuItem) {
    if (!canAddItems) return;
    // Items with variant/modifier groups must go through the detail sheet:
    // the server rejects an unselected required group, and guessing a default
    // here would silently bill the wrong configuration.
    if (hasOptions(item)) {
      setDetailItem(item);
      return;
    }
    const price = fromPrice(item);
    addItemToCart({
      menu_item_id: item.id,
      name: item.name,
      price,
      quantity: 1,
      subtotal: price,
      selections: [],
      special_instructions: "",
    });
    flashAdded(item.id);
  }

  function handleSheetAdd(draft: ProductDraft) {
    if (!canAddItems) return;
    addItemToCart({
      menu_item_id: Number(draft.itemId),
      name: detailItem?.name ?? "",
      price: draft.unitPrice,
      quantity: draft.qty,
      subtotal: draft.unitPrice * draft.qty,
      selections: draft.selections,
      special_instructions: draft.specialInstructions,
    });
    if (detailItem) flashAdded(detailItem.id);
  }

  // Sections when browsing (no search, no specific category)
  const sections = selectedCategory
    ? selectedCategory === "All"
      ? categories
      : [selectedCategory]
    : categories;

  return (
    <section aria-label="Menu catalog" className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-border px-4 pb-0 sm:px-6">
        <div className="flex items-center justify-between gap-3 py-2.5">
          <h1 className="font-editorial text-3xl leading-none text-foreground sm:text-4xl">Menu</h1>
          {onOpenBills && (
            <button
              ref={billsButtonRef}
              type="button"
              onClick={onOpenBills}
              disabled={!isOnline}
              title={isOnline ? undefined : "Use Orders to see bills saved on this device"}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg border border-primary/20 px-3 text-sm font-bold text-primary hover:bg-primary/10 disabled:opacity-40"
            >
              <ReceiptText className="size-4" aria-hidden="true" /> Unpaid bills
            </button>
          )}
        </div>
        <div className={showTables ? "hidden" : "flex items-center gap-1.5 sm:gap-2"}>
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              placeholder="Search menu items…"
              aria-label="Search menu"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-[46px] w-full rounded-lg border border-border bg-card pl-10 pr-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary/50 md:pr-14"
            />
            <kbd
              className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 items-center gap-0.5 rounded border border-border bg-muted/60 px-1.5 py-0.5 text-xs text-muted-foreground md:flex"
              aria-hidden="true"
            >
              <Command className="size-3" /> K
            </kbd>
          </div>
          <button
            type="button"
            onClick={requestRefresh}
            title="Load the latest menu from the server"
            aria-label="Refresh menu"
            className="grid size-[46px] shrink-0 place-items-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setShowUnavailable((v) => !v)}
            title="Toggle unavailable items"
            aria-label="Toggle unavailable items"
            aria-pressed={showUnavailable}
            className={`grid size-[46px] shrink-0 place-items-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              showUnavailable
                ? "border-primary/30 bg-primary/10 text-primary"
                : "border-border bg-card text-foreground hover:bg-muted"
            }`}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
          </button>
        </div>
        {!showTables && savedDataFrom && (
          <p className="mt-2 rounded-lg bg-warning/10 px-3 py-2 text-xs text-foreground">
            This menu was saved on this device. New dishes and price changes will not appear until
            the terminal is back online.
          </p>
        )}
        <div
          role="group"
          aria-label="Catalog views and categories"
          className="flex min-w-0 items-start gap-1.5 pt-2 pb-2.5"
        >
          <CategoryButton
            buttonRef={tablesButtonRef}
            active={showTables}
            onClick={() => onShowTablesChange(true)}
          >
            Tables
          </CategoryButton>
          <CategoryButton
            buttonRef={allItemsButton}
            active={!showTables && selectedCategory === null}
            onClick={() => browseItems(null)}
          >
            All items
          </CategoryButton>
          <div className="flex min-w-0 gap-1.5 overflow-x-auto">
            {categories.map((cat) => (
              <CategoryButton
                key={cat}
                active={!showTables && selectedCategory === cat}
                onClick={() => browseItems(cat)}
              >
                {cat}
              </CategoryButton>
            ))}
          </div>
        </div>
      </header>

      {showTables && (
        <TableSelector
          onSelect={async (id, occupied, signal) => {
            await onSelectTable(id, occupied, signal);
            if (signal.aborted) return;
            browseItems(null);
            allItemsButton.current?.focus();
          }}
        />
      )}
      {!showTables && !canAddItems && (
        <p role="status" className="px-4 py-2 text-sm text-muted-foreground sm:px-6">
          Adding items is unavailable for this bill right now.
        </p>
      )}
      <div
        inert={!canAddItems}
        className={
          showTables
            ? "hidden"
            : "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6 sm:py-5"
        }
      >
        {search ? (
          <section aria-label="Search results">
            <CatalogSectionHeading label="Search results" count={searchResults.length} />
            <ProductGrid
              items={searchResults}
              onAdd={handleAdd}
              lastAddedId={lastAddedId}
              emptyText="No items match your search"
              currencySymbol={currencySymbol}
            />
          </section>
        ) : (
          <div className="space-y-5 sm:space-y-6">
            {sections.map((cat) => {
              const items = itemsInSection(cat);
              if (items.length === 0) return null;
              return (
                <section key={cat} aria-label={cat}>
                  <CatalogSectionHeading
                    label={cat}
                    count={items.length}
                    onView={selectedCategory === null ? () => setSelectedCategory(cat) : undefined}
                  />
                  <ProductGrid
                    items={items}
                    onAdd={handleAdd}
                    lastAddedId={lastAddedId}
                    currencySymbol={currencySymbol}
                  />
                </section>
              );
            })}
            {sections.every((cat) => itemsInSection(cat).length === 0) && (
              <CatalogEmpty label="No items found" />
            )}
          </div>
        )}
      </div>

      {/* Variant / modifier capture for products that publish option groups. */}
      <ProductDetailSheet
        open={!!detailItem}
        item={detailItem}
        currencySymbol={currencySymbol}
        onClose={() => setDetailItem(null)}
        onAdd={handleSheetAdd}
        submitLabel="Add to order"
      />
    </section>
  );
}

function CategoryButton({
  buttonRef,
  active,
  children,
  onClick,
}: {
  buttonRef?: React.Ref<HTMLButtonElement>;
  active: boolean;
  children: string;
  onClick: () => void;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-[44px] shrink-0 rounded-lg border px-3.5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
        active
          ? "border-primary bg-primary text-primary-foreground focus-visible:outline-primary-foreground"
          : "border-transparent text-foreground hover:bg-muted"
      }`}
    >
      {children}
    </button>
  );
}

function CatalogSectionHeading({
  label,
  count,
  onView,
}: {
  label: string;
  count: number;
  onView?: () => void;
}) {
  return (
    <div className="mb-2 flex min-h-[44px] items-center justify-between gap-2 border-b border-border">
      <div className="flex min-w-0 items-baseline gap-2">
        <h2 className="min-w-0 wrap-anywhere text-base font-extrabold text-foreground">{label}</h2>
        <span className="numeric shrink-0 text-xs text-muted-foreground">{count}</span>
      </div>
      {onView && (
        <button
          type="button"
          onClick={onView}
          aria-label={`View all ${label}`}
          className="min-h-[44px] shrink-0 rounded-lg px-2 text-xs font-bold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          View all
        </button>
      )}
    </div>
  );
}

function CatalogEmpty({ label }: { label: string }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card px-4 text-center text-muted-foreground">
      <Coffee className="size-6" aria-hidden="true" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

function ProductGrid({
  items,
  onAdd,
  lastAddedId,
  emptyText,
  currencySymbol,
}: {
  items: PosMenuItem[];
  onAdd: (item: PosMenuItem) => void;
  lastAddedId: number | null;
  emptyText?: string;
  currencySymbol: string;
}) {
  if (items.length === 0) return <CatalogEmpty label={emptyText ?? "No items found"} />;

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.75rem),1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,10.75rem),1fr))] sm:gap-3">
      {items.map((item) => (
        <ProductTile
          key={item.id}
          item={item}
          onAdd={() => onAdd(item)}
          justAdded={lastAddedId === item.id}
          currencySymbol={currencySymbol}
        />
      ))}
    </div>
  );
}

function ProductTile({
  item,
  onAdd,
  justAdded,
  currencySymbol,
}: {
  item: PosMenuItem;
  onAdd: () => void;
  justAdded: boolean;
  currencySymbol: string;
}) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const customizable = (item.groups ?? []).some((g) => g.is_active !== false);
  const discount = baseDiscount(item);
  const free = Number(item.price) === 0 && !customizable;

  return (
    <button
      type="button"
      onClick={onAdd}
      className={`group flex min-w-0 flex-col gap-2.5 rounded-xl border bg-card p-2.5 text-left transition-colors hover:border-primary/45 hover:bg-primary/4 active:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        justAdded ? "border-success/70" : "border-border"
      }`}
    >
      <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:gap-2.5">
        <span
          className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground sm:size-[46px]"
          aria-hidden="true"
        >
          {item.image_url && failedImage !== item.image_url ? (
            <img
              src={item.image_url}
              alt=""
              crossOrigin="anonymous"
              loading="lazy"
              className="size-full object-cover"
              onError={() => setFailedImage(item.image_url ?? null)}
            />
          ) : (
            <Coffee className="size-5" />
          )}
        </span>
        <span className="w-full min-w-0 sm:flex-1">
          <span className="line-clamp-3 wrap-anywhere text-sm leading-snug font-extrabold text-foreground">
            {item.name}
          </span>
          {item.description && (
            <span className="mt-0.5 line-clamp-1 wrap-anywhere text-xs text-muted-foreground">
              {item.description}
            </span>
          )}
        </span>
      </div>
      <div className="mt-auto flex min-w-0 items-end justify-between gap-1.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-1.5">
            {free ? (
              <span className="text-sm font-bold text-success">Free</span>
            ) : (
              <>
                {customizable && <span className="text-xs text-muted-foreground">From</span>}
                <span
                  className={`numeric wrap-anywhere text-sm font-bold ${discount ? "text-destructive" : "text-foreground"}`}
                >
                  {formatCurrency(
                    customizable ? fromPrice(item) : (discount?.discounted ?? Number(item.price)),
                    currencySymbol,
                  )}
                </span>
                {discount && (
                  <span className="numeric text-xs text-muted-foreground line-through">
                    {formatCurrency(discount.original, currencySymbol)}
                  </span>
                )}
              </>
            )}
          </div>
          {(!item.is_available ||
            item.is_featured ||
            item.loyalty_reward ||
            item.points_per_item > 0 ||
            discount?.percentLabel) && (
            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-semibold text-muted-foreground">
              {!item.is_available && (
                <span className="rounded bg-warning/15 px-1.5 text-foreground">Unavailable</span>
              )}
              {item.is_featured && <span>Popular</span>}
              {item.loyalty_reward && <span>Loyalty</span>}
              {discount?.percentLabel && (
                <span className="text-destructive">{discount.percentLabel}</span>
              )}
              {item.points_per_item > 0 && (
                <span className="inline-flex items-center gap-0.5">
                  <Star className="size-3 text-gold" aria-hidden="true" />
                  {item.points_per_item} pts
                </span>
              )}
            </div>
          )}
        </div>
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-lg ${
            justAdded
              ? "bg-success/15 text-success"
              : item.is_available
                ? "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground"
                : "bg-muted text-muted-foreground"
          }`}
        >
          {justAdded ? (
            <Check className="size-4" aria-label="Added" />
          ) : customizable ? (
            <Sliders className="size-4" aria-label="Options" />
          ) : (
            <Plus className="size-4" aria-hidden="true" />
          )}
        </span>
      </div>
    </button>
  );
}
