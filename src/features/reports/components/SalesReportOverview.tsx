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
  cashOnline: SalesReportResponse["cash_online"] | undefined;
  salesData: SalesReportResponse;
};

export function SalesReportOverview({
  ov,
  sym,
  taxLabel,
  cashOnline,
  salesData,
}: SalesReportOverviewProps) {
  const grossSales = ov?.gross_sales ?? ov?.total_subtotal ?? 0;
  const grandTotal = ov?.grand_total ?? ov?.total_sales ?? 0;
  const netGrandTotal = ov?.net_grand_total ?? grandTotal - (salesData.refunds.amount ?? 0);
  const netSalesAfterRefunds = ov?.net_sales_after_refunds ?? ov?.net_sales ?? 0;
  const netSalesBeforeRefunds = ov?.net_sales_before_refunds ?? netSalesAfterRefunds;
  const hasRefunds = (salesData.refunds.amount ?? 0) > 0;
  const onAccount = cashOnline?.on_account;

  return (
    <div className="space-y-6">
      {/* KPI Cards — Sales vs Collections clearly separated */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="Gross Sales"
          value={fmt(grossSales, sym, 2)}
          sub="Before discounts"
          icon={TrendingUp}
        />
        <KpiCard
          label="Net Sales"
          value={fmt(netSalesAfterRefunds, sym, 2)}
          sub={
            hasRefunds
              ? `Before refunds: ${fmt(netSalesBeforeRefunds, sym, 2)}`
              : "After discounts, excl. tax"
          }
          icon={TrendingUp}
        />
        <KpiCard
          label="Grand Total"
          value={fmt(hasRefunds ? netGrandTotal : grandTotal, sym, 2)}
          sub={hasRefunds ? `Billed: ${fmt(grandTotal, sym, 2)}` : "Final customer bills"}
          icon={ShoppingCart}
        />
        <KpiCard
          label="Orders"
          value={String(ov?.total_orders ?? 0)}
          sub={`Avg ${fmt(ov?.avg_order_value, sym, 2)}`}
          icon={Receipt}
        />
        <KpiCard
          label="Discounts"
          value={fmt(ov?.total_discount, sym, 2)}
          icon={TrendingDown}
        />
        <KpiCard
          label="Net Tax"
          value={fmt(ov?.net_tax ?? ov?.total_tax, sym, 2)}
          sub={
            salesData.tax_policy_label
              ? `${taxLabel} · ${salesData.tax_policy}`
              : taxLabel
          }
          icon={BarChart3}
        />
        <KpiCard
          label="Cash Collected"
          value={fmt(cashOnline?.cash.net ?? cashOnline?.cash.amount, sym, 2)}
          sub={`${cashOnline?.cash.percentage ?? 0}% · net of refunds`}
          icon={Banknote}
        />
        <KpiCard
          label="Online Collected"
          value={fmt(cashOnline?.online.net ?? cashOnline?.online.amount, sym, 2)}
          sub={`${cashOnline?.online.percentage ?? 0}% · net of refunds`}
          icon={CreditCard}
        />
      </section>

      {/* Refunds, On-Account & Customers */}
      <section className="grid gap-3 sm:grid-cols-2">
        <div className="glass-strong rounded-3xl p-5">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Refunds</p>
          <div className="mt-2 flex items-end justify-between">
            <p className="numeric font-display text-3xl font-bold text-foreground">
              {salesData.refunds.count}
            </p>
            <p className="numeric font-display text-lg text-destructive">
              {fmt(salesData.refunds.amount, sym, 2)}
            </p>
          </div>
          {hasRefunds && (
            <p className="mt-2 text-xs text-muted-foreground">
              Sales returns: {fmt(salesData.refunds.sales_returns ?? 0, sym, 2)} · Refunded tax:{" "}
              {fmt(salesData.refunds.refunded_tax ?? 0, sym, 2)}
            </p>
          )}
        </div>
        <div className="glass-strong rounded-3xl p-5">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {onAccount && onAccount.amount > 0 ? "Customers & On-Account" : "Customers"}
          </p>
          <div className="mt-2 flex items-end justify-between">
            <p className="numeric font-display text-3xl font-bold text-foreground">
              {ov?.total_customers ?? 0}
            </p>
            <p className="text-xs text-muted-foreground">{ov?.guest_orders ?? 0} guest orders</p>
          </div>
          {onAccount && onAccount.amount > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              On-account sales: {fmt(onAccount.net, sym, 2)} (Credit {fmt(onAccount.credit, sym, 2)} ·
              Debit {fmt(onAccount.debit, sym, 2)})
            </p>
          )}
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
