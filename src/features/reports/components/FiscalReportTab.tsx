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
  const oa = data.on_account_summary;

  return (
    <div className="space-y-6">
      {/* Core Fiscal */}
      <section className="glass-strong rounded-3xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Fiscal Summary
            </p>
            <h3 className="font-display mt-1 text-2xl text-foreground">
              {fs.tax_label || "Tax"} {fs.tax_rate}%
            </h3>
          </div>
          {fs.tax_policy_label && (
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
              {fs.tax_policy_label}
            </span>
          )}
        </div>
        <div className="mt-4 space-y-3">
          <StatRow label="Gross Sales" value={fmt(fs.gross_sales, sym, 2)} hint="before discounts" />
          <StatRow label="Discounts" value={fmt(fs.discounts, sym, 2)} hint="subtracted" />
          <StatRow label="Net Sales" value={fmt(fs.net_sales, sym, 2)} hint="after discounts, excl. tax" bold />
          <StatRow label="Sales Returns (Excl. Tax)" value={fmt(fs.sales_returns ?? 0, sym, 2)} />
          <StatRow
            label="Net Sales After Refunds"
            value={fmt(fs.net_sales_after_refunds ?? fs.net_sales, sym, 2)}
            bold
          />
          {Number(fs.service_charge ?? 0) > 0 && (
            <StatRow label="Service Charge" value={fmt(fs.service_charge, sym, 2)} />
          )}
          <StatRow label="Taxable Sales" value={fmt(fs.taxable_sales, sym, 2)} />
          <StatRow label="Sales Excluding Tax" value={fmt(fs.sales_excluding_tax, sym, 2)} />
          <StatRow label="Tax Collected" value={fmt(fs.tax_collected, sym, 2)} />
          <StatRow label="Refunded Tax" value={fmt(fs.refund_tax, sym, 2)} />
          <StatRow
            label="Net Tax"
            value={fmt(fs.net_tax ?? (fs.tax_collected - fs.refund_tax), sym, 2)}
            bold
          />
          <StatRow
            label="Grand Total (Billed)"
            value={fmt(fs.grand_total ?? fs.sales_including_tax, sym, 2)}
          />
          <StatRow
            label="Total Refunds"
            value={fmt(fs.refunds, sym, 2)}
            hint={`${fs.refund_count} refund(s)`}
          />
          <StatRow
            label="Net Grand Total"
            value={fmt(fs.net_grand_total ?? ((fs.grand_total ?? fs.sales_including_tax) - fs.refunds), sym, 2)}
            bold
          />
          <StatRow
            label="Cancelled / Voided"
            value={fmt(fs.cancelled_amount, sym, 2)}
            hint={`${fs.cancelled_orders} orders`}
          />
          <StatRow label="Total Transactions" value={String(fs.total_transactions)} />
          <StatRow label="Average Order" value={fmt(fs.avg_order_value, sym, 2)} />
        </div>
      </section>

      {/* Payment Breakdown (from actual PosPayment records) */}
      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          Payment Collections
        </p>
        <h3 className="font-display mt-1 text-2xl text-foreground">Cash, Online &amp; On-Account Breakdown</h3>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="pb-3 text-left text-xs uppercase tracking-wider text-muted-foreground font-medium">
                  Method
                </th>
                <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                  Collected
                </th>
                <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                  Refunds
                </th>
                <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                  Net
                </th>
                <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                  %
                </th>
              </tr>
            </thead>
            <tbody>
              {pb.methods.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-muted-foreground">
                    No payment collections recorded for this period.
                  </td>
                </tr>
              ) : (
                pb.methods.map((m: any) => (
                  <tr key={m.method} className="border-b border-border/50">
                    <td className="py-3 text-foreground">
                      {m.label || paymentMethodLabel(m.method)}
                    </td>
                    <td className="numeric py-3 text-right text-foreground">
                      {fmt(m.amount, sym, 2)}
                    </td>
                    <td className="numeric py-3 text-right text-destructive">
                      {fmt(m.refunds ?? 0, sym, 2)}
                    </td>
                    <td className="numeric py-3 text-right font-medium text-foreground">
                      {fmt(m.net ?? m.amount, sym, 2)}
                    </td>
                    <td className="py-3 text-right text-muted-foreground">{m.percentage}%</td>
                  </tr>
                ))
              )}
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
            <StatRow label="Cash Collected" value={fmt(cs.cash_sales, sym, 2)} />
            <StatRow label="Cash Refunds" value={fmt(cs.cash_refunds, sym, 2)} />
            <StatRow label="Net Cash" value={fmt(cs.net_cash, sym, 2)} bold />
            <StatRow label="Pay-ins" value={fmt(cs.payins, sym, 2)} />
            <StatRow label="Pay-outs" value={fmt(cs.payouts, sym, 2)} />
            <StatRow label="Cash Drops" value={fmt(cs.cash_drops, sym, 2)} />
          </div>
        </div>
        <div className="glass-strong rounded-3xl p-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-3">
            Online / Bank Summary
          </p>
          <div className="space-y-2">
            <StatRow label="Online Collected" value={fmt(os.online_sales, sym, 2)} />
            <StatRow label="Online Refunds" value={fmt(os.online_refunds, sym, 2)} />
            <StatRow label="Net Online" value={fmt(os.net_online, sym, 2)} bold />
            <StatRow label="Card" value={fmt(os.card, sym, 2)} />
            <StatRow label={paymentMethodLabel("bank_qr")} value={fmt(os.bank_qr, sym, 2)} />
            <StatRow
              label={paymentMethodLabel("mobile_wallet")}
              value={fmt(os.mobile_wallet, sym, 2)}
            />
            {Number(os.other ?? 0) > 0 && (
              <StatRow label={paymentMethodLabel("other")} value={fmt(os.other, sym, 2)} />
            )}
          </div>
        </div>
      </section>

      {oa && (oa.amount > 0 || oa.refunds > 0) && (
        <section className="glass-strong rounded-3xl p-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-3">
            On-Account Sales (Credit / Debit)
          </p>
          <div className="space-y-2">
            <StatRow label="Credit Sales" value={fmt(oa.credit, sym, 2)} />
            <StatRow label="Debit / Prepaid Sales" value={fmt(oa.debit, sym, 2)} />
            <StatRow label="On-Account Refunds" value={fmt(oa.refunds, sym, 2)} />
            <StatRow label="Net On-Account" value={fmt(oa.net, sym, 2)} bold />
          </div>
        </section>
      )}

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
