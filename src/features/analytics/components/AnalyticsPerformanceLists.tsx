import type { AnalyticsData } from "../types/analytics.types";
import { Users } from "lucide-react";
import { formatNPR } from "./AnalyticsOrderHistoryCard";

type AnalyticsPerformanceListsProps = {
  items: AnalyticsData["top_items"];
  sym: string;
  customers: AnalyticsData["top_customers"];
};

export function AnalyticsPerformanceLists({
  items,
  sym,
  customers,
}: AnalyticsPerformanceListsProps) {
  return (
    <section className="grid gap-3 lg:grid-cols-2">
      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Top items</p>
        <h3 className="font-display mt-1 text-2xl text-foreground">Best sellers</h3>
        {items.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">No orders yet.</p>
        ) : (
          <ul className="mt-5 space-y-3">
            {items.map((item, i) => (
              <li key={i} className="flex items-center gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-mist text-xs font-medium text-foreground">
                  {i + 1}
                </span>
                <span className="flex-1 truncate text-sm text-foreground">{item.name}</span>
                <span className="text-xs text-muted-foreground">{item.total_qty}× sold</span>
                <span className="numeric font-display text-sm text-ember">
                  {formatNPR(item.total_revenue, sym)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="glass-strong rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
              Leaderboard
            </p>
            <h3 className="font-display mt-1 text-2xl text-foreground">Top customers</h3>
          </div>
          <Users className="h-5 w-5 text-muted-foreground" />
        </div>
        {customers.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">No completed orders yet.</p>
        ) : (
          <ul className="mt-5 space-y-3">
            {customers.map((c, i) => (
              <li key={i} className="flex items-center gap-3">
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-medium ${
                    i === 0
                      ? "bg-butter-soft text-ink"
                      : i === 1
                        ? "bg-muted text-muted-foreground"
                        : i === 2
                          ? "bg-warning/15 text-warning"
                          : "bg-mist text-muted-foreground"
                  }`}
                >
                  {i + 1}
                </span>
                <span className="flex-1 truncate text-sm text-foreground">{c.name}</span>
                <span className="text-xs text-muted-foreground">
                  {c.order_count} order{c.order_count !== 1 ? "s" : ""}
                </span>
                <span className="numeric font-display text-sm text-ember">
                  {formatNPR(c.total_spent, sym)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
