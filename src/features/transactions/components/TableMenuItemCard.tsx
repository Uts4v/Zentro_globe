import { useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import { formatCurrency } from "@/shared/lib/currency";
import { fromPrice, baseDiscount } from "@/shared/lib/menu-utils";
import type { MenuItem } from "@/shared/types/api.types";

export function MenuItemCard({
  item,
  currencySymbol,
  inCart,
  onTap,
}: {
  item: MenuItem;
  currencySymbol: string;
  inCart: number;
  onTap: () => void;
}) {
  const [imgError, setImgError] = useState(false);
  const hasImage = !!item.image_url && !imgError;
  const price = fromPrice(item);
  const discount = baseDiscount(item);
  // A priced variant group means the card can only show a "from" price; the
  // real price depends on the tap, so the card must open the detail sheet.
  const hasOptions = (item.groups ?? []).some((g) => g.is_active !== false);
  const soldOut = !item.is_available || item.status === "archived";

  return (
    <article
      onClick={soldOut ? undefined : onTap}
      className={`glass group relative flex flex-col overflow-hidden rounded-3xl ${
        soldOut ? "opacity-50" : "cursor-pointer active:scale-[0.98]"
      }`}
    >
      {hasImage ? (
        <img
          src={item.image_url ?? undefined}
          alt={item.name}
          className="h-32 w-full object-cover"
          onError={() => setImgError(true)}
          loading="lazy"
        />
      ) : (
        <div className="mb-0 grid h-24 place-items-center rounded-t-3xl bg-mist text-5xl">
          {item.emoji || "☕"}
        </div>
      )}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-sm font-semibold text-foreground">{item.name}</h3>
        <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{item.description}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="flex min-w-0 flex-col">
            <span className="font-display text-xl text-foreground">
              {hasOptions && (
                <span className="mr-1 text-[10px] font-sans text-muted-foreground">from</span>
              )}
              {formatCurrency(price, currencySymbol, 0)}
            </span>
            {discount && (
              <span className="text-[11px] text-muted-foreground line-through">
                {formatCurrency(discount.original, currencySymbol, 0)}
              </span>
            )}
          </span>
          {soldOut ? (
            <span className="shrink-0 rounded-full bg-black/60 px-2 py-0.5 text-[9px] font-bold text-white">
              Sold out
            </span>
          ) : (
            <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink-contrast text-primary-foreground">
              {hasOptions ? (
                <Sparkles className="h-4 w-4" strokeWidth={2.2} />
              ) : (
                <Plus className="h-4 w-4" strokeWidth={2.4} />
              )}
              {inCart > 0 && (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-ember px-1 text-[10px] font-bold text-white">
                  {inCart}
                </span>
              )}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
