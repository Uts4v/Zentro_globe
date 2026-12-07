import { Plus, Minus, X, Loader2 } from "lucide-react";
import { formatCurrency } from "@/shared/lib/currency";
import { lineSelectionsText } from "@/shared/lib/menu-utils";
import type { Dispatch, SetStateAction } from "react";
import { type CartLine } from "./AddToOrderPresentation";

type AddToOrderCheckoutPanelProps = {
  setCartOpen: Dispatch<SetStateAction<boolean>>;
  cart: CartLine[];
  currencySymbol: string;
  handleEditLine: (line: CartLine) => void;
  setQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  notes: string;
  setNotes: Dispatch<SetStateAction<string>>;
  existingTotal: number;
  totalAmount: number;
  totalPoints: number;
  grandTotal: number;
  submitAddItems: () => Promise<void>;
  submitting: boolean;
};

export function AddToOrderCheckoutPanel({
  setCartOpen,
  cart,
  currencySymbol,
  handleEditLine,
  setQty,
  removeLine,
  notes,
  setNotes,
  existingTotal,
  totalAmount,
  totalPoints,
  grandTotal,
  submitAddItems,
  submitting,
}: AddToOrderCheckoutPanelProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center"
      onClick={(e) => e.target === e.currentTarget && setCartOpen(false)}
    >
      <div className="glass-strong w-full max-w-lg rounded-t-3xl p-6 sm:rounded-3xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-2xl text-foreground">Add items</h2>
          <button
            onClick={() => setCartOpen(false)}
            className="grid h-8 w-8 place-items-center rounded-full bg-mist text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-60 space-y-3 overflow-y-auto pr-1">
          {cart.map((line) => {
            const opts = lineSelectionsText(line.item, line.selections);
            return (
              <div key={line.key} className="flex items-center gap-3">
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl">
                  {line.item.image_url ? (
                    <img
                      src={line.item.image_url}
                      alt={line.item.name}
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = "none";
                      }}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-mist text-xl">
                      {line.item.emoji}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{line.item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatCurrency(line.unitPrice, currencySymbol)} each
                  </p>
                  {opts && <p className="truncate text-[11px] text-muted-foreground">{opts}</p>}
                  {line.specialInstructions && (
                    <p className="truncate text-[11px] italic text-muted-foreground">
                      “{line.specialInstructions}”
                    </p>
                  )}
                  <button
                    onClick={() => handleEditLine(line)}
                    className="mt-0.5 text-[11px] font-medium text-ember underline underline-offset-2"
                  >
                    Edit
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setQty(line.key, line.qty - 1)}
                    className="grid h-7 w-7 place-items-center rounded-lg bg-mist text-foreground"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-4 text-center text-sm font-medium text-foreground">
                    {line.qty}
                  </span>
                  <button
                    onClick={() => setQty(line.key, line.qty + 1)}
                    className="grid h-7 w-7 place-items-center rounded-lg bg-mist text-foreground"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => removeLine(line.key)}
                    className="ml-1 grid h-7 w-7 place-items-center rounded-lg text-muted-foreground hover:text-rose-500"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <span className="w-20 text-right text-sm text-foreground">
                  {formatCurrency(line.unitPrice * line.qty, currencySymbol)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Notes */}
        <div className="mt-4">
          <label className="mb-1.5 block text-[11px] uppercase tracking-widest text-muted-foreground">
            Notes for new items (optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Extra hot, no sugar…"
            rows={2}
            className="w-full resize-none rounded-xl border border-border bg-white/50 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
          />
        </div>

        {/* Summary */}
        <div className="mt-4 space-y-1.5 rounded-2xl bg-mist p-4">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Current order</span>
            <span className="text-foreground">{formatCurrency(existingTotal, currencySymbol)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">New items</span>
            <span className="text-foreground">{formatCurrency(totalAmount, currencySymbol)}</span>
          </div>
          {totalPoints > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Additional points</span>
              <span className="font-medium text-emerald-600">+{totalPoints} pts</span>
            </div>
          )}
          <div className="flex justify-between border-t border-border pt-2 font-medium">
            <span className="text-foreground">New total</span>
            <span className="font-display text-lg text-foreground">
              {formatCurrency(grandTotal, currencySymbol)}
            </span>
          </div>
        </div>

        <button
          onClick={submitAddItems}
          disabled={submitting || cart.length === 0}
          className="gradient-ember mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-medium text-white disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Add to order · {formatCurrency(totalAmount, currencySymbol)}
        </button>
      </div>
    </div>
  );
}
