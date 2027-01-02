import type { StoresSearch } from "@/router/routes/stores";
import type { MerchantDiscoveryItem } from "@/shared/types/api.types";
import type { DiscoveryParams } from "../api/discovery";
import { haversineKm, toLatLng, type LatLng, type MapSearchArea } from "./geo.ts";

export function storeHoursLabel(store: Pick<MerchantDiscoveryItem, "today_hours">): string | null {
  const today = store.today_hours;
  if (!today) return null;
  if (today.closed) return "Closed today";
  return `${today.open} – ${today.close}`;
}

export function storePlace(store: Pick<MerchantDiscoveryItem, "area" | "city">): string {
  return [store.area, store.city].filter(Boolean).join(", ");
}

// The public endpoint requires either a position or a store filter.
// Sort and radius alone cannot start a search.
export function discoveryParams(
  search: StoresSearch,
  area: MapSearchArea | null,
): DiscoveryParams | null {
  const { q, category, brand, open, offers, branches, sort } = search;
  if (!area && !(q || category || brand || open || offers || branches)) return null;
  return {
    lat: area?.lat,
    lng: area?.lng,
    radius_km: area?.radiusKm,
    q,
    category,
    brand,
    sort,
    open,
    has_offers: offers,
    has_brand: branches,
    limit: 60,
  };
}

export function visibleStores(
  stores: MerchantDiscoveryItem[],
  search: Pick<StoresSearch, "merchant" | "sort">,
  customer: LatLng | null,
  searchingMap: boolean,
) {
  const results = search.merchant
    ? stores.filter((store) => String(store.id) === search.merchant)
    : stores;
  // Distances from a viewport centre are not the customer's travel distances.
  if (!customer)
    return searchingMap ? results.map((store) => ({ ...store, distance_km: null })) : results;
  const adjusted = results.map((store) => {
    const point = toLatLng(store.latitude, store.longitude);
    return { ...store, distance_km: point ? haversineKm(customer, point) : null };
  });
  if (!search.sort || search.sort === "distance") {
    adjusted.sort((a, b) => (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity));
  }
  return adjusted;
}
