import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { reportsApi } from "@/features/reports/api/reports";
import { ReportsTrendChart } from "@/shared/components/charts/index";
import { paymentMethodLabel } from "@/shared/lib/payment-methods";
import { StatRow } from "./ReportCards";

export function fmt(
  value: number | string | null | undefined,
  symbol = "Rs",
  decimals = 0,
): string {
  const num = Number(value ?? 0);
  return `${symbol} ${num.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function FiscalTab({
  dateFrom,
  dateTo,
  sym,
}: {
  dateFrom: string;
  dateTo: string;
  sym: string;
}) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    reportsApi
      .fiscal({ date_from: dateFrom, date_to: dateTo })
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dateFrom, dateTo]);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) return null;

  const fs = data.fiscal_summary;
  const pb = data.payment_breakdown;
  const cs = data.cash_summary;
  const os = data.online_summary;

  return (
    <div className="space-y-6">
      {/* Core Fiscal */}
      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          Fiscal Summary
        </p>
        <h3 className="font-display mt-1 text-2xl text-foreground">
          {fs.tax_label} {fs.tax_rate}%
        </h3>
        <div className="mt-4 space-y-3">
          <StatRow label="Gross Sales" value={fmt(fs.gross_sales, sym)} />
          <StatRow label="Net Sales" value={fmt(fs.net_sales, sym)} />
          <StatRow label="Sales Before Tax" value={fmt(fs.sales_before_tax, sym)} />
          <StatRow label="Taxable Sales" value={fmt(fs.taxable_sales, sym)} />
          <StatRow label="Tax Collected" value={fmt(fs.tax_collected, sym)} bold />
          <StatRow label="Discounts" value={fmt(fs.discounts, sym)} hint="applied" />
          <StatRow label="Sales Including Tax" value={fmt(fs.sales_including_tax, sym)} />
          <StatRow label="Sales Excluding Tax" value={fmt(fs.sales_excluding_tax, sym)} />
          <StatRow
            label="Refunds"
            value={fmt(fs.refunds, sym)}
            hint={`${fs.refund_count} orders`}
          />
          <StatRow
            label="Cancelled / Voided"
            value={fmt(fs.cancelled_amount, sym)}
            hint={`${fs.cancelled_orders} orders`}
          />
          <StatRow label="Total Transactions" value={String(fs.total_transactions)} />
          <StatRow label="Average Order" value={fmt(fs.avg_order_value, sym, 2)} />
        </div>
      </section>

      {/* Payment Breakdown */}
      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          Payment Collections
        </p>
        <h3 className="font-display mt-1 text-2xl text-foreground">Cash & Online Breakdown</h3>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="pb-3 text-left text-xs uppercase tracking-wider text-muted-foreground font-medium">
                  Method
                </th>
                <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                  Amount
                </th>
                <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                  %
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/50 font-medium">
                <td className="py-3 text-foreground">Cash</td>
                <td className="numeric py-3 text-right text-foreground">{fmt(pb.cash, sym)}</td>
                <td className="py-3 text-right text-muted-foreground">
                  {fs.gross_sales > 0 ? ((pb.cash / fs.gross_sales) * 100).toFixed(1) : 0}%
                </td>
              </tr>
              {pb.methods.map((m: any) => (
                <tr key={m.method} className="border-b border-border/50">
                  <td className="py-3 text-foreground">{paymentMethodLabel(m.method)}</td>
                  <td className="numeric py-3 text-right text-foreground">{fmt(m.amount, sym)}</td>
                  <td className="py-3 text-right text-muted-foreground">{m.percentage}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Cash & Online Summaries */}
      <section className="grid gap-3 sm:grid-cols-2">
        <div className="glass-strong rounded-3xl p-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-3">
            Cash Summary
          </p>
          <div className="space-y-2">
            <StatRow label="Cash Sales" value={fmt(cs.cash_sales, sym)} />
            <StatRow label="Cash Refunds" value={fmt(cs.cash_refunds, sym)} />
            <StatRow label="Net Cash" value={fmt(cs.net_cash, sym)} bold />
            <StatRow label="Pay-ins" value={fmt(cs.payins, sym)} />
            <StatRow label="Pay-outs" value={fmt(cs.payouts, sym)} />
            <StatRow label="Cash Drops" value={fmt(cs.cash_drops, sym)} />
          </div>
        </div>
        <div className="glass-strong rounded-3xl p-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-3">
            Online Summary
          </p>
          <div className="space-y-2">
            <StatRow label="Online Sales" value={fmt(os.online_sales, sym)} />
            <StatRow label="Online Refunds" value={fmt(os.online_refunds, sym)} />
            <StatRow label="Net Online" value={fmt(os.net_online, sym)} bold />
            <StatRow label="Card" value={fmt(os.card, sym)} />
            <StatRow label={paymentMethodLabel("bank_qr")} value={fmt(os.bank_qr, sym)} />
            <StatRow
              label={paymentMethodLabel("mobile_wallet")}
              value={fmt(os.mobile_wallet, sym)}
            />
          </div>
        </div>
      </section>

      {/* Daily Trend */}
      {data.daily_trend && (
        <section className="glass-strong rounded-3xl p-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Trend</p>
          <h3 className="font-display mt-1 text-2xl text-foreground">Daily Fiscal Trend</h3>
          <div className="mt-4">
            <ReportsTrendChart
              data={data.daily_trend}
              currencySymbol={sym}
              color="var(--ember)"
              title="Daily Fiscal Trend"
            />
          </div>
        </section>
      )}
    </div>
  );
}
