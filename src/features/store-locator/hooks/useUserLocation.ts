// src/features/store-locator/hooks/useUserLocation.ts
//
// The customer's live device location for Discover. Each device asks its own
// browser for GPS — nothing here is shared, cached server-side or defaulted,
// so two phones in two cities always get two different results.
import { useCallback, useEffect, useRef, useState } from "react";
import type { LatLng } from "../lib/geo";
import {
  COARSE_ACCURACY_M,
  INITIAL_FIX_FILTER,
  nextLocationFix,
  type FixFilterState,
} from "../lib/locationFilter";
import {
  clearManualLocation,
  readManualLocation,
  writeManualLocation,
} from "../lib/manualLocation";

export { COARSE_ACCURACY_M };

export type UserLocation = LatLng & { accuracy: number };

export type LocationStatus =
  | "locating" // waiting for the first fix (or the permission prompt)
  | "ready" // we have a position
  | "denied" // user or browser blocked location for this site
  | "unavailable" // device couldn't produce a fix (no GPS signal, timeout)
  | "unsupported" // browser has no Geolocation API
  | "insecure"; // page served over plain http — browsers block GPS there

const COARSE_FALLBACK_MS = 6_000;
const LOCATION_TIMEOUT_MS = 15_000;

export function useUserLocation() {
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [status, setStatus] = useState<LocationStatus>("locating");
  const [refreshing, setRefreshing] = useState(false);
  const [manual, setManual] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const filterRef = useRef<FixFilterState>(INITIAL_FIX_FILTER);
  const publishedRef = useRef<UserLocation | null>(null);
  const forceRef = useRef(false);

  useEffect(() => {
    const stored = readManualLocation();
    if (stored) {
      filterRef.current = INITIAL_FIX_FILTER;
      forceRef.current = false;
      const pinned: UserLocation = { lat: stored.lat, lng: stored.lng, accuracy: 0 };
      publishedRef.current = pinned;
      setManual(true);
      setLocation(pinned);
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
    if (!publishedRef.current) setStatus("locating");

    let active = true;
    let fallbackTimer: number | null = null;
    let allowCoarse = (publishedRef.current?.accuracy ?? 0) > COARSE_ACCURACY_M;

    const clearFallback = () => {
      if (fallbackTimer != null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    };

    const publish = (fix: UserLocation) => {
      clearFallback();
      allowCoarse = fix.accuracy > COARSE_ACCURACY_M;
      publishedRef.current = fix;
      setLocation(fix);
      setStatus("ready");
      setRefreshing(false);
    };

    const scheduleCoarsePublish = () => {
      if (fallbackTimer != null) return;
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = null;
        if (!active) return;
        const accepted = filterRef.current.accepted;
        if (accepted && accepted.accuracy > COARSE_ACCURACY_M) publish(accepted);
      }, COARSE_FALLBACK_MS);
    };

    const onPosition = (pos: GeolocationPosition) => {
      if (!active) return;
      const next: UserLocation = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
      };
      const forced = forceRef.current;
      const result = nextLocationFix(filterRef.current, next, forced);
      filterRef.current = result.state;
      forceRef.current = false;
      if (!result.changed || !result.state.accepted) {
        if (forced) setRefreshing(false);
        return;
      }
      const accepted = result.state.accepted;
      if (accepted.accuracy <= COARSE_ACCURACY_M || allowCoarse) {
        publish(accepted);
      } else {
        // Hold an IP/cell estimate back until GPS refines it, or fall back to it
        // after a short wait so laptops without GPS still get an approximate pin.
        scheduleCoarsePublish();
      }
    };

    const onError = (err: GeolocationPositionError) => {
      if (!active) return;
      if (err.code === err.PERMISSION_DENIED) {
        clearFallback();
        filterRef.current = INITIAL_FIX_FILTER;
        forceRef.current = false;
        publishedRef.current = null;
        setLocation(null);
        setStatus("denied");
        setRefreshing(false);
        return;
      }
      if (!publishedRef.current && fallbackTimer == null) {
        setStatus("unavailable");
      }
      setRefreshing(false);
    };

    const geoOptions: PositionOptions = {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: LOCATION_TIMEOUT_MS,
    };

    navigator.geolocation.getCurrentPosition(onPosition, onError, geoOptions);
    const watchId = navigator.geolocation.watchPosition(onPosition, onError, geoOptions);
    return () => {
      active = false;
      clearFallback();
      navigator.geolocation.clearWatch(watchId);
    };
  }, [attempt]);

  /** Pin the customer's actual position when browser network location is off. */
  const setManualLocation = useCallback((point: LatLng) => {
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return;
    writeManualLocation(point);
    filterRef.current = INITIAL_FIX_FILTER;
    forceRef.current = false;
    const pinned: UserLocation = { lat: point.lat, lng: point.lng, accuracy: 0 };
    publishedRef.current = pinned;
    setManual(true);
    setLocation(pinned);
    setStatus("ready");
    setRefreshing(false);
    setAttempt((n) => n + 1);
  }, []);

  /** Re-read GPS now (e.g. "Update my location"); clears any pinned location. */
  const refresh = useCallback(() => {
    if (manual) {
      clearManualLocation();
      filterRef.current = INITIAL_FIX_FILTER;
      publishedRef.current = null;
      setManual(false);
      setLocation(null);
      setStatus("locating");
    } else if (!publishedRef.current) {
      setStatus("locating");
    }
    forceRef.current = true;
    setRefreshing(true);
    setAttempt((n) => n + 1);
  }, [manual]);

  const coarse = !manual && location !== null && location.accuracy > COARSE_ACCURACY_M;

  return { location, status, refreshing, manual, coarse, refresh, setManualLocation };
}
