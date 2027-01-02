import type { CartItem } from "@/shared/lib/store";
import { Plus, Star } from "lucide-react";
import { type MenuItem } from "@/shared/types/api.types";

type StoreMenuListProps = {
  items: MenuItem[];
  categories: Record<string, MenuItem[]>;
  cart: CartItem[];
  addedId: string | null;
  handleAdd: (item: MenuItem) => void;
};

export function StoreMenuList({ items, categories, cart, addedId, handleAdd }: StoreMenuListProps) {
  return (
    <div className="mt-6 px-5 pb-32">
      <h2 className="font-display text-xl text-foreground">Menu</h2>

      {items.length === 0 ? (
        <div className="glass mt-4 rounded-3xl py-16 text-center">
          <p className="text-4xl">📋</p>
          <p className="mt-3 text-sm text-muted-foreground">No items on the menu yet</p>
        </div>
      ) : (
        Object.entries(categories).map(([cat, catItems]) => (
          <div key={cat} className="mt-5">
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{cat}</p>
            <div className="mt-2 space-y-2">
              {catItems.map((item) => {
                const inCart = cart.find((c) => c.itemId === item.id);
                const justAdded = addedId === item.id;
                return (
                  <div
                    key={item.id}
                    id={`menu-item-${item.id}`}
                    className="glass flex items-center gap-3 rounded-2xl p-3"
                  >
                    <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-mist text-2xl">
                      {item.emoji || "🍽️"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{item.name}</p>
                      {item.description && (
                        <p className="line-clamp-1 text-xs text-muted-foreground">
                          {item.description}
                        </p>
                      )}
                      <div className="mt-1 flex items-center gap-2">
                        <span className="font-display text-base text-foreground">
                          NPR {Number(item.price).toLocaleString()}
                        </span>
                        {item.points_per_item > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-ember-soft px-2 py-0.5 text-[10px] font-medium text-ember">
                            <Star className="h-2.5 w-2.5 fill-ember" /> {item.points_per_item} pts
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleAdd(item)}
                      className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-full transition-all ${
                        justAdded
                          ? "bg-emerald-500 text-white scale-110"
                          : inCart
                            ? "bg-ink-contrast text-primary-foreground"
                            : "glass hover:bg-ink-contrast hover:text-primary-foreground"
                      }`}
                    >
                      {justAdded ? (
                        <span className="text-sm">✓</span>
                      ) : inCart ? (
                        <span className="text-xs font-bold">{inCart.qty}</span>
                      ) : (
                        <Plus className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
