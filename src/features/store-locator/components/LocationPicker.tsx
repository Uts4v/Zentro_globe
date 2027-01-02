// src/features/store-locator/components/LocationPicker.tsx
//
// Lets a merchant pin their storefront precisely: GPS for a starting point,
// then drag the pin / tap the map (or paste coordinates) to fine-tune.
// Laptop "current location" is often Wi-Fi/IP based and kilometres off, so
// rough fixes are flagged instead of silently trusted.
import { useEffect, useState, type ComponentType } from "react";
import { AlertTriangle, Check, Loader2, LocateFixed, MapPin } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import type { LocationPickerMapProps } from "./LocationPickerMap";
import { formatAccuracy, parseLatLngText, PRECISE_ACCURACY_M, type LatLng } from "../lib/geo";

export function LocationPicker({
  value,
  onChange,
}: {
  value: LatLng | null;
  onChange: (point: LatLng) => void;
}) {
  const [MapView, setMapView] = useState<ComponentType<LocationPickerMapProps> | null>(null);
  const [mapStatus, setMapStatus] = useState<"loading" | "ready" | "error" | "unsupported">(
    "loading",
  );
  const [mapAttempt, setMapAttempt] = useState(0);
  const [focusKey, setFocusKey] = useState(0);
  const [locating, setLocating] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");

  useEffect(() => {
    let active = true;
    let webgl2 = false;
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2");
      webgl2 = Boolean(gl);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl2 = false;
    }

    if (!webgl2) {
      setMapView(null);
      setMapStatus("unsupported");
      return;
    }

    setMapStatus("loading");
    import("./LocationPickerMap")
      .then((mod) => {
        if (!active) return;
        setMapView(() => mod.LocationPickerMap);
        setMapStatus("ready");
      })
      .catch(() => {
        if (!active) return;
        setMapView(null);
        setMapStatus("error");
      });
    return () => {
      active = false;
    };
  }, [mapAttempt]);

  function setFromOutside(point: LatLng) {
    onChange(point);
    setFocusKey((k) => k + 1);
  }

  function locateMe() {
    if (!window.isSecureContext) {
      setError(
        "Location only works on https:// — open the dashboard over https, or paste coordinates below.",
      );
      return;
    }
    if (!("geolocation" in navigator)) {
      setError("Your browser doesn't support location. Paste coordinates below instead.");
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsAccuracy(pos.coords.accuracy);
        setFromOutside({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      (err) => {
        setError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. Enable it in your browser settings, or paste coordinates below."
            : "Couldn't get your location. Try again, or paste coordinates below.",
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15_000 },
    );
  }

  function applyPasted() {
    const point = parseLatLngText(pasted);
    if (!point) {
      setError('Couldn\'t read those coordinates. Use the format "27.717245, 85.324001".');
      return;
    }
    setError(null);
    setGpsAccuracy(null);
    setPasted("");
    setFromOutside(point);
  }

  const rough = gpsAccuracy !== null && gpsAccuracy > PRECISE_ACCURACY_M;

  return (
    <div className="space-y-3">
      {value ? (
        <>
          {MapView && mapStatus === "ready" ? (
            <MapView
              value={value}
              focusKey={focusKey}
              onPick={onChange}
              className="h-60 w-full overflow-hidden rounded-2xl border border-border sm:h-72"
            />
          ) : mapStatus === "loading" ? (
            <div
              role="status"
              className="flex h-60 w-full items-center justify-center rounded-2xl border border-border bg-muted sm:h-72"
            >
              <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden="true" />
              <span className="sr-only">Loading map…</span>
            </div>
          ) : (
            <div className="flex h-60 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-muted/35 px-4 text-center sm:h-72">
              <MapPin className="size-5 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">
                {mapStatus === "unsupported"
                  ? "Map preview isn't supported on this device"
                  : "Map couldn't load"}
              </p>
              <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                {mapStatus === "unsupported"
                  ? "Use your current location or paste coordinates below to set the pin."
                  : "Check your connection and try again, or paste coordinates below."}
              </p>
              {mapStatus === "error" && (
                <button
                  type="button"
                  onClick={() => setMapAttempt((attempt) => attempt + 1)}
                  className="mt-1 cursor-pointer rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground"
                >
                  Try again
                </button>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="flex min-w-0 items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>
                {mapStatus === "ready"
                  ? "Tap the map or drag the pin to mark your exact entrance."
                  : "Map preview unavailable — use your current location or paste coordinates below."}
              </span>
            </p>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">
              <Check className="size-3" aria-hidden="true" /> Pin set
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs">
            <span className="text-muted-foreground">Coordinates</span>
            <span className="numeric font-medium text-foreground">
              {value.lat.toFixed(6)}, {value.lng.toFixed(6)}
            </span>
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-muted/35 px-4 py-5 text-center sm:py-6">
          <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-card text-primary shadow-soft ring-1 ring-border">
            <MapPin className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-semibold text-foreground">Pin your store entrance</p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
            Use your current location if you&apos;re at the store, or paste coordinates below.
          </p>
        </div>
      )}

      <Button
        type="button"
        variant={value ? "outline" : "default"}
        onClick={locateMe}
        disabled={locating}
        className="h-11 w-full rounded-xl px-4"
      >
        {locating ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : (
          <LocateFixed aria-hidden="true" />
        )}
        {locating
          ? "Getting your location…"
          : value
            ? "Update pin to my current location"
            : "Use my current location"}
      </Button>

      {rough && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>
            This device&apos;s location is approximate ({formatAccuracy(gpsAccuracy)}) — common on
            laptops. Drag the pin onto your storefront, or use your phone at the store for a precise
            fix.
          </span>
        </p>
      )}
      {gpsAccuracy !== null && !rough && (
        <p className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
          <Check className="size-3.5 shrink-0" aria-hidden="true" />
          GPS fix accurate to {formatAccuracy(gpsAccuracy)}.
        </p>
      )}

      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <input
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              applyPasted();
            }
          }}
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          aria-label="Coordinates"
          placeholder="Or paste coordinates: 27.717245, 85.324001"
          className="h-11 w-full min-w-0 rounded-xl border border-border bg-card px-3 text-base text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary sm:text-xs"
        />
        <button
          type="button"
          onClick={applyPasted}
          disabled={!pasted.trim()}
          className="h-11 w-full shrink-0 cursor-pointer rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto sm:text-xs"
        >
          Set location
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs leading-relaxed text-destructive"
        >
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
