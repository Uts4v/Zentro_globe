import type { ReportOverview, SalesReportResponse } from "../api/reports";
import {
  TrendingUp,
  TrendingDown,
  Receipt,
  Banknote,
  CreditCard,
  ShoppingCart,
  BarChart3,
} from "lucide-react";
import { ReportsTrendChart } from "@/shared/components/charts/index";
import { KpiCard } from "./ReportCards";
import { fmt } from "./FiscalReportTab";

type SalesReportOverviewProps = {
  ov: ReportOverview | undefined;
  sym: string;
  taxLabel: string;
  cashOnline:
    | {
        cash: { count: number; amount: number; percentage: number };
        online: { count: number; amount: number; percentage: number };
      }
    | undefined;
  salesData: SalesReportResponse;
};

export function SalesReportOverview({
  ov,
  sym,
  taxLabel,
  cashOnline,
  salesData,
}: SalesReportOverviewProps) {
  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Total Sales" value={fmt(ov?.total_sales, sym)} icon={TrendingUp} />
        <KpiCard label="Net Sales" value={fmt(ov?.net_sales, sym)} icon={TrendingUp} />
        <KpiCard label="Orders" value={String(ov?.total_orders ?? 0)} icon={Receipt} />
        <KpiCard label="Avg Order" value={fmt(ov?.avg_order_value, sym, 2)} icon={ShoppingCart} />
        <KpiCard
          label="Tax Collected"
          value={fmt(ov?.total_tax, sym)}
          sub={taxLabel}
          icon={BarChart3}
        />
        <KpiCard label="Discounts" value={fmt(ov?.total_discount, sym)} icon={TrendingDown} />
        <KpiCard
          label="Cash Collected"
          value={fmt(cashOnline?.cash.amount, sym)}
          sub={`${cashOnline?.cash.percentage ?? 0}%`}
          icon={Banknote}
        />
        <KpiCard
          label="Online Collected"
          value={fmt(cashOnline?.online.amount, sym)}
          sub={`${cashOnline?.online.percentage ?? 0}%`}
          icon={CreditCard}
        />
      </section>

      {/* Refunds & Customers */}
      <section className="grid gap-3 sm:grid-cols-2">
        <div className="glass-strong rounded-3xl p-5">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Refunds</p>
          <div className="mt-2 flex items-end justify-between">
            <p className="numeric font-display text-3xl font-bold text-foreground">
              {salesData.refunds.count}
            </p>
            <p className="numeric font-display text-lg text-destructive">
              {fmt(salesData.refunds.amount, sym)}
            </p>
          </div>
        </div>
        <div className="glass-strong rounded-3xl p-5">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Customers</p>
          <div className="mt-2 flex items-end justify-between">
            <p className="numeric font-display text-3xl font-bold text-foreground">
              {ov?.total_customers ?? 0}
            </p>
            <p className="text-xs text-muted-foreground">{ov?.guest_orders ?? 0} guest orders</p>
          </div>
        </div>
      </section>

      {/* Daily Trend */}
      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Trend</p>
        <h3 className="font-display mt-1 text-2xl text-foreground">Daily Sales</h3>
        <div className="mt-4">
          <ReportsTrendChart
            data={salesData.daily_trend}
            currencySymbol={sym}
            color="var(--ember)"
            title="Daily Sales"
          />
        </div>
      </section>

      {/* Top Items */}
      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Items</p>
        <h3 className="font-display mt-1 text-2xl text-foreground">Top Selling Items</h3>
        {salesData.top_items.length > 0 ? (
          <ul className="mt-4 space-y-2">
            {salesData.top_items.slice(0, 10).map((item, i) => (
              <li key={i} className="flex items-center gap-3 rounded-2xl bg-mist px-4 py-2.5">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-background text-xs font-medium text-muted-foreground">
                  {i + 1}
                </span>
                <span className="flex-1 truncate text-sm text-foreground">{item.name}</span>
                <span className="text-xs text-muted-foreground">{item.quantity_sold}×</span>
                <span className="numeric font-display text-sm font-medium text-foreground">
                  {fmt(item.revenue, sym)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-6 flex flex-col items-center justify-center py-4 text-center">
            <ShoppingCart className="mb-2 h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No item data for this period</p>
          </div>
        )}
      </section>
    </div>
  );
}
