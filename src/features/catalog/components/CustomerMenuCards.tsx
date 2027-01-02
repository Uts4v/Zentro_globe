import type { MenuItem, TodaySpecial } from "@/shared/types/api.types";
import { ArrowRight, Plus, ShoppingBag, Star } from "lucide-react";
import { memo, useState } from "react";
import { formatCurrency } from "@/shared/lib/currency";
import { baseDiscount } from "@/shared/lib/menu-utils";
import { catalogPrice } from "./MenuPresentation";
import { cn } from "@/shared/lib/utils";

function menuPrice(amount: number, symbol: string) {
  return formatCurrency(amount, symbol, Number.isInteger(amount) ? 0 : 2);
}

const tints = [
  "bg-[#fbebd5] dark:bg-[#413225]",
  "bg-[#deeee2] dark:bg-[#243b30]",
  "bg-[#fee6d8] dark:bg-[#412e28]",
  "bg-[#e4e9fa] dark:bg-[#2e3349]",
  "bg-[#f8f0ca] dark:bg-[#393923]",
];

export const MenuItemCard = memo(function MenuItemCard({
  item,
  currencySymbol,
  onTap,
  onAdd,
  quantity,
  compact,
}: {
  item: MenuItem;
  currencySymbol: string;
  onTap: (item: MenuItem) => void;
  onAdd: (item: MenuItem) => void;
  quantity: number;
  compact: boolean;
}) {
  const [failedImage, setFailedImage] = useState<string>();
  const soldOut = !item.is_available || item.status === "draft" || item.status === "archived";
  const options = item.groups?.some(
    (group) => group.is_active !== false && group.options.length > 0,
  );
  const variant = item.groups?.some(
    (group) => group.is_active !== false && group.kind === "variant" && group.options.length > 0,
  );
  const discount = baseDiscount(item);
  const tint = tints[(Number(item.id) || item.name.charCodeAt(0)) % tints.length];
  return (
    <article
      className={cn(
        "group relative flex h-full overflow-hidden rounded-[20px] border border-border bg-card card-shadow transition-shadow hover:card-shadow-hover focus-within:ring-2 focus-within:ring-primary",
        compact ? "items-center gap-3 p-2.5 pr-3" : "flex-col",
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "grid shrink-0 place-items-center overflow-hidden",
          compact ? "size-[76px] rounded-[14px] sm:size-[94px]" : "aspect-[1.6] w-full",
          tint,
        )}
      >
        {item.image_url && failedImage !== item.image_url ? (
          <img
            src={item.image_url}
            alt=""
            className="size-full min-h-0 object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
            onError={() => setFailedImage(item.image_url)}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <span
            className={cn(
              "grid aspect-square h-[78%] place-items-center rounded-full bg-white/35 ring-1 ring-white/45 ring-offset-4 ring-offset-transparent dark:bg-white/5 dark:ring-white/10",
              compact ? "text-[38px]" : "text-[clamp(42px,13vw,60px)]",
            )}
          >
            <span className="leading-none drop-shadow-[0_5px_3px_rgba(95,55,18,.12)] motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-110">
              {item.emoji || "🍽️"}
            </span>
          </span>
        )}
      </div>
      <div className={cn("flex min-w-0 flex-1 flex-col", !compact && "p-3 pb-2.5 md:p-4")}>
        <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-[.09em] text-[#9b5026] uppercase dark:text-orange-300">
          {item.is_featured && (
            <Star fill="currentColor" className="size-3 shrink-0" aria-label="Featured" />
          )}
          <span className="truncate">{item.category_name || item.category || "Menu"}</span>
        </div>
        <h3 className="mt-1 text-[14px] leading-snug font-bold tracking-tight wrap-anywhere md:text-[16px]">
          <button
            type="button"
            onClick={() => onTap(item)}
            aria-label={`View ${item.name}${soldOut ? " (sold out)" : ""}`}
            className="cursor-pointer text-left outline-none after:absolute after:inset-0 focus-visible:outline-none"
          >
            {item.name}
          </button>
        </h3>
        {compact && (item.short_description || item.description) && (
          <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
            {item.short_description || item.description}
          </p>
        )}
        <div
          className={cn(
            "mt-auto flex items-center justify-between gap-1",
            compact ? "pt-1" : "pt-2",
          )}
        >
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-[15px] font-bold tracking-tight wrap-anywhere tabular-nums md:text-[17px]">
            {variant && <span className="text-[11px] font-medium text-muted-foreground">From</span>}
            <span>{menuPrice(catalogPrice(item), currencySymbol)}</span>
            {discount && (
              <s className="text-[11px] font-medium text-muted-foreground">
                {menuPrice(discount.original, currencySymbol)}
              </s>
            )}
          </div>
          {!compact && !soldOut && addButton()}
        </div>
      </div>
      {compact && !soldOut && addButton()}
      {(soldOut || discount?.percentLabel || quantity > 0) && (
        <span className="pointer-events-none absolute top-2 left-2 flex items-center gap-1 rounded-full bg-[#153c2e] px-2 py-1 text-[10px] font-bold text-white">
          {soldOut ? (
            "Sold out"
          ) : quantity > 0 ? (
            <>
              <ShoppingBag className="size-3" aria-hidden="true" />
              {quantity}
              <span className="sr-only"> in bag</span>
            </>
          ) : (
            discount?.percentLabel
          )}
        </span>
      )}
    </article>
  );

  function addButton() {
    return (
      <button
        type="button"
        onClick={() => (options ? onTap(item) : onAdd(item))}
        aria-label={options ? `Customize ${item.name}` : `Add ${item.name} to bag`}
        className="relative grid size-[40px] shrink-0 cursor-pointer place-items-center rounded-full bg-[#165c39] text-white after:absolute after:-inset-0.5 after:rounded-full hover:bg-[#0f4128] motion-safe:transition-transform motion-safe:active:scale-90 md:size-[44px]"
      >
        <Plus className="size-5" strokeWidth={2.3} aria-hidden="true" />
      </button>
    );
  }
});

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
      className="relative mt-4 overflow-hidden rounded-[24px] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-foreground"
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      {special.image_url && failedImage !== special.image_url ? (
        <img
          src={special.image_url}
          alt=""
          className="h-48 w-full object-cover"
          onError={() => setFailedImage(special.image_url)}
        />
      ) : (
        <div
          aria-hidden="true"
          className="grid h-48 w-full place-items-center bg-linear-to-br from-ember to-[#E85D3A] text-6xl"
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
