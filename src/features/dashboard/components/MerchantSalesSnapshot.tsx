import { formatMoney } from "./MerchantOverviewPresentation";

type MerchantSalesSnapshotProps = {
  revenue: number;
  symbol: string;
  revenueChange: number | null;
  stats: { label: string; value: string }[];
};

export function MerchantSalesSnapshot({
  revenue,
  symbol,
  revenueChange,
  stats,
}: MerchantSalesSnapshotProps) {
  return (
    <section
      aria-label="Sales snapshot"
      className="grid overflow-hidden rounded-[22px] border border-border bg-card lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
    >
      <div className="flex min-w-0 flex-col justify-center bg-[#123b37] px-5 py-5 text-[#fff9f0] sm:px-6">
        <p className="text-sm font-semibold text-[#f3d98b]">Today’s revenue</p>
        <p className="mt-1 wrap-anywhere text-[clamp(1.9rem,4vw,3rem)] font-semibold leading-tight tracking-tight tabular-nums">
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
            <dt className="text-[12px] font-medium leading-snug text-muted-foreground">{label}</dt>
            <dd className="wrap-anywhere text-[clamp(1.05rem,2.3vw,1.75rem)] font-bold leading-tight tracking-tight tabular-nums text-foreground">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
