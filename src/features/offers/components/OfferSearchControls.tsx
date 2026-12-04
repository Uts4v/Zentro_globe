import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { Dispatch, SetStateAction } from "react";
import { chip, chipOn, chipOff, type Place } from "./OffersPresentation";

const RADII = [2, 5, 10, 25] as const;

type OfferSearchControlsProps = {
  search: string;
  setSearch: Dispatch<SetStateAction<string>>;
  setFiltersOpen: Dispatch<SetStateAction<boolean>>;
  filtersOpen: boolean;
  radius: number;
  setRadius: Dispatch<SetStateAction<number>>;
  place: Place;
  locate: () => void;
  filtered: boolean;
  resetFilters: () => void;
};

export function OfferSearchControls({
  search,
  setSearch,
  setFiltersOpen,
  filtersOpen,
  radius,
  setRadius,
  place,
  locate,
  filtered,
  resetFilters,
}: OfferSearchControlsProps) {
  return (
    <div className="mt-6 lg:max-w-3xl">
      <div className="flex items-center gap-2 rounded-[18px] border border-border bg-card pl-4 pr-1.5 focus-within:ring-2 focus-within:ring-ring">
        <Search className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
        <label htmlFor="offer-search" className="sr-only">
          Search offers, stores or categories
        </label>
        <input
          id="offer-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search offers, stores or categories…"
          enterKeyHint="search"
          className="h-[52px] min-w-0 flex-1 bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Clear search"
            className="grid h-10 w-10 place-items-center rounded-xl text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setFiltersOpen((v) => !v)}
          aria-expanded={filtersOpen}
          aria-controls="offer-filters"
          aria-label="Filters"
          className={cn(
            "grid h-10 w-10 place-items-center rounded-xl transition-colors",
            filtersOpen ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted",
          )}
        >
          <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>

      {filtersOpen && (
        <div
          id="offer-filters"
          className="mt-2 rounded-[18px] border border-border bg-card p-4 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
        >
          <p className="text-sm font-bold text-foreground">Distance from you</p>
          <p className="text-xs text-muted-foreground">Used with “Near me”.</p>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Distance">
            {RADII.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={radius === r}
                onClick={() => {
                  setRadius(r);
                  if (place.kind !== "near") locate();
                }}
                className={cn(chip, "h-9 px-3.5", radius === r ? chipOn : chipOff)}
              >
                {r} km
              </button>
            ))}
          </div>
          {filtered && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reset filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
