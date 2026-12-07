import type { CartItem } from "@/shared/lib/store";
import { Loader2 } from "lucide-react";
import type { MenuItem } from "@/shared/types/api.types";
import { CartLine } from "./CartLine";

type CartItemsSectionProps = {
  loading: boolean;
  hasCatalog: boolean;
  loadMenu: () => Promise<void>;
  cart: CartItem[];
  itemsById: Map<string, MenuItem>;
  money: (amount: number | string) => string;
  setQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  setEditing: (selection: { line: CartItem; item: MenuItem }) => void;
};

export function CartItemsSection({
  loading,
  hasCatalog,
  loadMenu,
  cart,
  itemsById,
  money,
  setQty,
  removeLine,
  setEditing,
}: CartItemsSectionProps) {
  return (
    <section aria-label="Items in your bag" className="mt-6 space-y-3 px-5">
      {loading ? (
        <span role="status" className="flex items-center gap-1 text-xs text-muted-foreground">
          <Loader2 className="size-3 motion-safe:animate-spin" aria-hidden="true" /> Loading
          details…
        </span>
      ) : !hasCatalog ? (
        <div className="glass flex flex-wrap items-center justify-between gap-1 rounded-xl px-3 py-2 text-xs text-muted-foreground">
          <span role="status">Item details couldn’t be loaded.</span>
          <button
            type="button"
            onClick={loadMenu}
            className="font-semibold text-foreground underline"
          >
            Try again
          </button>
        </div>
      ) : null}
      <ul className="space-y-3">
        {cart.map((line) => {
          const item = itemsById.get(String(line.itemId));
          return (
            <CartLine
              key={line.key}
              line={line}
              item={item}
              total={money(line.unitPrice * line.qty)}
              onQuantity={(qty) => setQty(line.key, qty)}
              onRemove={() => removeLine(line.key)}
              onEdit={item ? () => setEditing({ line, item }) : undefined}
            />
          );
        })}
      </ul>
    </section>
  );
}
