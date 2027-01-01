import type { TableOrderContext } from "@/shared/lib/store";
import type { AuthUser } from "@/shared/lib/auth";
import { Link } from "@tanstack/react-router";
import { Loader2, Plus, Minus, Utensils, SendHorizontal, Sparkles, UserPlus } from "lucide-react";
import { type TableResolution } from "@/shared/types/api.types";
import { type CartItem } from "@/shared/lib/store";
import { formatCurrency } from "@/shared/lib/currency";
import { lineSelectionsText } from "@/shared/lib/menu-utils";
import type { MenuItem } from "@/shared/types/api.types";
import type { Dispatch, SetStateAction } from "react";

type TableOrderCheckoutProps = {
  setShowCheckout: Dispatch<SetStateAction<boolean>>;
  activeTable: TableOrderContext | null;
  merchant: {
    id: number;
    name: string;
    slug: string;
    logo: string | null;
    table_ordering_enabled?: boolean;
  };
  resolution: TableResolution;
  guestName: string;
  setLocalGuestName: Dispatch<SetStateAction<string>>;
  notes: string;
  setNotes: Dispatch<SetStateAction<string>>;
  cart: CartItem[];
  itemById: Map<string, MenuItem>;
  currencySymbol: string;
  setQty: (key: string, qty: number) => void;
  handleEditLine: (line: CartItem) => void;
  removeLine: (key: string) => void;
  total: number;
  handlePlaceOrder: () => Promise<void>;
  placing: boolean;
  user: AuthUser | null;
  slug: string;
};

export function TableOrderCheckout({
  setShowCheckout,
  activeTable,
  merchant,
  resolution,
  guestName,
  setLocalGuestName,
  notes,
  setNotes,
  cart,
  itemById,
  currencySymbol,
  setQty,
  handleEditLine,
  removeLine,
  total,
  handlePlaceOrder,
  placing,
  user,
  slug,
}: TableOrderCheckoutProps) {
  return (
    <div className="mx-auto min-h-dvh max-w-lg bg-background px-5 pb-10 pt-5">
      <button
        onClick={() => setShowCheckout(false)}
        className="mb-4 text-sm text-muted-foreground hover:text-foreground"
      >
        ← Back to menu
      </button>

      <h1 className="font-display text-2xl text-foreground">Checkout</h1>

      {activeTable && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-muted/50 px-4 py-3">
          <Utensils className="h-4 w-4 text-ember" />
          <span className="text-sm font-medium text-foreground">
            {merchant.name} · Table {activeTable.tableName}
          </span>
        </div>
      )}

      {resolution?.active_session && (
        <div className="mt-3 rounded-2xl border border-ember/20 bg-ember/5 p-3.5 text-xs text-foreground">
          <div className="flex items-center gap-2 font-semibold text-ember">
            <Sparkles className="h-4 w-4" />
            Adding to Active Dining Session
          </div>
          <p className="mt-1 text-muted-foreground leading-relaxed">
            These items will be added to{" "}
            <strong className="text-foreground">
              Open Bill #{resolution.active_session.bill_order_number}
            </strong>
            . A new KOT ticket will be generated and printed for the kitchen.
          </p>
        </div>
      )}

      <div className="mt-5">
        <label className="text-xs font-medium text-muted-foreground">Your Name (optional)</label>
        <input
          type="text"
          value={guestName}
          onChange={(e) => setLocalGuestName(e.target.value)}
          placeholder="e.g. Alex"
          className="mt-1.5 h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-foreground/20"
        />
      </div>

      <div className="mt-4">
        <label className="text-xs font-medium text-muted-foreground">Special Requests</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Any allergies or special requests..."
          rows={2}
          className="mt-1.5 w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-foreground/20 resize-none"
        />
      </div>

      <div className="mt-5 space-y-2 rounded-2xl bg-muted/30 p-4">
        {cart.map((c) => {
          const item = itemById.get(String(c.itemId));
          if (!item) return null;
          const opts = lineSelectionsText(item, c.selections);
          const lineTotal = ((c.unitPrice || 0) * c.qty).toFixed(2);
          return (
            <div key={c.key} className="rounded-xl bg-background/60 p-2.5">
              <div className="flex items-start justify-between gap-2 text-sm">
                <span className="min-w-0 text-foreground">
                  {c.qty}× {item.name}
                  {opts && (
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">{opts}</span>
                  )}
                  {c.specialInstructions && (
                    <span className="mt-0.5 block text-[11px] italic text-muted-foreground">
                      “{c.specialInstructions}”
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-medium text-foreground">
                  {currencySymbol} {lineTotal}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setQty(c.key, c.qty - 1)}
                    disabled={c.qty <= 1}
                    className="grid h-7 w-7 place-items-center rounded-full bg-muted text-foreground disabled:opacity-40"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[20px] text-center text-sm font-semibold text-foreground">
                    {c.qty}
                  </span>
                  <button
                    onClick={() => setQty(c.key, c.qty + 1)}
                    className="grid h-7 w-7 place-items-center rounded-full bg-ink-contrast text-primary-foreground"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleEditLine(c)}
                    className="ml-1 text-[11px] font-medium text-ember underline underline-offset-2"
                  >
                    Edit
                  </button>
                </div>
                <button
                  onClick={() => removeLine(c.key)}
                  className="text-[11px] font-medium text-muted-foreground underline underline-offset-2"
                >
                  Remove
                </button>
              </div>
            </div>
          );
        })}
        <div className="border-t border-border pt-2 mt-2">
          <div className="flex justify-between text-base font-bold">
            <span className="text-foreground">Total</span>
            <span className="text-foreground">
              {currencySymbol} {total.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {resolution?.merchant?.table_ordering_enabled === false ? (
        <div className="mt-6 rounded-2xl border border-border bg-muted/40 p-4 text-center">
          <p className="text-sm font-semibold text-foreground">Menu Browsing Only</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Direct table ordering is currently disabled for this café. Please place your order
            directly with your server.
          </p>
        </div>
      ) : (
        <button
          onClick={handlePlaceOrder}
          disabled={placing || cart.length === 0}
          className="mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-foreground text-base font-medium text-background transition-all active:scale-[0.98] disabled:opacity-40"
        >
          {placing ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : resolution?.active_session ? (
            <>
              <SendHorizontal className="h-5 w-5" />
              Add to Bill — {formatCurrency(total, currencySymbol)}
            </>
          ) : (
            <>
              <SendHorizontal className="h-5 w-5" />
              Place Order — {formatCurrency(total, currencySymbol)}
            </>
          )}
        </button>
      )}

      {/* Join membership CTA at bottom of checkout (only for guests) */}
      {!user && (
        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50/50 p-4 text-center">
          <p className="text-xs text-amber-700">
            <Sparkles className="inline h-3 w-3 mr-1" />
            <span className="font-semibold">Join Zentro</span> — earn points on every order, unlock
            rewards & member-only offers.
          </p>
          <Link
            to="/auth/signup"
            search={{ redirect: `/customer/merchant/${slug}` }}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 underline"
          >
            <UserPlus className="h-3 w-3" /> Join Free
          </Link>
        </div>
      )}
    </div>
  );
}
