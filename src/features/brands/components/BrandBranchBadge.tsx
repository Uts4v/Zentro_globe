import type { BrandSummary } from "@/shared/types/api.types";
import { cn } from "@/shared/lib/utils";
import { BrandImageWithFallback } from "./BrandImage";
import { resolveBrandAccentColor, resolveBrandPinColor } from "../lib/brandColor";

export function BrandBranchBadge({
  brand,
  count,
  onClick,
  tone = "default",
  className,
}: {
  brand: BrandSummary;
  count?: number;
  onClick?: (slug: string) => void;
  tone?: "default" | "onImage";
  className?: string;
}) {
  const accent = resolveBrandAccentColor(brand.theme_color, brand.slug);
  const avatarColor = resolveBrandPinColor(brand.theme_color, brand.slug);
  const showCount = typeof count === "number" && count > 1;

  const content = (
    <>
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: accent }}
        aria-hidden="true"
      />
      <span
        className={cn(
          "grid h-4 w-4 shrink-0 place-items-center overflow-hidden rounded-full text-[9px] font-bold",
          tone === "onImage" ? "bg-white/20 text-white" : "text-white",
        )}
        style={tone === "onImage" ? undefined : { backgroundColor: avatarColor }}
      >
        <BrandImageWithFallback
          src={brand.logo_url}
          alt=""
          className="h-full w-full object-cover"
          fallback={brand.name.charAt(0).toUpperCase()}
        />
      </span>
      <span className="min-w-0 truncate">Branch of {brand.name}</span>
      {showCount && (
        <span
          className={cn(
            "shrink-0 font-medium",
            tone === "onImage" ? "text-white/75" : "text-muted-foreground",
          )}
        >
          · {count} branches nearby
        </span>
      )}
    </>
  );

  const classes = cn(
    "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold shadow-sm backdrop-blur transition-colors",
    tone === "onImage"
      ? "border-white/30 bg-black/45 text-white"
      : "border-border bg-card/95 text-foreground",
    onClick &&
      (tone === "onImage"
        ? "hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        : "hover:border-foreground/30 hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"),
    className,
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onClick(brand.slug);
        }}
        onKeyDown={(event) => event.stopPropagation()}
        aria-label={
          showCount ? `View ${count} branches of ${brand.name}` : `View branches of ${brand.name}`
        }
        title={`View branches of ${brand.name}`}
        className={classes}
      >
        {content}
      </button>
    );
  }

  return <span className={classes}>{content}</span>;
}
