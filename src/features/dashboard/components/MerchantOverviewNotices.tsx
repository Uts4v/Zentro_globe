import { DashboardOrderChart } from "@/shared/components/charts/index";

type MerchantOverviewNoticesProps = {
  trend: { date: string; count: number; revenue: number }[];
  symbol: string;
  topItems: { name: string; total_qty: number; total_revenue: number }[];
};

export function MerchantOverviewNotices({ trend, symbol, topItems }: MerchantOverviewNoticesProps) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className="min-w-0 space-y-4 rounded-[20px] border border-border bg-card p-4 sm:p-5">
        <h2 className="font-editorial text-[30px] leading-none text-foreground">Sales activity</h2>
        <DashboardOrderChart data={trend} currencySymbol={symbol} />
      </section>
      <section className="min-w-0 rounded-[20px] border border-border bg-card p-4 sm:p-5">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <h2 className="font-editorial text-[30px] leading-none text-foreground">Top sellers</h2>
          {topItems.length > 0 && <span className="text-xs text-muted-foreground">Qty sold</span>}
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
                <span className="min-w-0 flex-1 wrap-break-word font-semibold text-foreground">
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
  );
}
