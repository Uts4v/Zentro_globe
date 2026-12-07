import { useState } from "react";
import { Plus, Zap, Sparkles } from "lucide-react";
import { type MenuItem } from "@/shared/types/api.types";
import { formatCurrency } from "@/shared/lib/currency";
import { fromPrice, baseDiscount } from "@/shared/lib/menu-utils";

export function MenuCard({
  item,
  currencySymbol,
  qty,
  onTap,
}: {
  item: MenuItem;
  currencySymbol: string;
  qty: number;
  onTap: () => void;
}) {
  const [imgError, setImgError] = useState(false);
  const hasImage = !!item.image_url && !imgError;
  const hasOptions = (item.groups ?? []).some((g) => g.is_active !== false);
  const discount = baseDiscount(item);

  return (
    <article
      onClick={onTap}
      className="glass-strong cursor-pointer overflow-hidden rounded-3xl transition-transform active:scale-[0.98]"
    >
      {hasImage ? (
        <img
          src={item.image_url}
          alt={item.name}
          className="h-40 w-full object-cover"
          onError={() => setImgError(true)}
          loading="lazy"
        />
      ) : (
        <div className="flex h-32 items-center justify-center bg-mist text-5xl">{item.emoji}</div>
      )}

      <div className="p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <div className="flex items-center gap-1.5">
              {hasImage && <span className="text-lg">{item.emoji}</span>}
              <h3 className="font-display text-lg leading-tight text-foreground">{item.name}</h3>
            </div>
            {item.description && (
              <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{item.description}</p>
            )}
          </div>
          <p className="font-display shrink-0 text-right text-lg text-foreground">
            {hasOptions && (
              <span className="mr-1 font-sans text-[10px] text-muted-foreground">from</span>
            )}
            {formatCurrency(fromPrice(item), currencySymbol, 0)}
            {discount && (
              <span className="ml-1 block font-sans text-[11px] text-muted-foreground line-through">
                {formatCurrency(discount.original, currencySymbol, 0)}
              </span>
            )}
          </p>
        </div>

        {item.loyalty_reward && (
          <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
            <Zap className="h-2.5 w-2.5" />+{item.points_per_item} pts per item
          </div>
        )}

        <button
          onClick={(e) => {
            e.stopPropagation();
            onTap();
          }}
          className="gradient-ember mt-4 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-white transition-transform active:scale-[0.98]"
        >
          {hasOptions ? <Sparkles className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {hasOptions ? "Customize" : "Add to cart"}
          {qty > 0 && (
            <span className="ml-1 rounded-full bg-white/25 px-1.5 text-xs font-bold">{qty}</span>
          )}
        </button>
      </div>
    </article>
  );
}
