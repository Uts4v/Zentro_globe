import { Search, X } from "lucide-react";
import type { CSSProperties } from "react";

export type CustomerMenuCategory = { name: string; emoji: string };

type CustomerMenuFiltersProps = {
  search: string;
  setSearch: (search: string) => void;
  merchantName?: string;
  merchantAccent?: CSSProperties;
  categories: CustomerMenuCategory[];
  category: string | null;
  setCat: (category: string | null) => void;
};

export function CustomerMenuFilters({
  search,
  setSearch,
  merchantName,
  merchantAccent,
  categories,
  category,
  setCat,
}: CustomerMenuFiltersProps) {
  return (
    <>
      <section className="px-5" aria-label="Find menu items">
        <div className="flex h-12 items-center gap-2 rounded-2xl bg-mist px-4 focus-within:ring-1 focus-within:ring-foreground/30">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="text"
            inputMode="search"
            aria-label="Search menu"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={merchantName ? `Search ${merchantName}…` : "Search menu…"}
            className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          {search && (
            <button type="button" onClick={() => setSearch("")} aria-label="Clear search">
              <X className="size-4 text-muted-foreground" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
      <div
        role="group"
        aria-label="Menu categories"
        className="flex gap-2 overflow-x-auto px-5 pb-1"
      >
        {[{ name: null, emoji: "✦" }, ...categories].map(({ name, emoji }) => (
          <button
            key={name ?? ""}
            type="button"
            aria-pressed={category === name}
            onClick={() => setCat(name)}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-medium transition-colors ${
              category === name ? "bg-foreground text-background" : "bg-mist text-foreground"
            }`}
            style={category === name ? merchantAccent : undefined}
          >
            <span aria-hidden="true">{emoji}</span> {name ?? "All"}
          </button>
        ))}
      </div>
    </>
  );
}
