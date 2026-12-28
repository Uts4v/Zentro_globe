// src/features/store-locator/hooks/useUserLocation.ts
//
// The customer's live device location for Discover. Each device asks its own
// browser for GPS — nothing here is shared, cached server-side or defaulted,
// so two phones in two cities always get two different results.
import { useCallback, useEffect, useRef, useState } from "react";
import { haversineKm, type LatLng } from "../lib/geo";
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

// Update the live blue dot once the user moves ~15 m (backend queries bucket
// coordinates separately so nearby lists aren't refetched on small GPS drift).
const LIVE_MOVE_THRESHOLD_KM = 0.015;
// Above this accuracy (metres), treat a browser fix as coarse (IP/cell estimate).
export const COARSE_ACCURACY_M = 500;
// Ignore sudden coarse bounces while we hold a fresh, accurate GPS fix.
const COARSE_REGRESSION_WINDOW_MS = 60_000;

export function useUserLocation() {
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [status, setStatus] = useState<LocationStatus>("locating");
  const [refreshing, setRefreshing] = useState(false);
  const [manual, setManual] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const lastRef = useRef<UserLocation | null>(null);
  const lastFixAtRef = useRef<number>(0);
  const forceRef = useRef(false);

  useEffect(() => {
    const stored = readManualLocation();
    if (stored) {
      lastRef.current = null;
      lastFixAtRef.current = 0;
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
      const now = Date.now();
      const prev = lastRef.current;

      // Reject coarse IP/cell bounces when we already have a recent accurate GPS fix.
      const isCoarseRegression =
        !forceRef.current &&
        !!prev &&
        prev.accuracy > 0 &&
        prev.accuracy <= 150 &&
        now - lastFixAtRef.current < COARSE_REGRESSION_WINDOW_MS &&
        next.accuracy > Math.max(prev.accuracy * 2.5, 250);

      if (isCoarseRegression) {
        setRefreshing(false);
        return;
      }

      const moved = !prev || haversineKm(prev, next) >= LIVE_MOVE_THRESHOLD_KM;
      // Always accept accuracy improvements (e.g. coarse Wi-Fi -> sharp GPS),
      // even when the refined position is less than the movement threshold away.
      const sharper =
        !!prev &&
        Number.isFinite(next.accuracy) &&
        (next.accuracy < prev.accuracy * 0.85 ||
          (prev.accuracy > 150 && next.accuracy < prev.accuracy));

      if (forceRef.current || moved || sharper) {
        lastRef.current = next;
        lastFixAtRef.current = now;
        setLocation(next);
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
        lastFixAtRef.current = 0;
        setLocation(null);
        setStatus("denied");
      } else if (!lastRef.current) {
        // A timeout after a good fix just means "no update yet" — keep it.
        setStatus("unavailable");
      }
    };

    const geoOptions: PositionOptions = {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 20_000,
    };

    // Request an immediate high-accuracy fix in addition to continuous watchPosition
    // so refreshes and cold starts don't stall on a cached coarse browser position.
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
    lastFixAtRef.current = 0;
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
      lastFixAtRef.current = 0;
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
