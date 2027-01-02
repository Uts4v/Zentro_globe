import { Clock, Loader2, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { analyticsApi } from "@/features/analytics/api/analytics";
import { useAuth } from "@/shared/lib/auth";

import { MerchantSalesSnapshot } from "../components/MerchantSalesSnapshot";
import { MerchantOverviewNotices } from "../components/MerchantOverviewNotices";
import { formatMoney } from "../components/MerchantOverviewPresentation";

interface AnalyticsResponse {
  daily_revenue?: { date: string; revenue: number; orders: number }[];
  today?: { orders: number; revenue: number };
  yesterday?: { orders: number; revenue: number };
  loyalty?: { active_members?: number };
  top_customers?: { name: string; order_count: number; total_spent: number }[];
  top_items?: { name: string; total_qty: number; total_revenue: number }[];
}

export function MerchantOverviewPage() {
  const { merchantProfile } = useAuth();
  const merchantId = merchantProfile?.id;
  const symbol = merchantProfile?.currency_symbol || "Rs";
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOverview = useCallback(async () => {
    if (!merchantId) return;
    setLoading(true);
    setError("");
    try {
      setData(await analyticsApi.merchant(30));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load merchant overview");
    } finally {
      setLoading(false);
    }
  }, [merchantId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const orders = Number(data?.today?.orders ?? 0);
  const revenue = Number(data?.today?.revenue ?? 0);
  const previousRevenue = Number(data?.yesterday?.revenue ?? 0);
  const revenueChange =
    previousRevenue > 0 ? Math.round(((revenue - previousRevenue) / previousRevenue) * 100) : null;
  const stats = [
    { label: "Orders today", value: orders.toLocaleString() },
    { label: "Average order", value: formatMoney(orders > 0 ? revenue / orders : 0, symbol) },
    {
      label: "Active members",
      value: Number(
        data?.loyalty?.active_members ?? data?.top_customers?.length ?? 0,
      ).toLocaleString(),
    },
  ];
  const trend = (data?.daily_revenue ?? []).slice(-12).map((day) => ({
    date: day.date,
    count: Number(day.orders ?? 0),
    revenue: Number(day.revenue ?? 0),
  }));
  const topItems = (data?.top_items ?? []).slice(0, 4);

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-border pb-4">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
            Store overview
          </p>
          <h1 className="mt-1 wrap-break-word font-editorial text-[clamp(2.5rem,5vw,4rem)] leading-none text-foreground">
            {merchantProfile?.business_name || "Overview"}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading || !merchantId}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "motion-safe:animate-spin" : ""}`}
            aria-hidden="true"
          />
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      {merchantProfile && !merchantProfile.is_approved && (
        <aside className="flex items-start gap-3 rounded-xl border border-warning/35 bg-warning/10 p-4 text-sm text-foreground">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <h2 className="font-bold">Store under review</h2>
            <p className="mt-1 text-muted-foreground">
              Your storefront is private until approved. You can still set up your menu, tables, and
              POS.
            </p>
          </div>
        </aside>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-foreground"
        >
          {data
            ? "Could not refresh. Showing the last loaded results. "
            : "Could not load the overview. Use Refresh to try again. "}
          {error}
        </p>
      )}

      {!data && loading && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-[20px] border border-border bg-card px-5 py-8 text-sm text-muted-foreground"
        >
          <Loader2 className="h-5 w-5 motion-safe:animate-spin" aria-hidden="true" /> Loading
          overview…
        </p>
      )}

      {data && (
        <>
          <MerchantSalesSnapshot
            revenue={revenue}
            symbol={symbol}
            revenueChange={revenueChange}
            stats={stats}
          />

          <MerchantOverviewNotices trend={trend} symbol={symbol} topItems={topItems} />
        </>
      )}
    </div>
  );
}
