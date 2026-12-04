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
  return (
    <div className="space-y-6">
      <section className="glass-strong rounded-3xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Tax Summary
            </p>
            <h3 className="font-display mt-1 text-2xl text-foreground">
              {taxLabel} {taxSum.tax_rate}%
            </h3>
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
          <StatRow label="Taxable Sales" value={fmt(taxSum.taxable_sales, sym)} />
          <StatRow label="Non-Taxable Sales" value={fmt(taxSum.nontaxable_sales, sym)} />
          <StatRow label="Sales Before Tax" value={fmt(taxSum.sales_excluding_tax, sym)} />
          <StatRow label="Tax Collected" value={fmt(taxSum.tax_collected, sym)} bold />
          <StatRow label="Sales Including Tax" value={fmt(taxSum.sales_with_tax, sym)} />
          <StatRow label="Refund Tax" value={fmt(taxSum.refund_tax, sym)} hint="returned" />
          <StatRow label="Net Tax Collected" value={fmt(taxSum.net_tax, sym)} bold />
        </div>
      </section>

      {/* With Tax / Without Tax Toggle */}
      <section className="grid gap-3 sm:grid-cols-2">
        <div className="glass-strong rounded-3xl p-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-3">
            With Tax
          </p>
          <div className="space-y-2">
            <StatRow label="Gross Sales" value={fmt(ov?.total_sales, sym)} />
            <StatRow label="Tax" value={fmt(taxSum.tax_collected, sym)} />
            <StatRow label="Total" value={fmt(taxSum.sales_with_tax, sym)} bold />
          </div>
        </div>
        <div className="glass-strong rounded-3xl p-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-3">
            Without Tax
          </p>
          <div className="space-y-2">
            <StatRow label="Sales Excl. Tax" value={fmt(taxSum.sales_excluding_tax, sym)} />
            <StatRow label="Discounts" value={fmt(ov?.total_discount, sym)} />
            <StatRow label="Net" value={fmt(ov?.net_sales, sym)} bold />
          </div>
        </div>
      </section>
    </div>
  );
}
