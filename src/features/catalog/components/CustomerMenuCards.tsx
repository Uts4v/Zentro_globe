import { type MenuItem, type TodaySpecial } from "@/shared/types/api.types";
import { ArrowRight, Coffee, Plus, Sparkles } from "lucide-react";
import { useState, type ReactNode } from "react";
import { formatCurrency } from "@/shared/lib/currency";
import { fromPrice, baseDiscount } from "@/shared/lib/menu-utils";

export function menuPrice(amount: number, symbol: string) {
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
  const hasImage = item.image_url && failedImage !== item.image_url;
  const soldOut = !item.is_available;
  const price = fromPrice(item);
  const discount = baseDiscount(item);
  const hasPricedVariant = item.groups
    ?.find((g) => g.kind === "variant")
    ?.options.some((o) => Number.isFinite(parseFloat(o.price ?? "")));
  const description = item.short_description || item.description;

  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`View ${item.name}${soldOut ? " (sold out)" : ""}`}
      className="group flex h-full w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card text-left transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="relative block aspect-16/10 w-full overflow-hidden bg-muted">
        {hasImage ? (
          <img
            src={item.image_url}
            alt=""
            className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
            onError={() => setFailedImage(item.image_url)}
            loading="lazy"
          />
        ) : (
          <span
            aria-hidden="true"
            className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_center,var(--card),transparent_75%)] text-4xl sm:text-5xl"
          >
            <span className="absolute size-20 rounded-full border border-primary/10 ring-8 ring-primary/5 sm:size-24" />
            <span className="relative">
              {item.emoji || <Coffee className="size-9 text-primary/70" strokeWidth={1.2} />}
            </span>
          </span>
        )}
        <span className="absolute inset-x-2 top-2 flex flex-wrap gap-1 sm:inset-x-3 sm:top-3">
          {soldOut || item.status === "archived" ? (
            <span className="rounded-full bg-card px-2 py-1 text-[11px] font-bold text-foreground">
              {item.status === "archived" ? "Archived" : "Sold out"}
            </span>
          ) : item.is_featured ? (
            <span className="rounded-full border border-gold/30 bg-card px-2 py-1 text-[11px] font-bold text-foreground">
              Featured
            </span>
          ) : null}
          {discount?.percentLabel && (
            <span className="rounded-full bg-primary px-2 py-1 text-[11px] font-bold text-primary-foreground">
              {discount.percentLabel}
            </span>
          )}
        </span>
      </span>
      <span className="flex w-full flex-1 flex-col px-3 pb-3 pt-2.5 sm:p-4">
        {item.category && (
          <span className="mb-1 line-clamp-1 text-[10px] font-bold uppercase tracking-[0.13em] text-muted-foreground">
            {item.category}
          </span>
        )}
        <span className="wrap-break-word font-editorial text-[23px] leading-none text-card-foreground sm:text-[27px]">
          {item.name}
        </span>
        {description && (
          <span className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">
            {description}
          </span>
        )}
        <span className="mt-auto flex flex-wrap items-end justify-between gap-x-1 gap-y-1 pt-3">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 self-center">
            {hasPricedVariant && <span className="text-[11px] text-muted-foreground">From</span>}
            <span className="text-[15px] font-extrabold tabular-nums text-card-foreground">
              {menuPrice(price, currencySymbol)}
            </span>
            {discount && (
              <span className="text-[11px] tabular-nums text-muted-foreground line-through">
                {menuPrice(discount.original, currencySymbol)}
              </span>
            )}
          </span>
          {!soldOut && (
            <span
              aria-hidden="true"
              className="ml-auto grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"
            >
              <Plus className="size-4" />
            </span>
          )}
        </span>
      </span>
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
      className="grid min-w-0 grid-cols-[1fr_auto] items-stretch overflow-hidden rounded-2xl border border-gold/30 bg-card"
    >
      <div className="min-w-0 self-center p-3.5 sm:p-5">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
          <Sparkles className="size-3.5" aria-hidden="true" /> Today&apos;s special
        </p>
        <h2 className="mt-1 wrap-break-word font-editorial text-[28px] leading-none sm:text-4xl">
          {special.title}
        </h2>
        {special.description && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-snug text-muted-foreground">
            {special.description}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          {Number.isFinite(price) && (
            <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-bold tabular-nums">
              {discounted != null && <span>{menuPrice(discounted, currencySymbol)}</span>}
              <span
                className={
                  discounted != null ? "text-xs text-muted-foreground line-through" : undefined
                }
              >
                {menuPrice(price, currencySymbol)}
              </span>
            </p>
          )}
          {onOrder && (
            <button
              type="button"
              onClick={onOrder}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-left text-sm font-bold text-primary underline-offset-4 hover:underline"
            >
              {special.cta_label || "Order special"}{" "}
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <div className="relative grid w-24 place-items-center overflow-hidden border-l border-gold/20 bg-muted sm:w-40 lg:w-52">
        {special.image_url && failedImage !== special.image_url ? (
          <img
            src={special.image_url}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            onError={() => setFailedImage(special.image_url)}
          />
        ) : (
          <Sparkles className="size-10 text-primary/60" strokeWidth={1.1} aria-hidden="true" />
        )}
      </div>
    </section>
  );
}

export function CatalogState({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center rounded-2xl border border-dashed border-border bg-card px-5 py-10 text-center sm:py-14">
      <span className="grid size-12 place-items-center rounded-full bg-muted text-primary">
        <Coffee className="size-5" aria-hidden="true" />
      </span>
      <h2 className="mt-3 font-editorial text-3xl leading-none">{title}</h2>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">{detail}</p>
      {children}
    </div>
  );
}
