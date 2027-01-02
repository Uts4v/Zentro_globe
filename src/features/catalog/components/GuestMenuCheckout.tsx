import type { TableOrderContext, CartItem } from "@/shared/lib/store";
import { Loader2, Utensils, SendHorizontal } from "lucide-react";
import { type MenuItem } from "@/shared/lib/store";
import type { Dispatch, SetStateAction } from "react";

type GuestMenuCheckoutProps = {
  setShowCheckout: Dispatch<SetStateAction<boolean>>;
  activeTable: TableOrderContext | null;
  guestName: string;
  setLocalGuestName: Dispatch<SetStateAction<string>>;
  notes: string;
  setNotes: Dispatch<SetStateAction<string>>;
  cart: CartItem[];
  menuItems: MenuItem[];
  total: number;
  handlePlaceOrder: () => Promise<void>;
  placing: boolean;
};

export function GuestMenuCheckout({
  setShowCheckout,
  activeTable,
  guestName,
  setLocalGuestName,
  notes,
  setNotes,
  cart,
  menuItems,
  total,
  handlePlaceOrder,
  placing,
}: GuestMenuCheckoutProps) {
  return (
    <div className="mx-auto min-h-dvh max-w-lg bg-background px-5 pb-10 pt-5">
      <button
        onClick={() => setShowCheckout(false)}
        className="mb-4 text-sm text-muted-foreground hover:text-foreground"
      >
        ← Back to menu
      </button>

      <h1 className="font-display text-2xl text-foreground">Checkout</h1>

      {/* Table info */}
      {activeTable && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-muted/50 px-4 py-3">
          <Utensils className="h-4 w-4 text-ember" />
          <span className="text-sm font-medium text-foreground">Table {activeTable.tableName}</span>
        </div>
      )}

      {/* Name field */}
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

      {/* Notes */}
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

      {/* Order summary */}
      <div className="mt-5 space-y-2 rounded-2xl bg-muted/30 p-4">
        {cart.map((c) => {
          const item = menuItems.find((m) => m.id === c.itemId);
          if (!item) return null;
          return (
            <div key={c.itemId} className="flex justify-between text-sm">
              <span className="text-foreground">
                {c.qty}× {item.name}
              </span>
              <span className="font-medium text-foreground">
                NPR {(item.price * c.qty).toFixed(2)}
              </span>
            </div>
          );
        })}
        <div className="border-t border-border pt-2 mt-2">
          <div className="flex justify-between text-base font-bold">
            <span className="text-foreground">Total</span>
            <span className="text-foreground">NPR {total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <button
        onClick={handlePlaceOrder}
        disabled={placing || cart.length === 0}
        className="mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-foreground text-base font-medium text-background transition-all active:scale-[0.98] disabled:opacity-40"
      >
        {placing ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <>
            <SendHorizontal className="h-5 w-5" />
            Place Order — NPR {total.toFixed(2)}
          </>
        )}
      </button>
    </div>
  );
}
