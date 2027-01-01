import type { TableOrderContext } from "@/shared/lib/store";
import { Link } from "@tanstack/react-router";
import { Loader2, Utensils, ArrowRight, Gift, ConciergeBell, Check } from "lucide-react";
import { tableApi } from "@/features/tables/api/tables";
import { type TableResolution } from "@/shared/types/api.types";
import { type PublicOffer } from "@/features/offers/api/offers";
import type { Dispatch, SetStateAction } from "react";

type TableOrderConfirmationProps = {
  activeTable: TableOrderContext | null;
  merchant: {
    id: number;
    name: string;
    slug: string;
    logo: string | null;
    table_ordering_enabled?: boolean;
  };
  trackingLoading: boolean;
  orderSuccess: { orderId: string };
  currentStatus: { label: string; bg: string; text: string; icon: any };
  StatusIcon: any;
  trackedOrder: any;
  currencySymbol: string;
  offers: PublicOffer[];
  setOrderSuccess: Dispatch<SetStateAction<{ orderId: string } | null>>;
  slug: string;
  token: string;
  setResolution: Dispatch<SetStateAction<TableResolution | null>>;
  handleCallWaiter: () => Promise<void>;
  waiterStatus: "idle" | "sending" | "sent";
  waiterCooldown: number;
};

export function TableOrderConfirmation({
  activeTable,
  merchant,
  trackingLoading,
  orderSuccess,
  currentStatus,
  StatusIcon,
  trackedOrder,
  currencySymbol,
  offers,
  setOrderSuccess,
  slug,
  token,
  setResolution,
  handleCallWaiter,
  waiterStatus,
  waiterCooldown,
}: TableOrderConfirmationProps) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col items-center bg-background px-5 py-10 text-center">
      <div className="text-5xl mb-3">🎉</div>
      <h1 className="font-display text-3xl text-foreground">Order Placed!</h1>
      <p className="mt-1 text-sm text-muted-foreground">Your order has been sent to the kitchen.</p>

      {activeTable && (
        <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-muted/60 px-4 py-1.5">
          <Utensils className="h-4 w-4 text-ember" />
          <span className="text-sm font-medium">
            {merchant.name} · Table {activeTable.tableName}
          </span>
        </div>
      )}

      {/* Live Guest Order Tracking Card */}
      <div className="mt-5 w-full rounded-3xl border border-border bg-card p-5 text-left shadow-soft">
        <div className="flex items-center justify-between border-b border-border/50 pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Live Order Status
            </span>
            {trackingLoading && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
          </div>
          <span className="text-xs font-mono text-muted-foreground">
            Bill #{orderSuccess.orderId}
          </span>
        </div>

        <div
          className={`mt-3.5 flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 ${currentStatus.bg}`}
        >
          <StatusIcon className={`h-4 w-4 shrink-0 ${currentStatus.text}`} />
          <span className={`text-xs font-bold ${currentStatus.text}`}>{currentStatus.label}</span>
        </div>

        {trackedOrder?.items && trackedOrder.items.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-border/40 pt-3">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase">
              Items in this order
            </p>
            {trackedOrder.items.map((item: any, idx: number) => (
              <div key={idx} className="flex justify-between text-xs text-foreground">
                <span>
                  {item.quantity}× {item.name || item.menu_item?.name}
                </span>
                <span className="font-medium">
                  {currencySymbol} {Number(item.subtotal || item.price * item.quantity).toFixed(2)}
                </span>
              </div>
            ))}
            <div className="mt-2 flex justify-between border-t border-border/40 pt-2 text-sm font-bold text-foreground">
              <span>Total</span>
              <span>
                {currencySymbol} {Number(trackedOrder.total_amount).toFixed(2)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Exclusive Offers Section for Guests */}
      {offers.length > 0 && (
        <div className="mt-6 w-full rounded-3xl border border-ember/20 bg-linear-to-b from-ember/5 to-transparent p-5 text-left">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Gift className="h-4 w-4 text-ember" />
              <h3 className="font-semibold text-sm text-foreground">Member Deals & Offers</h3>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-ember">
              Sign up to claim
            </span>
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            Unlock exclusive discounts, free items, and reward stamps on future visits.
          </p>
          <div className="space-y-2.5">
            {offers.slice(0, 2).map((offer) => (
              <div
                key={offer.id}
                className="glass rounded-2xl p-3 border border-border/40 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-xs text-foreground truncate">{offer.title}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{offer.description}</p>
                </div>
                <Link
                  to="/auth/signup"
                  search={{ redirect: "/offers" }}
                  className="shrink-0 rounded-xl bg-ink-contrast px-3 py-1.5 text-xs font-semibold text-primary-foreground active:scale-95 transition-transform"
                >
                  Claim Offer
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 flex w-full flex-col gap-2.5">
        <button
          onClick={() => {
            setOrderSuccess(null);
            tableApi
              .resolve(slug, token)
              .then((r) => setResolution(r))
              .catch(() => {});
          }}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-foreground text-sm font-medium text-background active:scale-[0.98]"
        >
          Order More Items <ArrowRight className="h-4 w-4" />
        </button>
        <button
          onClick={handleCallWaiter}
          disabled={waiterStatus === "sending" || waiterCooldown > 0}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-ember/40 bg-ember/10 text-sm font-semibold text-ember active:scale-[0.98] disabled:opacity-60"
        >
          {waiterStatus === "sending" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : waiterStatus === "sent" && waiterCooldown > 0 ? (
            <Check className="h-4 w-4 text-green-600" />
          ) : (
            <ConciergeBell className="h-4 w-4" />
          )}
          {waiterStatus === "sent" && waiterCooldown > 0
            ? `Waiter on the way (${waiterCooldown}s)`
            : waiterStatus === "sending"
              ? "Calling waiter..."
              : "Call Waiter"}
        </button>
      </div>
    </div>
  );
}
