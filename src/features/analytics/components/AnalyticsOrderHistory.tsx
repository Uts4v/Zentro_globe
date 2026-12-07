import { Loader2, Search, X } from "lucide-react";
import { type Order } from "@/shared/types/api.types";
import { HistoryOrderCard } from "./AnalyticsOrderHistoryCard";
import type { Dispatch, SetStateAction } from "react";

const MAX_HISTORY_DAYS = 60;
function toLocalDateStr(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

type AnalyticsOrderHistoryProps = {
  searchQuery: string;
  setSearchQuery: Dispatch<SetStateAction<string>>;
  statusFilter: string;
  setStatusFilter: Dispatch<SetStateAction<string>>;
  dateFrom: string;
  setDateFrom: Dispatch<SetStateAction<string>>;
  dateTo: string;
  setDateTo: Dispatch<SetStateAction<string>>;
  historyError: string;
  historyLoading: boolean;
  historyOrders: Order[];
  pagedOrders: Order[];
  sym: string;
  totalPages: number;
  setHistoryPage: Dispatch<SetStateAction<number>>;
  historyPage: number;
};

export function AnalyticsOrderHistory({
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  dateFrom,
  setDateFrom,
  dateTo,
  setDateTo,
  historyError,
  historyLoading,
  historyOrders,
  pagedOrders,
  sym,
  totalPages,
  setHistoryPage,
  historyPage,
}: AnalyticsOrderHistoryProps) {
  return (
    <section className="glass-strong rounded-3xl p-6 space-y-5">
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          Order History
        </p>
        <h3 className="font-display mt-1 text-2xl text-foreground">Past orders (up to 2 months)</h3>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center bg-mist/30 p-4 rounded-3xl border border-border/40">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by customer or item..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search orders"
            className="h-10 w-full rounded-2xl bg-mist pl-10 pr-10 text-sm text-foreground outline-none border border-transparent focus:border-border transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              aria-label="Clear date"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="h-10 rounded-2xl bg-mist px-3 text-sm text-foreground outline-none border border-transparent focus:border-border transition-colors cursor-pointer"
          >
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="preparing">Preparing</option>
            <option value="ready">Ready</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              const val = e.target.value;
              if (val) {
                const selected = new Date(val);
                const minDate = new Date();
                minDate.setDate(minDate.getDate() - MAX_HISTORY_DAYS);
                if (selected < minDate) {
                  setDateFrom(toLocalDateStr(minDate));
                  return;
                }
              }
              setDateFrom(val);
            }}
            max={dateTo || toLocalDateStr(new Date())}
            aria-label="Date from"
            className="h-10 rounded-2xl bg-mist px-3 text-sm text-foreground outline-none border border-transparent focus:border-border transition-colors cursor-pointer"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            min={dateFrom || undefined}
            max={toLocalDateStr(new Date())}
            aria-label="Date to"
            className="h-10 rounded-2xl bg-mist px-3 text-sm text-foreground outline-none border border-transparent focus:border-border transition-colors cursor-pointer"
          />
        </div>
      </div>

      {historyError && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {historyError}
        </div>
      )}

      {historyLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : historyOrders.length === 0 ? (
        <div className="rounded-2xl bg-mist/50 py-10 text-center text-sm text-muted-foreground">
          No orders found for the selected filters.
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {pagedOrders.map((order) => (
              <HistoryOrderCard key={order.id} order={order} sym={sym} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                disabled={historyPage === 1}
                className="h-9 rounded-xl bg-mist px-3 text-xs font-medium text-foreground disabled:opacity-40"
              >
                Prev
              </button>
              <span className="text-xs text-muted-foreground">
                Page {historyPage} of {totalPages}
              </span>
              <button
                onClick={() => setHistoryPage((p) => Math.min(totalPages, p + 1))}
                disabled={historyPage === totalPages}
                className="h-9 rounded-xl bg-mist px-3 text-xs font-medium text-foreground disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
