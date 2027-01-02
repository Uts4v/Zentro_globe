import type { ReportOverview, TaxSummary } from "../api/reports";
import { StatRow } from "./ReportCards";
import { fmt } from "./FiscalReportTab";

type TaxReportOverviewProps = {
  taxLabel: string;
  taxSum: TaxSummary;
  sym: string;
  ov: ReportOverview | undefined;
};

export function TaxReportOverview({ taxLabel, taxSum, sym, ov }: TaxReportOverviewProps) {
  const grossSales = ov?.gross_sales ?? ov?.total_subtotal ?? 0;
  const netSalesBeforeRefunds = ov?.net_sales_before_refunds ?? taxSum.sales_excluding_tax;
  const salesReturns = ov?.sales_returns ?? 0;
  const netSalesAfterRefunds = ov?.net_sales_after_refunds ?? ov?.net_sales ?? 0;

  return (
    <div className="space-y-6">
      <section className="glass-strong rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Tax Summary
            </p>
            <h3 className="font-display mt-1 text-2xl text-foreground">
              {taxLabel} {taxSum.tax_rate}%
            </h3>
            {taxSum.tax_policy_label && (
              <p className="mt-1 text-xs text-muted-foreground">{taxSum.tax_policy_label}</p>
            )}
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              taxSum.tax_enabled ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"
            }`}
          >
            {taxSum.tax_enabled ? "Enabled" : "Disabled"}
          </span>
        </div>

        <div className="space-y-3">
          <StatRow label="Taxable Sales" value={fmt(taxSum.taxable_sales, sym, 2)} />
          <StatRow label="Non-Taxable Sales" value={fmt(taxSum.nontaxable_sales, sym, 2)} />
          <StatRow label="Sales Excluding Tax" value={fmt(taxSum.sales_excluding_tax, sym, 2)} />
          <StatRow label="Tax Collected" value={fmt(taxSum.tax_collected, sym, 2)} bold />
          <StatRow
            label="Sales Including Tax (Grand Total)"
            value={fmt(taxSum.sales_with_tax, sym, 2)}
          />
          <StatRow label="Refunded Tax" value={fmt(taxSum.refund_tax, sym, 2)} hint="returned" />
          <StatRow label="Net Tax Collected" value={fmt(taxSum.net_tax, sym, 2)} bold />
        </div>
      </section>

      {/* With Tax / Without Tax Breakdown */}
      <section className="grid gap-3 sm:grid-cols-2">
        <div className="glass-strong rounded-3xl p-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-3">
            With Tax {taxSum.prices_include_tax ? "(Inclusive)" : "(Exclusive)"}
          </p>
          <div className="space-y-2">
            <StatRow label="Sales Excl. Tax" value={fmt(taxSum.sales_excluding_tax, sym, 2)} />
            <StatRow label="Tax Collected" value={fmt(taxSum.tax_collected, sym, 2)} />
            <StatRow label="Grand Total (Incl. Tax)" value={fmt(taxSum.sales_with_tax, sym, 2)} bold />
            <StatRow label="Refunded Tax" value={fmt(taxSum.refund_tax, sym, 2)} />
            <StatRow label="Net Tax" value={fmt(taxSum.net_tax, sym, 2)} bold />
          </div>
        </div>
        <div className="glass-strong rounded-3xl p-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-3">
            Without Tax (Sales Breakdown)
          </p>
          <div className="space-y-2">
            <StatRow label="Gross Sales" value={fmt(grossSales, sym, 2)} />
            <StatRow label="Discounts" value={fmt(ov?.total_discount, sym, 2)} />
            <StatRow label="Net Sales (Excl. Tax)" value={fmt(netSalesBeforeRefunds, sym, 2)} />
            <StatRow label="Sales Returns (Excl. Tax)" value={fmt(salesReturns, sym, 2)} />
            <StatRow
              label="Net Sales After Refunds"
              value={fmt(netSalesAfterRefunds, sym, 2)}
              bold
            />
          </div>
        </div>
      </section>
    </div>
  );
}
