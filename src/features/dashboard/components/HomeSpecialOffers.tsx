import { type TodaySpecial } from "@/shared/types/api.types";
import { Flame, Tag, ArrowRight } from "lucide-react";
import { formatCurrency } from "@/shared/lib/currency";

type HomeSpecialOffersProps = {
  todaySpecials: TodaySpecial[];
  currencySymbol: string;
  handleSpecialClick: (s: TodaySpecial) => void;
};

export function HomeSpecialOffers({
  todaySpecials,
  currencySymbol,
  handleSpecialClick,
}: HomeSpecialOffersProps) {
  return (
    <section className="px-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-muted-foreground">
          Today's Special{todaySpecials.length > 1 ? "s" : ""}
        </h2>
        {todaySpecials.length > 1 && (
          <span className="text-[11px] text-muted-foreground">Swipe to see more</span>
        )}
      </div>
      <style>{`.today-specials-scroll::-webkit-scrollbar { display: none; }`}</style>
      <div className="today-specials-scroll flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-2">
        {todaySpecials.map((s) => {
          const hasDiscount = s.discount_type !== "none" && s.discount_value != null;
          const discountLabel = hasDiscount
            ? s.discount_type === "percentage"
              ? `${s.discount_value}% OFF`
              : `${formatCurrency(s.discount_value ?? 0, currencySymbol, 0)} OFF`
            : null;
          const discountedPrice = (() => {
            if (!hasDiscount || !s.linked_menu_item_price) return null;
            const price = parseFloat(s.linked_menu_item_price);
            if (Number.isNaN(price)) return null;
            return s.discount_type === "percentage"
              ? (price * (1 - (s.discount_value ?? 0) / 100)).toFixed(0)
              : Math.max(0, price - (s.discount_value ?? 0)).toFixed(0);
          })();
          const ctaLabel = s.linked_menu_item
            ? "Order now"
            : s.linked_reward
              ? "View reward"
              : "Browse menu";
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => handleSpecialClick(s)}
              aria-label={`${ctaLabel}: ${s.title}`}
              className={`group relative shrink-0 snap-start overflow-hidden rounded-[26px] bg-card text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] ${
                todaySpecials.length > 1 ? "w-[85%]" : "w-full"
              }`}
              style={{
                boxShadow: "var(--shadow-card)",
                border: "1px solid var(--border)",
              }}
            >
              {/* Banner */}
              <div className="relative h-32 w-full overflow-hidden">
                {s.image_url ? (
                  <img
                    src={s.image_url}
                    alt={s.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-ember-soft via-card to-primary/10">
                    <Flame className="h-10 w-10 text-ember" />
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/45 via-black/5 to-transparent" />
                {discountLabel && (
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-bordeaux px-2.5 py-1 text-[10px] font-extrabold text-[#fff8ee] shadow-md">
                    <Tag className="h-3 w-3" />
                    {discountLabel}
                  </span>
                )}
                <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider text-ink shadow-sm backdrop-blur-sm">
                  Today only
                </span>
              </div>

              {/* Body */}
              <div className="p-4">
                <h3 className="truncate text-[15px] font-black leading-snug text-foreground">
                  {s.title}
                </h3>
                {s.description && (
                  <p className="mt-1 line-clamp-2 text-[11.5px] font-medium leading-relaxed text-muted-foreground">
                    {s.description}
                  </p>
                )}
                {(s.linked_menu_item_name || s.linked_reward_name) && (
                  <div className="mt-2.5 inline-flex max-w-full items-center gap-1.5 rounded-full bg-ember-soft px-2.5 py-1 text-[10px] font-bold text-ember">
                    <span className="truncate">
                      {s.linked_menu_item_name ?? s.linked_reward_name}
                    </span>
                    {discountedPrice && s.linked_menu_item_price && (
                      <span className="shrink-0 whitespace-nowrap">
                        <span className="line-through opacity-50">
                          {formatCurrency(parseFloat(s.linked_menu_item_price), currencySymbol)}
                        </span>{" "}
                        <span className="font-extrabold text-bordeaux">
                          {formatCurrency(parseFloat(discountedPrice), currencySymbol)}
                        </span>
                      </span>
                    )}
                  </div>
                )}
                <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
                  <span className="text-[12px] font-extrabold text-primary">{ctaLabel}</span>
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-primary/10 text-primary transition-transform duration-200 group-hover:translate-x-0.5">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
