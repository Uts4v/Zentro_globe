import { Link } from "@tanstack/react-router";
import { FileType, Search } from "lucide-react";
import { type MenuItem } from "@/shared/types/api.types";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import type { Dispatch, SetStateAction } from "react";

type MerchantMenuFiltersProps = {
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  setPage: Dispatch<SetStateAction<number>>;
  filterCat: string | null;
  setFilterCat: Dispatch<SetStateAction<string | null>>;
  sections: string[];
  filterStatus: string;
  setFilterStatus: Dispatch<SetStateAction<string>>;
  loading: boolean;
  pageItems: MenuItem[];
  firstIndex: number;
  visible: MenuItem[];
  hasFilters: boolean;
  clearFilters: () => void;
};

export function MerchantMenuFilters({
  query,
  setQuery,
  setPage,
  filterCat,
  setFilterCat,
  sections,
  filterStatus,
  setFilterStatus,
  loading,
  pageItems,
  firstIndex,
  visible,
  hasFilters,
  clearFilters,
}: MerchantMenuFiltersProps) {
  return (
    <section
      aria-label="Menu filters"
      className="space-y-2 rounded-xl border border-border bg-card p-3 sm:p-4"
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="relative col-span-2 min-w-0 sm:col-span-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            aria-label="Search menu items"
            placeholder="Search items or sections"
            className="pl-9"
          />
        </div>
        <select
          aria-label="Menu section filter"
          value={filterCat === null ? "" : `section:${filterCat}`}
          onChange={(event) => {
            setFilterCat(event.target.value ? event.target.value.slice("section:".length) : null);
            setPage(1);
          }}
          className="h-[44px] min-w-0 w-full rounded-lg border border-input bg-card px-2 text-sm"
        >
          <option value="">All sections</option>
          {sections.map((section) => (
            <option key={section} value={`section:${section}`}>
              {section || "No section"}
            </option>
          ))}
        </select>
        <select
          aria-label="Item status filter"
          value={filterStatus}
          onChange={(event) => {
            setFilterStatus(event.target.value);
            setPage(1);
          }}
          className="h-[44px] min-w-0 w-full rounded-lg border border-input bg-card px-2 text-sm"
        >
          <option value="">All statuses</option>
          <option>Available</option>
          <option>Unavailable</option>
          <option>Draft</option>
          <option>Archived</option>
        </select>
      </div>
      <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
        <div className="flex flex-wrap items-center gap-x-2">
          {!loading && (
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {pageItems.length
                ? `Showing ${firstIndex + 1}–${firstIndex + pageItems.length} of ${visible.length} ${hasFilters ? "matching items" : "items"}`
                : "0 items"}
            </p>
          )}
          {hasFilters && (
            <Button
              variant="ghost"
              type="button"
              onClick={clearFilters}
              className="px-2 text-xs text-primary"
            >
              Clear filters
            </Button>
          )}
        </div>
        <Button asChild variant="ghost" className="px-2 text-xs text-primary">
          <Link to="/merchant/pdf-menu">
            <FileType aria-hidden="true" /> PDF menu
          </Link>
        </Button>
      </div>
    </section>
  );
}
