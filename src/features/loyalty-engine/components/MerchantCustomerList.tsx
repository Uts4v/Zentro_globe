import { Phone, Mail, Star } from "lucide-react";
import { type MerchantCustomer } from "@/features/customer-management/api/merchant-customers";
import { formatCurrency } from "@/shared/lib/currency";

const TIER_STYLES: Record<string, string> = {
  bronze: "bg-warning/15 text-warning",
  silver: "bg-muted text-muted-foreground",
  gold: "bg-butter-soft text-ink",
  platinum: "bg-info/15 text-info",
};
function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

type MerchantCustomerListProps = {
  filtered: MerchantCustomer[];
  currencySymbol: string;
};

export function MerchantCustomerList({ filtered, currencySymbol }: MerchantCustomerListProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="hidden grid-cols-12 gap-2 border-b border-border bg-muted/40 px-5 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground md:grid">
        <span className="md:col-span-3">Customer</span>
        <span className="md:col-span-2">Membership</span>
        <span className="md:col-span-2">Points</span>
        <span className="md:col-span-1">Orders</span>
        <span className="md:col-span-2">Spent</span>
        <span className="md:col-span-1">Joined</span>
        <span className="md:col-span-1">Status</span>
      </div>
      <ul className="divide-y divide-border">
        {filtered.map((c) => (
          <li
            key={c.membership_id}
            className="grid grid-cols-1 gap-2 px-5 py-4 md:grid-cols-12 md:items-center md:gap-2"
          >
            <div className="md:col-span-3">
              <div className="flex items-center gap-2">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink/10 text-xs font-bold text-ink">
                  {(c.customer_name || "?").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {c.customer_name}
                  </p>
                  <div className="min-w-0 space-y-0.5 text-xs text-muted-foreground">
                    {c.customer_phone ? (
                      <span className="flex items-center gap-1">
                        <Phone className="h-3 w-3 shrink-0" /> {c.customer_phone}
                      </span>
                    ) : null}
                    {c.customer_email ? (
                      <span className="flex items-center gap-1">
                        <Mail className="h-3 w-3 shrink-0" />
                        <span className="truncate">{c.customer_email}</span>
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
            <div className="md:col-span-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-ink/10 px-2 py-0.5 font-mono text-xs font-bold text-ink">
                  {c.membership_number || "—"}
                </span>
                {c.tier && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold capitalize ${
                      TIER_STYLES[c.tier] || "bg-mist text-muted-foreground"
                    }`}
                  >
                    {c.tier}
                  </span>
                )}
              </div>
            </div>
            <div className="md:col-span-2">
              <span className="numeric flex items-center gap-1 text-sm font-bold text-foreground">
                <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                {c.points_balance.toLocaleString()}
              </span>
            </div>
            <div className="numeric md:col-span-1 text-sm font-medium text-foreground">
              {(c.order_count ?? 0).toLocaleString()}
            </div>
            <div className="numeric md:col-span-2 text-sm font-semibold text-foreground">
              {formatCurrency(c.total_spent ?? 0, currencySymbol, 0)}
            </div>
            <div className="md:col-span-1 text-xs text-muted-foreground">
              {formatDate(c.joined_at)}
            </div>
            <div className="md:col-span-1">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold capitalize ${
                  c.status === "active"
                    ? "bg-success/15 text-success"
                    : "bg-mist text-muted-foreground"
                }`}
              >
                {c.status}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
