import type { TableOrderContext } from "@/shared/lib/store";
import { ShoppingBag, Search, X as XIcon, Utensils } from "lucide-react";
import { type MerchantProfile } from "@/shared/types/api.types";
import type { Dispatch, SetStateAction } from "react";

type GuestMenuHeaderProps = {
  merchant: MerchantProfile | null;
  activeTable: TableOrderContext | null;
  setShowCheckout: Dispatch<SetStateAction<boolean>>;
  cartCount: number;
  total: number;
  search: string;
  setSearch: Dispatch<SetStateAction<string>>;
  cats: string[];
  setCat: Dispatch<SetStateAction<string>>;
  cat: string;
};

export function GuestMenuHeader({
  merchant,
  activeTable,
  setShowCheckout,
  cartCount,
  total,
  search,
  setSearch,
  cats,
  setCat,
  cat,
}: GuestMenuHeaderProps) {
  return (
    <div className="sticky top-0 z-10 bg-background px-5 pt-5 pb-3">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl text-foreground">
            {merchant?.business_name || "Menu"}
          </h1>
          {activeTable && (
            <div className="flex items-center gap-1.5 mt-0.5">
              <Utensils className="h-3 w-3 text-ember" />
              <span className="text-xs font-medium text-muted-foreground">
                Table {activeTable.tableName}
              </span>
            </div>
          )}
        </div>
        <button
          onClick={() => setShowCheckout(true)}
          disabled={cartCount === 0}
          className="relative flex h-10 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-medium text-background disabled:opacity-40"
        >
          <ShoppingBag className="h-4 w-4" />
          {cartCount > 0 && (
            <>
              <span>{cartCount}</span>
              <span className="text-xs opacity-70">· NPR {total.toFixed(0)}</span>
            </>
          )}
        </button>
      </div>

      {/* Search */}
      <div className="relative mt-3">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search menu..."
          className="h-10 w-full rounded-xl bg-muted/50 pl-9 pr-4 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-foreground/10"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            className="absolute right-3 top-1/2 -translate-y-1/2"
          >
            <XIcon className="h-4 w-4 text-muted-foreground" />
          </button>
        )}
      </div>

      {/* Categories */}
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {cats.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              cat === c
                ? "bg-foreground text-background"
                : "bg-muted/50 text-muted-foreground hover:bg-muted"
            }`}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}
