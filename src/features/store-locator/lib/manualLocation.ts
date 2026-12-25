import { toLatLng, type LatLng } from "./geo";

const STORAGE_KEY = "zentro-discover-manual-location";

export function readManualLocation(): LatLng | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const value = parsed as { lat?: unknown; lng?: unknown };
    return toLatLng(value.lat as number, value.lng as number);
  } catch {
    return null;
  }
}

export function writeManualLocation(point: LatLng) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(point));
  } catch {
    // ignore storage failures (private mode, quota, etc.)
  }
}

export function clearManualLocation() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage failures
  }
}
