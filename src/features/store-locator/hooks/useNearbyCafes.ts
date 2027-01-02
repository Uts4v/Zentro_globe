// src/features/store-locator/hooks/useNearbyCafes.ts
//
// One source of truth for Discover: the map pins and the nearby list both
// render this array, already ranked by the backend.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getDiscoveryCafes, type DiscoveryParams } from "../api/discovery";
import { DISCOVERY_RADIUS_KM, type LatLng } from "../lib/geo";

export function bucketCoord(value: number | undefined): number | undefined {
  // ~110 m bucket for server query keys so 15 m live blue-dot updates don't spam refetches.
  return value != null && Number.isFinite(value) ? Math.round(value * 1000) / 1000 : value;
}

export function useDiscoveryCafes(params: DiscoveryParams, enabled = true) {
  const keyParams = {
    ...params,
    lat: bucketCoord(params.lat),
    lng: bucketCoord(params.lng),
  };
  return useQuery({
    queryKey: ["merchants", "discovery", keyParams],
    queryFn: ({ signal }) => getDiscoveryCafes(keyParams, signal),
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
