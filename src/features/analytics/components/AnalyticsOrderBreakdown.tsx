import { type OrderStatus } from "@/shared/types/api.types";
import { ProgressList } from "./AnalyticsCards";
import { STATUS_COLOR } from "./AnalyticsOrderHistoryCard";

const FULFILLMENT_LABEL: Record<string, string> = {
  dine_in: "Dine In",
  pickup: "Pickup",
  delivery: "Delivery",
};
const TYPE_LABEL: Record<string, string> = {
  regular: "Regular",
  punch_card_redemption: "Punch Redemption",
  reward_redemption: "Reward Redemption",
  staff_comp: "Staff Free",
};
const SOURCE_LABEL: Record<string, string> = {
  customer_app: "Customer App",
  table_qr: "Table QR",
  merchant_dashboard: "Dashboard",
  pos_online: "POS Online",
  pos_offline: "POS Offline",
};

type AnalyticsOrderBreakdownProps = {
  statusRows: [string, number][];
  fulfillmentRows: [string, number][];
  typeRows: [string, number][];
  sourceRows: [string, number][];
};

export function AnalyticsOrderBreakdown({
  statusRows,
  fulfillmentRows,
  typeRows,
  sourceRows,
}: AnalyticsOrderBreakdownProps) {
  return (
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Status</p>
        <h3 className="font-display mt-1 text-2xl text-foreground">Orders by status</h3>
        {statusRows.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">No orders yet.</p>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-2">
            {statusRows.map(([status, count]) => (
              <div key={status} className="rounded-2xl bg-mist p-3 text-center">
                <p className="numeric text-2xl font-semibold tracking-tight text-foreground">
                  {count}
                </p>
                <p
                  className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs capitalize ${STATUS_COLOR[status as OrderStatus]}`}
                >
                  {status}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Fulfillment</p>
        <h3 className="font-display mt-1 text-2xl text-foreground">How served</h3>
        {fulfillmentRows.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">No orders yet.</p>
        ) : (
          <ProgressList
            items={fulfillmentRows.map(([key, value]) => ({
              label: FULFILLMENT_LABEL[key] ?? key,
              value,
            }))}
          />
        )}
      </section>

      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Order type</p>
        <h3 className="font-display mt-1 text-2xl text-foreground">Type mix</h3>
        {typeRows.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">No orders yet.</p>
        ) : (
          <ProgressList
            items={typeRows.map(([key, value]) => ({
              label: TYPE_LABEL[key] ?? key,
              value,
            }))}
          />
        )}
      </section>

      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Source</p>
        <h3 className="font-display mt-1 text-2xl text-foreground">Order sources</h3>
        {sourceRows.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">No orders yet.</p>
        ) : (
          <ProgressList
            items={sourceRows.map(([key, value]) => ({
              label: SOURCE_LABEL[key] ?? key,
              value,
            }))}
          />
        )}
      </section>
    </section>
  );
}
