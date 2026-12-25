import type { Notification } from "@/shared/types/api.types";
import { Bell, Building2, ShoppingBag, Target, Gift, Stamp, Sparkles } from "lucide-react";
import type { ComponentType } from "react";

const TYPE_ICON: Record<string, ComponentType<{ className?: string; strokeWidth?: number }>> = {
  new_order: ShoppingBag,
  order_update: ShoppingBag,
  order_status: ShoppingBag,
  mission_completed: Target,
  reward_redeemed: Gift,
  redemption_confirmed: Gift,
  punch_card_completed: Stamp,
  punch_card: Stamp,
  special_offer: Sparkles,
  brand_invite: Building2,
  generic: Bell,
};
function formatWhen(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

type NotificationListProps = {
  data: Notification[];
  onMarkRead: (id: string) => void;
  markingRead: boolean;
};

export function NotificationList({ data, onMarkRead, markingRead }: NotificationListProps) {
  return (
    <div className="space-y-2">
      {data.map((n) => {
        const Icon = TYPE_ICON[n.notification_type] ?? Bell;
        return (
          <div
            key={n.id}
            className={`rounded-3xl border px-4 py-4 transition-all ${
              n.is_read ? "border-border bg-background" : "border-ember/20 bg-ember/5"
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${
                  n.is_read ? "bg-mist text-muted-foreground" : "gradient-ember text-white"
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={2} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-1">
                  <p className="text-sm font-semibold text-foreground">{n.title}</p>
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    {formatWhen(n.created_at)}
                  </span>
                </div>
                <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{n.message}</p>

                <div className="mt-2 flex flex-wrap items-center gap-3">
                  {n.merchant_name && (
                    <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                      {n.merchant_name}
                    </span>
                  )}
                  {n.context_url && (
                    <a
                      href={n.context_url}
                      className="text-xs font-medium text-ember underline-offset-2 hover:underline"
                    >
                      View →
                    </a>
                  )}
                  {!n.is_read && (
                    <button
                      onClick={() => onMarkRead(n.id)}
                      disabled={markingRead}
                      className="ml-auto rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground hover:bg-mist disabled:opacity-50"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
