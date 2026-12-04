import type { AnalyticsData } from "../types/analytics.types";
import { Users, Receipt, Sparkles, Gift } from "lucide-react";
import { type DateRange } from "@/shared/components/DateRangeSelector";
import { PaymentList, LoyaltyStat, StatRow } from "./AnalyticsCards";

type AnalyticsPaymentAndMembersProps = {
  paymentRows: { method: string; count: number; revenue: number }[];
  sym: string;
  data: AnalyticsData | null;
  dateRange: DateRange;
};

export function AnalyticsPaymentAndMembers({
  paymentRows,
  sym,
  data,
  dateRange,
}: AnalyticsPaymentAndMembersProps) {
  return (
    <section className="grid gap-3 lg:grid-cols-2">
      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Payments</p>
        <h3 className="font-display mt-1 text-2xl text-foreground">Payment methods</h3>
        {paymentRows.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">No payment data yet.</p>
        ) : (
          <PaymentList rows={paymentRows} sym={sym} />
        )}
      </section>

      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Loyalty</p>
        <h3 className="font-display mt-1 text-2xl text-foreground">Member activity</h3>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <LoyaltyStat
            icon={Sparkles}
            label="Points issued"
            value={String(Math.round(data?.loyalty?.points_issued ?? 0))}
          />
          <LoyaltyStat
            icon={Gift}
            label="Rewards redeemed"
            value={String(data?.loyalty?.rewards_redeemed ?? 0)}
          />
          <LoyaltyStat
            icon={Receipt}
            label="Punch redemptions"
            value={String(data?.loyalty?.punch_cards_redeemed ?? 0)}
          />
          <LoyaltyStat
            icon={Users}
            label="Active members"
            value={String(data?.loyalty?.active_members ?? 0)}
          />
        </div>

        <div className="mt-6 space-y-2">
          <StatRow
            label="New customers"
            value={String(data?.customers?.new_customers ?? 0)}
            hint={`${dateRange.dateFrom} → ${dateRange.dateTo}`}
          />
          <StatRow
            label="Returning customers"
            value={String(data?.customers?.returning_customers ?? 0)}
            hint={`${dateRange.dateFrom} → ${dateRange.dateTo}`}
          />
          <StatRow
            label="Guest / walk-in orders"
            value={String(data?.customers?.guest_orders ?? 0)}
            hint="No account on file"
          />
        </div>
      </section>
    </section>
  );
}
