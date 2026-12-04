import { createFileRoute } from "@tanstack/react-router";
import { Clock, Loader2, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { analyticsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { DashboardOrderChart } from "@/components/charts";

export const Route = createFileRoute("/merchant/")({
  head: () => ({ meta: [{ title: "Overview · Merchant · Zentro" }] }),
  component: Overview,
});

interface AnalyticsResponse {
  daily_revenue?: { date: string; revenue: number; orders: number }[];
  today?: { orders: number; revenue: number };
  yesterday?: { orders: number; revenue: number };
  loyalty?: { active_members?: number };
  top_customers?: { name: string; order_count: number; total_spent: number }[];
  top_items?: { name: string; total_qty: number; total_revenue: number }[];
}

const formatMoney = (value: number, symbol: string) => `${symbol} ${value.toLocaleString()}`;

function Overview() {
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
          <h1 className="mt-1 break-words font-editorial text-[clamp(2.5rem,5vw,4rem)] leading-none text-foreground">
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
          <section
            aria-label="Sales snapshot"
            className="grid overflow-hidden rounded-[22px] border border-border bg-card lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
          >
            <div className="flex min-w-0 flex-col justify-center bg-[#123b37] px-5 py-5 text-[#fff9f0] sm:px-6">
              <p className="text-sm font-semibold text-[#f3d98b]">Today’s revenue</p>
              <p className="mt-1 [overflow-wrap:anywhere] text-[clamp(1.9rem,4vw,3rem)] font-semibold leading-tight tracking-tight tabular-nums">
                {formatMoney(revenue, symbol)}
              </p>
              {revenueChange !== null && (
                <p className="mt-1 text-xs text-white/80">
                  {revenueChange > 0 ? "+" : ""}
                  {revenueChange}% vs. yesterday
                </p>
              )}
            </div>
            <dl className="grid grid-cols-3 items-stretch divide-x divide-border">
              {stats.map(({ label, value }) => (
                <div
                  key={label}
                  className="flex min-w-0 flex-col justify-center gap-2 px-2.5 py-4 sm:px-4 lg:px-5"
                >
                  <dt className="text-[12px] font-medium leading-snug text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="[overflow-wrap:anywhere] text-[clamp(1.05rem,2.3vw,1.75rem)] font-bold leading-tight tracking-tight tabular-nums text-foreground">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <section className="min-w-0 space-y-4 rounded-[20px] border border-border bg-card p-4 sm:p-5">
              <h2 className="font-editorial text-[30px] leading-none text-foreground">
                Sales activity
              </h2>
              <DashboardOrderChart data={trend} currencySymbol={symbol} />
            </section>
            <section className="min-w-0 rounded-[20px] border border-border bg-card p-4 sm:p-5">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <h2 className="font-editorial text-[30px] leading-none text-foreground">
                  Top sellers
                </h2>
                {topItems.length > 0 && (
                  <span className="text-xs text-muted-foreground">Qty sold</span>
                )}
              </div>
              {topItems.length ? (
                <ol className="divide-y divide-border">
                  {topItems.map((item, index) => (
                    <li
                      key={`${item.name}-${index}`}
                      className="flex items-baseline gap-3 py-3.5 text-sm"
                    >
                      <span
                        aria-hidden="true"
                        className="w-5 shrink-0 text-xs font-semibold text-primary tabular-nums"
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1 break-words font-semibold text-foreground">
                        {item.name}
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-foreground">
                        {Number(item.total_qty ?? 0).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="border-t border-border pt-4 text-sm text-muted-foreground">
                  No top sellers yet.
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
