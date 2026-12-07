import type { MenuItem, TodaySpecial } from "@/shared/types/api.types";
import { ArrowRight, Plus } from "lucide-react";
import { useState } from "react";
import { formatCurrency } from "@/shared/lib/currency";
import { fromPrice, baseDiscount } from "@/shared/lib/menu-utils";

function menuPrice(amount: number, symbol: string) {
  return formatCurrency(amount, symbol, Number.isInteger(amount) ? 0 : 2);
}

export function MenuItemCard({
  item,
  currencySymbol,
  onTap,
}: {
  item: MenuItem;
  currencySymbol: string;
  onTap: () => void;
}) {
  const [failedImage, setFailedImage] = useState<string>();
  const soldOut = !item.is_available;
  const price = fromPrice(item);
  const discount = baseDiscount(item);

  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`View ${item.name}${soldOut ? " (sold out)" : ""}`}
      className="group relative block w-full cursor-pointer overflow-hidden rounded-[20px] bg-mist text-left motion-safe:transition-transform motion-safe:active:scale-[0.97]"
    >
      {item.image_url && failedImage !== item.image_url ? (
        <span className="relative block aspect-4/3 overflow-hidden">
          <img
            src={item.image_url}
            alt=""
            className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
            onError={() => setFailedImage(item.image_url)}
            loading="lazy"
          />
        </span>
      ) : (
        <span aria-hidden="true" className="relative grid aspect-4/3 place-items-center text-6xl">
          {item.emoji || "☕"}
        </span>
      )}
      <span className="flex flex-col p-3">
        <span className="line-clamp-1 text-[13px] font-semibold text-foreground">{item.name}</span>
        <span className="mt-0.5 flex items-center justify-between gap-1">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
            <span className="font-display text-[15px] text-foreground">
              {menuPrice(price, currencySymbol)}
            </span>
            {discount && (
              <span className="text-[11px] text-muted-foreground line-through">
                {menuPrice(discount.original, currencySymbol)}
              </span>
            )}
          </span>
          {soldOut ? (
            <span className="shrink-0 rounded-full bg-black/60 px-2 py-0.5 text-[9px] font-bold text-white">
              Sold out
            </span>
          ) : (
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-foreground text-background">
              <Plus className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
            </span>
          )}
        </span>
      </span>
      {discount?.percentLabel && (
        <span className="absolute top-2.5 right-2.5 rounded-full bg-emerald-500 px-2.5 py-0.5 text-[9px] font-bold tracking-wide text-white shadow-sm">
          {discount.percentLabel}
        </span>
      )}
      {(item.is_featured ||
        (item.status && item.status !== "active" && item.status !== "draft")) && (
        <span className="absolute top-2.5 left-2.5 rounded-full bg-[#E85D3A] px-2.5 py-0.5 text-[9px] font-bold tracking-wide text-white shadow-sm">
          {item.status === "archived" ? "Archived" : "Featured"}
        </span>
      )}
    </button>
  );
}

export function SpecialBanner({
  special,
  currencySymbol,
  onOrder,
}: {
  special: TodaySpecial;
  currencySymbol: string;
  onOrder?: () => void;
}) {
  const [failedImage, setFailedImage] = useState<string>();
  const price = Number.parseFloat(special.linked_menu_item_price ?? "");
  const discounted =
    Number.isFinite(price) && special.discount_value && special.discount_type !== "none"
      ? Math.max(
          0,
          special.discount_type === "percentage"
            ? price * (1 - special.discount_value / 100)
            : price - special.discount_value,
        )
      : null;

  return (
    <section
      aria-label="Today's special"
      className="relative overflow-hidden rounded-[24px] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-foreground"
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      {special.image_url && failedImage !== special.image_url ? (
        <img
          src={special.image_url}
          alt=""
          className="h-40 w-full object-cover"
          onError={() => setFailedImage(special.image_url)}
        />
      ) : (
        <div
          aria-hidden="true"
          className="grid h-40 w-full place-items-center bg-linear-to-br from-ember to-[#E85D3A] text-6xl"
        >
          {special.linked_menu_item_name ? "⭐" : "✨"}
        </div>
      )}
      <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/30 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
          Today&apos;s special
        </p>
        <h2 className="font-display mt-1 line-clamp-2 text-2xl leading-tight text-white">
          {special.title}
        </h2>
        {special.description && (
          <p className="mt-1 line-clamp-1 text-xs text-white/70">{special.description}</p>
        )}
        <div className="mt-2 flex items-center justify-between gap-2">
          {Number.isFinite(price) && (
            <div className="flex flex-wrap items-baseline gap-x-2">
              {discounted != null && (
                <span className="text-lg font-bold text-emerald-300">
                  {menuPrice(discounted, currencySymbol)}
                </span>
              )}
              <span
                className={
                  discounted != null ? "text-xs text-white/60 line-through" : "text-sm text-white"
                }
              >
                {menuPrice(price, currencySymbol)}
              </span>
            </div>
          )}
          {onOrder && (
            <button
              type="button"
              onClick={onOrder}
              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-black outline-none after:absolute after:inset-0 after:cursor-pointer"
            >
              {special.cta_label || "Order now"}{" "}
              <ArrowRight className="size-3 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
