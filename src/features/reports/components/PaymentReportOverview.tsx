import type { ReportOverview, PaymentAnalyticsResponse } from "../api/reports";
import { Banknote, CreditCard } from "lucide-react";
import { PaymentMethodsChart } from "@/shared/components/charts/index";
import { paymentMethodLabel } from "@/shared/lib/payment-methods";
import { StatRow } from "./ReportCards";
import { fmt } from "./FiscalReportTab";

type PaymentReportOverviewProps = {
  paymentData: PaymentAnalyticsResponse;
  sym: string;
  ov: ReportOverview | undefined;
};

export function PaymentReportOverview({ paymentData, sym, ov }: PaymentReportOverviewProps) {
  return (
    <div className="space-y-6">
      {/* Cash vs Online */}
      <section className="grid gap-3 sm:grid-cols-2">
        <div className="glass-strong rounded-3xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <Banknote className="h-4 w-4 text-success" />
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Cash</p>
          </div>
          <div className="space-y-3">
            <StatRow label="Transactions" value={String(paymentData.cash.count)} />
            <StatRow label="Total Collected" value={fmt(paymentData.cash.amount, sym)} />
            <StatRow label="Average Transaction" value={fmt(paymentData.cash.average, sym, 2)} />
            <StatRow label="% of Total Sales" value={`${paymentData.cash.percentage}%`} />
            <StatRow label="Refunds" value={fmt(paymentData.cash.refunds, sym)} hint="subtracted" />
            <StatRow label="Net Cash" value={fmt(paymentData.cash.net, sym)} bold />
          </div>
        </div>
        <div className="glass-strong rounded-3xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <CreditCard className="h-4 w-4 text-info" />
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Online</p>
          </div>
          <div className="space-y-3">
            <StatRow label="Transactions" value={String(paymentData.online.count)} />
            <StatRow label="Total Collected" value={fmt(paymentData.online.amount, sym)} />
            <StatRow label="Average Transaction" value={fmt(paymentData.online.average, sym, 2)} />
            <StatRow label="% of Total Sales" value={`${paymentData.online.percentage}%`} />
            <StatRow
              label="Refunds"
              value={fmt(paymentData.online.refunds, sym)}
              hint="subtracted"
            />
            <StatRow label="Net Online" value={fmt(paymentData.online.net, sym)} bold />
          </div>
        </div>
      </section>

      {/* Payment Method Breakdown */}
      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Breakdown</p>
        <h3 className="font-display mt-1 text-2xl text-foreground">Payment Methods</h3>
        {paymentData.methods.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">No payment data yet.</p>
        ) : (
          <div className="mt-5 space-y-6">
            <PaymentMethodsChart
              methods={paymentData.methods}
              currencySymbol={sym}
              totalSales={ov?.total_sales ?? 0}
            />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="pb-3 text-left text-xs uppercase tracking-wider text-muted-foreground font-medium">
                      Method
                    </th>
                    <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                      Transactions
                    </th>
                    <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                      Amount
                    </th>
                    <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                      %
                    </th>
                    <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                      Refunds
                    </th>
                    <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                      Net
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paymentData.methods.map((pm) => (
                    <tr key={pm.method} className="border-b border-border/50">
                      <td className="py-3 font-medium capitalize text-foreground">
                        {paymentMethodLabel(pm.method)}
                      </td>
                      <td className="py-3 text-right text-muted-foreground">{pm.count}</td>
                      <td className="numeric py-3 text-right font-medium text-foreground">
                        {fmt(pm.amount, sym)}
                      </td>
                      <td className="py-3 text-right text-muted-foreground">{pm.percentage}%</td>
                      <td className="numeric py-3 text-right text-destructive">
                        {fmt(pm.refunds ?? 0, sym)}
                      </td>
                      <td className="numeric py-3 text-right font-medium text-foreground">
                        {fmt(pm.net ?? pm.amount, sym)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
