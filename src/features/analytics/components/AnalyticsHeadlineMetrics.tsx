import type { AnalyticsData } from "../types/analytics.types";
import { TrendingUp, Users, Receipt } from "lucide-react";
import { type DateRange } from "@/shared/components/DateRangeSelector";
import { Kpi } from "./AnalyticsCards";
import { formatNPR } from "./AnalyticsOrderHistoryCard";

type AnalyticsHeadlineMetricsProps = {
  data: AnalyticsData | null;
  sym: string;
  dateRange: DateRange;
  todayRev: number;
  revDelta: number;
  todayOrders: number;
  ordersDelta: number;
};

export function AnalyticsHeadlineMetrics({
  data,
  sym,
  dateRange,
  todayRev,
  revDelta,
  todayOrders,
  ordersDelta,
}: AnalyticsHeadlineMetricsProps) {
  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Kpi
        label="Revenue"
        value={formatNPR(data?.total_revenue, sym)}
        sub={`${dateRange.dateFrom} → ${dateRange.dateTo}`}
        icon={TrendingUp}
      />
      <Kpi
        label="Orders"
        value={String(data?.total_orders ?? 0)}
        sub={`${dateRange.dateFrom} → ${dateRange.dateTo}`}
        icon={Receipt}
      />
      <Kpi
        label="Avg order"
        value={formatNPR(data?.avg_order_value, sym)}
        sub="Per order"
        icon={Receipt}
      />
      <Kpi
        label="Active members"
        value={String(data?.loyalty?.active_members ?? 0)}
        sub="Loyalty members"
        icon={Users}
      />
      <Kpi
        label="Today's revenue"
        value={formatNPR(todayRev, sym)}
        delta={revDelta}
        sub="vs yesterday"
        icon={TrendingUp}
      />
      <Kpi
        label="Orders today"
        value={String(todayOrders)}
        delta={ordersDelta}
        sub="vs yesterday"
        icon={Receipt}
      />
      <Kpi
        label="New customers"
        value={String(data?.customers?.new_customers ?? 0)}
        sub={`${dateRange.dateFrom} → ${dateRange.dateTo}`}
        icon={Users}
      />
      <Kpi
        label="Guest orders"
        value={String(data?.customers?.guest_orders ?? 0)}
        sub="Walk-in, no account"
        icon={Receipt}
      />
    </section>
  );
}
