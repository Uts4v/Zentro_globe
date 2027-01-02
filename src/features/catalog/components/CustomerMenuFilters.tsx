import { Link } from "@tanstack/react-router";
import { ArrowUpDown, ChevronDown, LayoutGrid, Search, Store, X } from "lucide-react";
import { useRef, type CSSProperties } from "react";
import { BrowseHeader, CategoryRail, categoryButton } from "@/shared/components/CustomerBrowse";

import { sorts, type MenuSort } from "./MenuPresentation";

type CustomerMenuFiltersProps = {
  search: string;
  setSearch: (search: string) => void;
  merchantName?: string;
  merchantAccent?: CSSProperties;
  categories: string[];
  category: string | null;
  setCat: (category: string | null) => void;
  sort: MenuSort;
  setSort: (sort: MenuSort) => void;
};

export function CustomerMenuFilters({
  search,
  setSearch,
  merchantName,
  merchantAccent,
  categories,
  category,
  setCat,
  sort,
  setSort,
}: CustomerMenuFiltersProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <BrowseHeader
        title="Menu"
        context={
          <Link
            to="/stores"
            search={{ view: "list" }}
            title={merchantName ? `Change café from ${merchantName}` : "Choose a café"}
            className="flex min-h-10 max-w-full items-center gap-1.5 text-[13px] font-bold text-[#304233] hover:underline md:text-[15px] dark:text-foreground"
          >
            <Store className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{merchantName || "Choose a café"}</span>
            <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
          </Link>
        }
      >
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            input.current?.blur();
          }}
          className="flex min-w-0 flex-1 items-center gap-2 pl-3 text-muted-foreground"
        >
          <Search className="size-5 shrink-0" aria-hidden="true" />
          <input
            ref={input}
            type="text"
            enterKeyHint="search"
            inputMode="search"
            aria-label="Search menu"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search menu"
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-none placeholder:text-[14px] placeholder:text-muted-foreground focus-visible:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                input.current?.focus();
              }}
              aria-label="Clear search"
              className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-mist"
            >
              <X className="size-4" />
            </button>
          )}
        </form>
        <label className="relative inline-flex min-w-[44px] shrink-0 items-center justify-center gap-2 overflow-hidden rounded-[14px] bg-[#165c39] px-3 text-sm font-bold text-white transition-colors hover:bg-[#10432a] focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
          <ArrowUpDown className="size-4" aria-hidden="true" />
          <span className="hidden md:inline">{sort === "default" ? "Sort" : sorts[sort]}</span>
          {sort !== "default" && (
            <span className="absolute top-2 right-2 size-1.5 rounded-full bg-amber-300 md:hidden" />
          )}
          <select
            aria-label="Sort menu"
            value={sort}
            onChange={(e) => setSort(e.target.value as MenuSort)}
            className="absolute inset-0 h-full w-full min-w-0 cursor-pointer appearance-none bg-card text-[16px] text-foreground opacity-0"
          >
            {Object.entries(sorts).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </BrowseHeader>
      {categories.length > 0 && (
        <CategoryRail label="Menu categories" selected={category}>
          {[null, ...categories].map((name) => (
            <button
              key={name ?? ""}
              type="button"
              aria-pressed={category === name}
              className={categoryButton}
              style={category === name ? merchantAccent : undefined}
              onClick={() => setCat(name)}
            >
              {!name && <LayoutGrid className="size-4" aria-hidden="true" />}
              {name ? (
                name === name.toUpperCase() ? (
                  <span className="capitalize">{name.toLowerCase()}</span>
                ) : (
                  name
                )
              ) : (
                "All"
              )}
            </button>
          ))}
        </CategoryRail>
      )}
    </>
  );
}
