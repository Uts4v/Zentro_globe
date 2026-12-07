import type { useTheme } from "@/shared/lib/theme";
import {
  Loader2,
  ShoppingBag,
  Search,
  X as XIcon,
  Utensils,
  Sun,
  Moon,
  ConciergeBell,
  Check,
} from "lucide-react";
import { type TableResolution } from "@/shared/types/api.types";
import { formatCurrency } from "@/shared/lib/currency";
import type { Dispatch, SetStateAction } from "react";

type TableMenuBrowseHeaderProps = {
  merchant: {
    id: number;
    name: string;
    slug: string;
    logo: string | null;
    table_ordering_enabled?: boolean;
  };
  table: { id: number; name: string; table_number: number; public_token: string };
  handleCallWaiter: () => Promise<void>;
  waiterStatus: "idle" | "sending" | "sent";
  waiterCooldown: number;
  setTheme: (t: ReturnType<typeof useTheme>["theme"]) => void;
  themeResolved: "light" | "dark";
  setShowCheckout: Dispatch<SetStateAction<boolean>>;
  cartCount: number;
  total: number;
  currencySymbol: string;
  resolution: TableResolution;
  search: string;
  setSearch: Dispatch<SetStateAction<string>>;
  cats: string[];
  setCat: Dispatch<SetStateAction<string>>;
  cat: string;
};

export function TableMenuBrowseHeader({
  merchant,
  table,
  handleCallWaiter,
  waiterStatus,
  waiterCooldown,
  setTheme,
  themeResolved,
  setShowCheckout,
  cartCount,
  total,
  currencySymbol,
  resolution,
  search,
  setSearch,
  cats,
  setCat,
  cat,
}: TableMenuBrowseHeaderProps) {
  return (
    <div className="sticky top-0 z-10 bg-background px-5 pt-5 pb-3">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl text-foreground">{merchant.name}</h1>
          <div className="flex items-center gap-1.5 mt-0.5">
            <Utensils className="h-3 w-3 text-ember" />
            <span className="text-xs font-medium text-muted-foreground">
              Table {table.table_number}
              {table.name && table.name !== `Table ${table.table_number}` ? ` · ${table.name}` : ""}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleCallWaiter}
            disabled={waiterStatus === "sending" || waiterCooldown > 0}
            className="flex h-10 items-center gap-1.5 rounded-full bg-ember px-3.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-ember/90 active:scale-[0.97] disabled:opacity-60"
            title={
              waiterStatus === "sent" && waiterCooldown > 0
                ? `Waiter on the way - re-enables in ${waiterCooldown}s`
                : "Call a waiter to your table"
            }
          >
            {waiterStatus === "sending" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : waiterStatus === "sent" && waiterCooldown > 0 ? (
              <Check className="h-4 w-4" />
            ) : (
              <ConciergeBell className="h-4 w-4" />
            )}
            {waiterStatus === "sent" && waiterCooldown > 0
              ? `Waiter coming (${waiterCooldown}s)`
              : waiterStatus === "sending"
                ? "Calling..."
                : "Call Waiter"}
          </button>
          <button
            onClick={() => setTheme(themeResolved === "dark" ? "light" : "dark")}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-muted/50 text-foreground transition-colors hover:bg-muted"
            aria-label="Toggle theme"
          >
            {themeResolved === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setShowCheckout(true)}
            disabled={cartCount === 0}
            className="relative flex h-10 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-medium text-background disabled:opacity-40"
          >
            <ShoppingBag className="h-4 w-4" />
            {cartCount > 0 && (
              <>
                <span>{cartCount}</span>
                <span className="text-xs opacity-70">
                  · {formatCurrency(total, currencySymbol, 0)}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {resolution?.active_session && (
        <div className="mt-2.5 flex items-center justify-between rounded-xl border border-ember/20 bg-ember/10 px-3 py-1.5 text-xs text-foreground">
          <div className="flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ember opacity-75"></span>
              <span className="relative inline-flex h-2 w-2 rounded-full bg-ember"></span>
            </span>
            <span className="font-semibold text-ember">
              Open Bill #{resolution.active_session.bill_order_number}
            </span>
            <span className="text-muted-foreground">
              · {resolution.active_session.items_count} items
            </span>
          </div>
          <span className="font-bold text-foreground">
            {currencySymbol} {Number(resolution.active_session.total_amount).toFixed(2)}
          </span>
        </div>
      )}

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
