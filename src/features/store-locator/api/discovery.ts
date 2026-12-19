import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import type { MerchantDiscoveryItem } from "@/shared/types/api.types";
import { discoveryApiRoutes } from "./routes";

/** Approved cafés within `radiusKm` of the point, nearest first, with `distance_km`. */
export async function getNearbyCafes(
  lat: number,
  lng: number,
  radiusKm?: number,
): Promise<MerchantDiscoveryItem[]> {
  const params = new URLSearchParams({ lat: String(lat), lng: String(lng) });
  if (radiusKm !== undefined) params.set("radius_km", String(radiusKm));
  return djangoFetch<MerchantDiscoveryItem[]>(apiUrl(discoveryApiRoutes.nearby(params)));
}
