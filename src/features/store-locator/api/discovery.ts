import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import type { MerchantDiscoveryItem } from "@/shared/types/api.types";
import { discoveryApiRoutes } from "./routes";

export type DiscoverySort = "distance" | "featured" | "offers" | "name" | "recommended";

export interface DiscoveryParams {
  lat?: number;
  lng?: number;
  radius_km?: number;
  q?: string;
  category?: string;
  brand?: string;
  city?: string;
  area?: string;
  open?: boolean;
  has_offers?: boolean;
  has_brand?: boolean;
  sort?: DiscoverySort;
  limit?: number;
}

function discoveryQuery(params: DiscoveryParams): URLSearchParams {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (typeof value === "boolean") {
      if (value) q.set(key, "1");
      continue;
    }
    q.set(key, String(value));
  }
  return q;
}

/** Approved stores for Discover, with optional location, search and filters. */
export async function getDiscoveryCafes(
  params: DiscoveryParams,
  signal?: AbortSignal,
): Promise<MerchantDiscoveryItem[]> {
  return djangoFetch<MerchantDiscoveryItem[]>(
    apiUrl(discoveryApiRoutes.nearby(discoveryQuery(params))),
    { signal },
  );
}

/** Approved cafés within `radiusKm` of the point, nearest first, with `distance_km`. */
export async function getNearbyCafes(
  lat: number,
  lng: number,
  radiusKm?: number,
): Promise<MerchantDiscoveryItem[]> {
  return getDiscoveryCafes({ lat, lng, radius_km: radiusKm });
}
