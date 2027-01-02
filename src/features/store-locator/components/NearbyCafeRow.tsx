import { useState } from "react";
import { ChevronRight, Phone } from "lucide-react";
import type { MerchantDiscoveryItem } from "@/shared/types/api.types";
import { BrandBranchBadge } from "@/features/brands/components/BrandBranchBadge";
import { formatDistance } from "@/features/store-locator/lib/geo";

export function CafeRow({
  cafe,
  index,
  highlighted,
  onHighlight,
  onOpen,
}: {
  cafe: MerchantDiscoveryItem;
  index: number;
  highlighted: boolean;
  onHighlight: (id: MerchantDiscoveryItem["id"] | null) => void;
  onOpen: () => void;
}) {
  const [failedLogo, setFailedLogo] = useState<string>();
  return (
    <button
      type="button"
      onClick={onOpen}
      onMouseEnter={() => onHighlight(cafe.id)}
      onMouseLeave={() => onHighlight(null)}
      onFocus={() => onHighlight(cafe.id)}
      onBlur={() => onHighlight(null)}
      className={`glass flex w-full items-center gap-4 rounded-3xl p-4 text-left transition-all hover:shadow-md motion-safe:active:scale-[0.98] ${highlighted ? "ring-2 ring-ember/40" : ""}`}
    >
      <span className="relative shrink-0">
        <span className="grid size-12 place-items-center overflow-hidden rounded-2xl bg-mist">
          {cafe.logo_url && failedLogo !== cafe.logo_url ? (
            <img
              src={cafe.logo_url}
              alt=""
              className="size-full object-cover"
              onError={() => setFailedLogo(cafe.logo_url ?? undefined)}
            />
          ) : (
            <span aria-hidden="true" className="font-display text-xl text-foreground">
              {cafe.business_name.charAt(0)}
            </span>
          )}
        </span>
        <span
          aria-hidden="true"
          className="absolute -left-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-ink-contrast text-[10px] font-semibold text-primary-foreground"
        >
          {index + 1}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-medium text-foreground">{cafe.business_name}</span>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
              cafe.is_open
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                : "bg-mist text-muted-foreground"
            }`}
          >
            {cafe.is_open ? "Open" : "Closed"}
          </span>
        </span>
        {cafe.brand && (
          <span className="mt-1 flex">
            <BrandBranchBadge brand={cafe.brand} />
          </span>
        )}
        {cafe.address && (
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
            {cafe.address}
          </span>
        )}
        {cafe.phone && (
          <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <Phone className="size-3 shrink-0" aria-hidden="true" /> {cafe.phone}
          </span>
        )}
        {cafe.distance_km != null && (
          <span className="mt-0.5 block text-xs font-medium text-ember">
            {formatDistance(cafe.distance_km)} away
          </span>
        )}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  );
}
