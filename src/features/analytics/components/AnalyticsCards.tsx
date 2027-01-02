import { TrendingUp, TrendingDown, type LucideIcon } from "lucide-react";
import { formatNPR } from "./AnalyticsOrderHistoryCard";

function Delta({ value, suffix = "%" }: { value: number; suffix?: string }) {
  const up = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
        up ? "bg-success/15 text-success" : "bg-danger/15 text-danger"
      }`}
    >
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {up ? "+" : ""}
      {value}
      {suffix}
    </span>
  );
}

export function Kpi({
  label,
  value,
  delta,
  sub,
  icon: Icon,
}: {
  label: string;
  value: string;
  delta?: number;
  sub?: string;
  icon: LucideIcon;
}) {
  return (
    <div className="glass-strong rounded-3xl p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <p className="numeric font-display mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        {value}
      </p>
      {delta !== undefined && (
        <div className="mt-2">
          <Delta value={delta} />
        </div>
      )}
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function StatRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-mist px-4 py-3">
      <div>
        <p className="text-xs text-foreground">{label}</p>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      <p className="numeric text-xl font-semibold tracking-tight text-foreground">{value}</p>
    </div>
  );
}

export function LoyaltyStat({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-mist p-4">
      <Icon className="h-4 w-4 text-ember" />
      <p className="numeric font-display mt-3 text-2xl text-foreground">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

export function PeriodCard({
  title,
  revenue,
  orders,
  deltaRev,
  deltaOrders,
  vsLabel,
  sym,
}: {
  title: string;
  revenue: number;
  orders: number;
  deltaRev?: number;
  deltaOrders?: number;
  vsLabel?: string;
  sym?: string;
}) {
  return (
    <div className="glass-strong rounded-3xl p-6">
      <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{title}</p>
      <div className="mt-3 flex items-end justify-between gap-4">
        <div>
          <p className="numeric font-display text-3xl text-foreground">{formatNPR(revenue, sym)}</p>
          <p className="mt-1 text-xs text-muted-foreground">{orders} orders</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          {deltaRev !== undefined && (
            <>
              <Delta value={deltaRev} />
              {deltaOrders !== undefined && <Delta value={deltaOrders} suffix=" orders" />}
              {vsLabel && <span className="text-xs text-muted-foreground">{vsLabel}</span>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProgressList({ items }: { items: { label: string; value: number }[] }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="mt-5 space-y-3">
      {items.map((item) => (
        <li key={item.label}>
          <div className="flex items-center justify-between text-sm">
            <span className="capitalize text-foreground">{item.label}</span>
            <span className="numeric text-xs text-muted-foreground">{item.value}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-mist">
            <div
              className="h-full rounded-full"
              style={{ width: `${(item.value / max) * 100}%`, backgroundColor: "var(--ember)" }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PaymentList({
  rows,
  sym = "Rs",
}: {
  rows: { method: string; count: number; revenue: number }[];
  sym?: string;
}) {
  const maxRev = Math.max(...rows.map((r) => r.revenue), 1);
  return (
    <ul className="mt-5 space-y-4">
      {rows.map((row) => (
        <li key={row.method}>
          <div className="flex items-center justify-between text-sm">
            <span className="capitalize text-foreground">{row.method.replace(/_/g, " ")}</span>
            <span className="numeric font-display text-sm text-foreground">
              {formatNPR(row.revenue, sym)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-mist">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${(row.revenue / maxRev) * 100}%`,
                  backgroundColor: "var(--ember)",
                }}
              />
            </div>
            <span className="numeric text-xs text-muted-foreground">{row.count} orders</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
