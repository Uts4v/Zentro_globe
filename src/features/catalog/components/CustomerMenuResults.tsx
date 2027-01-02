import { memo, useState } from "react";
import type { MenuItem } from "@/shared/types/api.types";
import { LayoutGrid, List, SearchX, Utensils } from "lucide-react";
import { MenuItemCard } from "./CustomerMenuCards";
import { stateAction } from "./MenuPresentation";

type CustomerMenuResultsProps = {
  filtered: boolean;
  onReset: () => void;
  loading: boolean;
  hasCatalog: boolean;
  onRetry: () => void;
  filteredItems: MenuItem[];
  currencySymbol: string;
  setActiveItem: (item: MenuItem) => void;
  onAdd: (item: MenuItem) => void;
  quantities: Map<string, number>;
};

const grid = "grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-4";

export const CustomerMenuResults = memo(function CustomerMenuResults({
  filtered,
  onReset,
  loading,
  hasCatalog,
  onRetry,
  filteredItems,
  currencySymbol,
  setActiveItem,
  onAdd,
  quantities,
}: CustomerMenuResultsProps) {
  const [compact, setCompact] = useState(false);
  if (loading)
    return (
      <div role="status" className="mt-5">
        <span className="sr-only">Loading menu…</span>
        <div className="mb-4 h-10 w-36 rounded-full bg-muted motion-safe:animate-pulse" />
        <div className={grid}>
          {Array.from({ length: 8 }, (_, i) => (
            <div
              key={i}
              className="aspect-[.78] rounded-[20px] bg-muted motion-safe:animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  if (!hasCatalog || !filteredItems.length)
    return (
      <div
        className="mt-5 rounded-[22px] border border-border bg-card px-4 py-12 text-center"
        role="status"
      >
        {filtered ? (
          <SearchX className="mx-auto size-7 text-muted-foreground" />
        ) : (
          <Utensils className="mx-auto size-7 text-muted-foreground" />
        )}
        <h2 className="mt-3 text-lg font-bold">
          {!hasCatalog
            ? "Couldn’t load this menu"
            : filtered
              ? "No matching items"
              : "No items available"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {!hasCatalog
            ? "Check your connection and try again."
            : filtered
              ? "Try another search or clear the category."
              : "Check back later or choose another café."}
        </p>
        {(!hasCatalog || filtered) && (
          <button type="button" className={stateAction} onClick={!hasCatalog ? onRetry : onReset}>
            {!hasCatalog ? "Try again" : "Clear filters"}
          </button>
        )}
      </div>
    );
  return (
    <section aria-label="Menu items" className="mt-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div role="status" className="flex items-center gap-2">
          <h2 className="text-xl font-bold tracking-tight md:text-2xl">
            {filtered ? "Results" : "All items"}
          </h2>
          <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground tabular-nums">
            {filteredItems.length}
          </span>
        </div>
        <div
          role="group"
          aria-label="Menu view"
          className="flex rounded-full border border-border bg-card p-1"
        >
          {[LayoutGrid, List].map((Icon, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setCompact(i === 1)}
              aria-pressed={compact === (i === 1)}
              aria-label={i === 1 ? "List view" : "Grid view"}
              className="grid h-10 w-12 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-[#165c39] aria-pressed:text-white"
            >
              <Icon className="size-[18px]" />
            </button>
          ))}
        </div>
      </div>
      <ul className={compact ? "grid gap-3 md:grid-cols-2" : grid}>
        {filteredItems.map((item) => (
          <li key={item.id} className="min-w-0">
            <MenuItemCard
              item={item}
              currencySymbol={currencySymbol}
              compact={compact}
              quantity={quantities.get(String(item.id)) ?? 0}
              onTap={setActiveItem}
              onAdd={onAdd}
            />
          </li>
        ))}
      </ul>
    </section>
  );
});
