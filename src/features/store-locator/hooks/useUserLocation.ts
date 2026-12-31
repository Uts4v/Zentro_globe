// src/features/store-locator/hooks/useUserLocation.ts
//
// The customer's live device location for Discover. Each device asks its own
// browser for GPS — nothing here is shared, cached server-side or defaulted,
// so two phones in two cities always get two different results.
import { useCallback, useEffect, useRef, useState } from "react";
import type { LatLng } from "../lib/geo";
import { INITIAL_FIX_FILTER, nextLocationFix, type FixFilterState } from "../lib/locationFilter";
import {
  clearManualLocation,
  readManualLocation,
  writeManualLocation,
} from "../lib/manualLocation";

export type UserLocation = LatLng & { accuracy: number };

export type LocationStatus =
  | "locating" // waiting for the first fix (or the permission prompt)
  | "ready" // we have a position
  | "denied" // user or browser blocked location for this site
  | "unavailable" // device couldn't produce a fix (no GPS signal, timeout)
  | "unsupported" // browser has no Geolocation API
  | "insecure"; // page served over plain http — browsers block GPS there

// Above this accuracy (metres), treat a browser fix as coarse (IP/cell estimate).
export const COARSE_ACCURACY_M = 500;

const LOCATION_CACHE_TTL_MS = 5 * 60_000;
let cachedLocation: UserLocation | null = null;
let cachedLocationAt = 0;

function readCachedLocation(): UserLocation | null {
  if (typeof window === "undefined") return null;
  if (!cachedLocation || Date.now() - cachedLocationAt > LOCATION_CACHE_TTL_MS) return null;
  return cachedLocation;
}

function writeCachedLocation(location: UserLocation) {
  if (typeof window === "undefined") return;
  cachedLocation = location;
  cachedLocationAt = Date.now();
}

function clearCachedLocation() {
  cachedLocation = null;
  cachedLocationAt = 0;
}

export function useUserLocation() {
  const initialLocation = readCachedLocation();
  const [location, setLocation] = useState<UserLocation | null>(initialLocation);
  const [status, setStatus] = useState<LocationStatus>(initialLocation ? "ready" : "locating");
  const [refreshing, setRefreshing] = useState(false);
  const [manual, setManual] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const lastRef = useRef<UserLocation | null>(initialLocation);
  const filterRef = useRef<FixFilterState>(
    initialLocation ? { accepted: initialLocation, candidate: null } : INITIAL_FIX_FILTER,
  );
  const forceRef = useRef(false);

  useEffect(() => {
    const stored = readManualLocation();
    if (stored) {
      lastRef.current = null;
      filterRef.current = INITIAL_FIX_FILTER;
      setManual(true);
      setLocation({ lat: stored.lat, lng: stored.lng, accuracy: 0 });
      setStatus("ready");
      setRefreshing(false);
      return;
    }
    setManual(false);
    if (!window.isSecureContext || !("geolocation" in navigator)) {
      setStatus(window.isSecureContext ? "unsupported" : "insecure");
      setRefreshing(false);
      return;
    }
    if (!lastRef.current) setStatus("locating");

    let active = true;

    const onPosition = (pos: GeolocationPosition) => {
      if (!active) return;
      const next: UserLocation = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
      };
      const result = nextLocationFix(filterRef.current, next, forceRef.current);
      filterRef.current = result.state;
      if (result.changed && result.state.accepted) {
        lastRef.current = result.state.accepted;
        writeCachedLocation(result.state.accepted);
        setLocation(result.state.accepted);
      }
      forceRef.current = false;
      setRefreshing(false);
      setStatus("ready");
    };

    const onError = (err: GeolocationPositionError) => {
      if (!active) return;
      setRefreshing(false);
      if (err.code === err.PERMISSION_DENIED) {
        lastRef.current = null;
        filterRef.current = INITIAL_FIX_FILTER;
        clearCachedLocation();
        setLocation(null);
        setStatus("denied");
      } else if (!lastRef.current) {
        // A timeout after a good fix just means "no update yet" — keep it.
        setStatus("unavailable");
      }
    };

    const geoOptions: PositionOptions = {
      enableHighAccuracy: true,
      maximumAge: forceRef.current ? 0 : 60_000,
      timeout: 10_000,
    };

    // Reuse the browser's recent fix while the watcher keeps refining it.
    navigator.geolocation.getCurrentPosition(onPosition, onError, geoOptions);
    const watchId = navigator.geolocation.watchPosition(onPosition, onError, geoOptions);
    return () => {
      active = false;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [attempt]);

  /** Pin the customer's actual position when browser network location is off. */
  const setManualLocation = useCallback((point: LatLng) => {
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return;
    writeManualLocation(point);
    lastRef.current = null;
    filterRef.current = INITIAL_FIX_FILTER;
    forceRef.current = false;
    setManual(true);
    setLocation({ lat: point.lat, lng: point.lng, accuracy: 0 });
    setStatus("ready");
    setRefreshing(false);
    setAttempt((n) => n + 1);
  }, []);

  /** Re-read GPS now (e.g. "Update my location"); clears any pinned location. */
  const refresh = useCallback(() => {
    if (manual) {
      clearManualLocation();
      lastRef.current = null;
      filterRef.current = INITIAL_FIX_FILTER;
      setLocation(null);
      setStatus("locating");
    }
    forceRef.current = true;
    setRefreshing(true);
    setAttempt((n) => n + 1);
  }, [manual]);

  const coarse = !manual && location !== null && location.accuracy > COARSE_ACCURACY_M;

  return { location, status, refreshing, manual, coarse, refresh, setManualLocation };
}
