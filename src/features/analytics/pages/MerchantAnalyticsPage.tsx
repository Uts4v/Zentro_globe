import { useMerchantAnalytics } from "../hooks/useMerchantAnalytics";
import { Loader2, Download, FileText, RefreshCw } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { orderApi } from "@/features/transactions/api/orders";
import { type Order } from "@/shared/types/api.types";
import { reportsApi } from "@/features/reports/api/reports";
import { useAuth } from "@/shared/lib/auth";
import {
  DateRangeSelector,
  getDefaultDateRange,
  type DateRange,
} from "@/shared/components/DateRangeSelector";
import { AnalyticsTrendChart, BusiestHoursChart } from "@/shared/components/charts/index";
import { PeriodCard } from "../components/AnalyticsCards";

import { AnalyticsHeadlineMetrics } from "../components/AnalyticsHeadlineMetrics";
import { AnalyticsOrderBreakdown } from "../components/AnalyticsOrderBreakdown";
import { AnalyticsPaymentAndMembers } from "../components/AnalyticsPaymentAndMembers";
import { AnalyticsPerformanceLists } from "../components/AnalyticsPerformanceLists";
import { AnalyticsOrderHistory } from "../components/AnalyticsOrderHistory";

function errorMessage(e: unknown, fallback: string) {
  return e instanceof Error ? e.message : fallback;
}

function formatDay(date: string) {
  const d = new Date(`${date}T12:00:00`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ── Component ─────────────────────────────────────────────────────────────────

export function MerchantAnalyticsPage() {
  const { merchantProfile } = useAuth();
  const [dateRange, setDateRange] = useState<DateRange>(getDefaultDateRange());
  const { data, loading, error, setError, refreshing, loadAnalytics } = useMerchantAnalytics(dateRange);
  const [exporting, setExporting] = useState(false);

  const sym = merchantProfile?.currency_symbol || "Rs";

  // Order history state
  const [historyOrders, setHistoryOrders] = useState<Order[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const perPage = 10;

  async function handleExport(type: "csv" | "pdf") {
    const params = {
      date_from: dateRange.dateFrom,
      date_to: dateRange.dateTo,
      type: "sales",
    };
    setExporting(true);
    try {
      if (type === "csv") await reportsApi.exportCsv(params);
      else await reportsApi.exportPdf(params);
    } catch (e: unknown) {
      setError(errorMessage(e, "Export failed"));
    } finally {
      setExporting(false);
    }
  }

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const orders = await orderApi.merchantHistory({
        search: searchQuery || undefined,
        status: statusFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      setHistoryOrders(orders);
      setHistoryPage(1);
    } catch (e: unknown) {
      setHistoryError(errorMessage(e, "Failed to load order history"));
    } finally {
      setHistoryLoading(false);
    }
  }, [searchQuery, statusFilter, dateFrom, dateTo]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  if (loading)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  if (error)
    return (
      <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        {error}
      </div>
    );

  const daily = data?.daily_revenue ?? [];
  const items = data?.top_items ?? [];
  const customers = data?.top_customers ?? [];
  const busiestHours = data?.busiest_hours ?? [];

  const todayRev = Number(data?.today?.revenue ?? 0);
  const yesterdayRev = Number(data?.yesterday?.revenue ?? 0);
  const todayOrders = Number(data?.today?.orders ?? 0);
  const yesterdayOrders = Number(data?.yesterday?.orders ?? 0);
  const revDelta =
    yesterdayRev > 0 ? Math.round(((todayRev - yesterdayRev) / yesterdayRev) * 100) : 0;
  const ordersDelta =
    yesterdayOrders > 0 ? Math.round(((todayOrders - yesterdayOrders) / yesterdayOrders) * 100) : 0;

  const thisWeek = data?.weekly?.this_week;
  const lastWeek = data?.weekly?.last_week;
  const weekRevDelta =
    thisWeek && lastWeek && lastWeek.revenue > 0
      ? Math.round(((thisWeek.revenue - lastWeek.revenue) / lastWeek.revenue) * 100)
      : 0;
  const weekOrdersDelta =
    thisWeek && lastWeek && lastWeek.orders > 0
      ? Math.round(((thisWeek.orders - lastWeek.orders) / lastWeek.orders) * 100)
      : 0;

  const statusRows = Object.entries(data?.orders_by_status ?? {}).filter(([, v]) => v > 0);
  const fulfillmentRows = Object.entries(data?.orders_by_fulfillment ?? {}).filter(
    ([, v]) => v > 0,
  );
  const typeRows = Object.entries(data?.orders_by_type ?? {}).filter(([, v]) => v > 0);
  const sourceRows = Object.entries(data?.orders_by_source ?? {}).filter(([, v]) => v > 0);
  const paymentRows = data?.orders_by_payment ?? [];

  const totalPages = Math.ceil(historyOrders.length / perPage);
  const pagedOrders = historyOrders.slice((historyPage - 1) * perPage, historyPage * perPage);

  return (
    <div className="space-y-8">
      {/* Header + date range */}
      <div className="workspace-heading">
        <div>
          <p className="workspace-kicker">Performance</p>
          <h1 className="workspace-title">Analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {dateRange.dateFrom} → {dateRange.dateTo}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            disabled={refreshing || loading}
            onClick={() => {
              loadAnalytics(true);
              loadHistory();
            }}
            className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 disabled:opacity-50 transition-colors"
            title="Refresh analytics and orders"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-ember" : ""}`} />
            Refresh
          </button>
          <button
            disabled={exporting}
            onClick={() => handleExport("csv")}
            className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 disabled:opacity-50"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            CSV
          </button>
          <button
            disabled={exporting}
            onClick={() => handleExport("pdf")}
            className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 disabled:opacity-50"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileText className="h-3.5 w-3.5" />
            )}
            PDF
          </button>
          <DateRangeSelector value={dateRange} onChange={setDateRange} />
        </div>
      </div>

      {/* Empty state banner */}
      {(data?.total_orders ?? 0) === 0 && (
        <div className="rounded-2xl border border-warning/30 bg-warning/10 px-5 py-3.5 text-sm text-warning">
          No orders found for <strong>{dateRange.label}</strong> ({dateRange.dateFrom} →{" "}
          {dateRange.dateTo}). Try selecting a wider range like <em>This Month</em> or{" "}
          <em>This Year</em>.
        </div>
      )}

      {/* KPI row */}
      <AnalyticsHeadlineMetrics
        data={data}
        sym={sym}
        dateRange={dateRange}
        todayRev={todayRev}
        revDelta={revDelta}
        todayOrders={todayOrders}
        ordersDelta={ordersDelta}
      />

      {/* Trend + peak hours */}
      <section className="grid gap-3 lg:grid-cols-3">
        <section className="glass-strong rounded-3xl p-6 lg:col-span-2">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
              Revenue & orders
            </p>
            <h2 className="font-display mt-1 text-3xl text-foreground">
              Trend over selected period
            </h2>
          </div>

          <div className="mt-4">
            <AnalyticsTrendChart points={daily} currencySymbol={sym} isLoading={loading} />
          </div>
        </section>

        <section className="glass-strong rounded-3xl p-6">
          <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Peak hours</p>
          <h2 className="font-display mt-1 text-3xl text-foreground">Busiest hours</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Orders by hour of day, selected period
          </p>
          <div className="mt-6">
            <BusiestHoursChart hours={busiestHours} />
          </div>
        </section>
      </section>

      {/* Weekly comparison */}
      <section className="grid gap-3 sm:grid-cols-2">
        <PeriodCard
          title="This week"
          revenue={thisWeek?.revenue ?? 0}
          orders={thisWeek?.orders ?? 0}
          deltaRev={weekRevDelta}
          deltaOrders={weekOrdersDelta}
          vsLabel="vs last week"
          sym={sym}
        />
        <PeriodCard
          title="Last week"
          revenue={lastWeek?.revenue ?? 0}
          orders={lastWeek?.orders ?? 0}
          vsLabel="previous 7 days"
          sym={sym}
        />
      </section>

      {/* Breakdowns */}
      <AnalyticsOrderBreakdown
        statusRows={statusRows}
        fulfillmentRows={fulfillmentRows}
        typeRows={typeRows}
        sourceRows={sourceRows}
      />

      {/* Payments + loyalty */}
      <AnalyticsPaymentAndMembers
        paymentRows={paymentRows}
        sym={sym}
        data={data}
        dateRange={dateRange}
      />

      {/* Top items + top customers */}
      <AnalyticsPerformanceLists items={items} sym={sym} customers={customers} />

      {/* ── Order History Section ──────────────────────────────────────────── */}
      <AnalyticsOrderHistory
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        dateFrom={dateFrom}
        setDateFrom={setDateFrom}
        dateTo={dateTo}
        setDateTo={setDateTo}
        historyError={historyError}
        historyLoading={historyLoading}
        historyOrders={historyOrders}
        pagedOrders={pagedOrders}
        sym={sym}
        totalPages={totalPages}
        setHistoryPage={setHistoryPage}
        historyPage={historyPage}
      />
    </div>
  );
}
