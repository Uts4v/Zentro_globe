// src/features/store-locator/hooks/useNearbyCafes.ts
//
// One source of truth for Discover: the map pins and the nearby list both
// render this array, already ranked by the backend.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getDiscoveryCafes, type DiscoveryParams } from "../api/discovery";
import { DISCOVERY_RADIUS_KM, type LatLng } from "../lib/geo";

export function useDiscoveryCafes(params: DiscoveryParams, enabled = true) {
  return useQuery({
    queryKey: ["merchants", "discovery", params],
    queryFn: () => getDiscoveryCafes(params),
    enabled,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
}

export function useNearbyCafes(location: LatLng | null, radiusKm: number = DISCOVERY_RADIUS_KM) {
  return useDiscoveryCafes(
    location ? { lat: location.lat, lng: location.lng, radius_km: radiusKm } : {},
    location !== null,
  );
}
