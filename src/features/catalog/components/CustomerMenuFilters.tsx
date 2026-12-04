import { Search, X } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

type CustomerMenuFiltersProps = {
  search: string;
  setSearch: Dispatch<SetStateAction<string>>;
  categories: string[];
  category: string | null;
  setCat: Dispatch<SetStateAction<string | null>>;
};

export function CustomerMenuFilters({
  search,
  setSearch,
  categories,
  category,
  setCat,
}: CustomerMenuFiltersProps) {
  return (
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
  );
}
