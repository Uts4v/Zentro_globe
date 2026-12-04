import { Link } from "@tanstack/react-router";
import { type MenuItem } from "@/shared/types/api.types";
import { ArrowRight } from "lucide-react";
import { CatalogState, MenuItemCard } from "./CustomerMenuCards";
import type { Dispatch, SetStateAction } from "react";
import { stateAction } from "./MenuPresentation";

type CustomerMenuResultsProps = {
  query: string;
  category: string | null;
  filteredItems: MenuItem[];
  setSearch: Dispatch<SetStateAction<string>>;
  setCat: Dispatch<SetStateAction<string | null>>;
  currencySymbol: string;
  setActiveItem: Dispatch<SetStateAction<MenuItem | null>>;
};

export function CustomerMenuResults({
  query,
  category,
  filteredItems,
  setSearch,
  setCat,
  currencySymbol,
  setActiveItem,
}: CustomerMenuResultsProps) {
  return (
    <section aria-labelledby="menu-results" className="mt-4 border-t border-border pt-4 sm:mt-5">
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
  );
}
