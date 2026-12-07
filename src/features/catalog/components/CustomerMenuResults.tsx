import type { MenuItem } from "@/shared/types/api.types";
import { Loader2 } from "lucide-react";
import { MenuItemCard } from "./CustomerMenuCards";
import { stateAction } from "./MenuPresentation";

type CustomerMenuResultsProps = {
  query: string;
  loading: boolean;
  hasCatalog: boolean;
  onRetry: () => void;
  filteredItems: MenuItem[];
  currencySymbol: string;
  setActiveItem: (item: MenuItem) => void;
};

export function CustomerMenuResults({
  query,
  loading,
  hasCatalog,
  onRetry,
  filteredItems,
  currencySymbol,
  setActiveItem,
}: CustomerMenuResultsProps) {
  return (
    <>
      {query && hasCatalog && (
        <p role="status" className="px-5 text-xs text-muted-foreground">
          {filteredItems.length} result{filteredItems.length !== 1 ? "s" : ""} for &quot;{query}
          &quot;
        </p>
      )}
      <section aria-label="Menu items" className="px-5">
        {loading ? (
          <div role="status" className="flex justify-center py-12">
            <Loader2
              className="size-6 text-muted-foreground motion-safe:animate-spin"
              aria-hidden="true"
            />
            <span className="sr-only">Loading menu…</span>
          </div>
        ) : !hasCatalog ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            <p>Couldn&apos;t load this menu right now.</p>
            <button type="button" className={stateAction} onClick={onRetry}>
              Try again
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {query ? `No items match "${query}"` : "No menu items available."}
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-3">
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
  );
}
