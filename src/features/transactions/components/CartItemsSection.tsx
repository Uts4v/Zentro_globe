import { type CartItem } from "@/shared/lib/store";
import { Loader2 } from "lucide-react";
import type { MenuCatalog, MenuItem } from "@/shared/types/api.types";
import { CartLine } from "./CartLine";
import type { Dispatch, SetStateAction } from "react";

type CartItemsSectionProps = {
  loading: boolean;
  catalog: MenuCatalog | null;
  loadMenu: () => Promise<void>;
  cart: CartItem[];
  itemsById: Map<string, MenuItem>;
  money: (amount: number | string) => string;
  setQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  setEditing: Dispatch<SetStateAction<{ line: CartItem; item: MenuItem } | null>>;
};

export function CartItemsSection({
  loading,
  catalog,
  loadMenu,
  cart,
  itemsById,
  money,
  setQty,
  removeLine,
  setEditing,
}: CartItemsSectionProps) {
  return (
    <section
      aria-labelledby="bag-items"
      className="overflow-hidden rounded-2xl border border-border bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 px-4 py-3 sm:px-5">
        <h2 id="bag-items" className="font-editorial text-[27px] leading-none">
          Items in your bag
        </h2>
        {loading && (
          <span role="status" className="flex items-center gap-1 text-xs text-muted-foreground">
            <Loader2 className="size-3 motion-safe:animate-spin" /> Loading details…
          </span>
        )}
      </div>
      {!loading && !catalog && (
        <div className="flex flex-wrap items-center justify-between gap-1 border-t border-border bg-muted px-4 py-1 text-sm">
          <span>Item details couldn’t be loaded.</span>
          <button
            type="button"
            onClick={loadMenu}
            className="min-h-[44px] px-1 font-bold text-primary underline-offset-4 hover:underline"
          >
            Try again
          </button>
        </div>
      )}
      <ul className="divide-y divide-border border-t border-border">
        {cart.map((line) => {
          const item = itemsById.get(String(line.itemId));
          return (
            <CartLine
              key={line.key}
              line={line}
              item={item}
              total={line.unitPrice === 0 ? "Free" : money(line.unitPrice * line.qty)}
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
