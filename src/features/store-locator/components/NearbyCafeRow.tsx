import { useState } from "react";
import { ChevronRight, MapPin, Phone } from "lucide-react";
import type { MerchantDiscoveryItem } from "@/shared/types/api.types";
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
      className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-5 ${highlighted ? "bg-primary/5" : ""}`}
    >
      <span className="relative shrink-0">
        <span className="grid size-12 place-items-center overflow-hidden rounded-xl bg-muted">
          {cafe.logo_url && failedLogo !== cafe.logo_url ? (
            <img
              src={cafe.logo_url}
              alt=""
              className="size-full object-cover"
              onError={() => setFailedLogo(cafe.logo_url ?? undefined)}
            />
          ) : (
            <span aria-hidden="true" className="font-editorial text-2xl text-primary">
              {cafe.business_name.charAt(0)}
            </span>
          )}
        </span>
        <span
          aria-hidden="true"
          className="absolute -left-1 -top-1 grid size-5 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground"
        >
          {index + 1}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="min-w-0 wrap-break-word text-sm font-bold">{cafe.business_name}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${cafe.is_open ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
          >
            {cafe.is_open ? "Open" : "Closed"}
          </span>
        </span>
        {cafe.address && (
          <span className="mt-1 block wrap-break-word text-xs text-muted-foreground">
            {cafe.address}
          </span>
        )}
        {cafe.phone && (
          <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <Phone className="size-3 shrink-0" aria-hidden="true" /> {cafe.phone}
          </span>
        )}
        {cafe.distance_km != null && (
          <span className="mt-1 flex items-center gap-1 text-xs font-bold text-primary">
            <MapPin className="size-3 shrink-0" aria-hidden="true" />{" "}
            {formatDistance(cafe.distance_km)} away
          </span>
        )}
      </span>
      <ChevronRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
    </button>
  );
}
