import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, { AttributionControl, Marker, useMap, type MapRef } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { isCluster, useSupercluster, type PointFeature } from "react-map-gl-supercluster/maplibre";
import { Crosshair, Loader2, MapPin, Minus, Plus, TriangleAlert, X } from "lucide-react";
import type { MerchantDiscoveryItem } from "@/shared/types/api.types";
import { resolveBrandPinColor } from "@/features/brands/lib/brandColor";
import { useTheme } from "@/shared/lib/theme";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { cn } from "@/shared/lib/utils";
import {
  circleGeoJson,
  formatAccuracy,
  formatDistance,
  haversineKm,
  toLatLng,
  viewportSearchRadiusKm,
  type LatLng,
  type MapSearchArea,
} from "../lib/geo";
import { COARSE_ACCURACY_M } from "../hooks/useUserLocation";
import { MAP_STYLES } from "../lib/mapStyles";
import { Layer, Source } from "./maplibrePrimitives";

type DiscoveryPin = {
  id: MerchantDiscoveryItem["id"];
  name: string;
  lat: number;
  lng: number;
  rank: number;
  pinColor: string | null;
  isOpen: boolean;
  distanceKm: number | null;
  offersCount: number;
};

type PinProperties = { pin: DiscoveryPin };
type PinFeature = PointFeature<PinProperties>;
type NativeMap = ReturnType<MapRef["getMap"]>;

export interface CafeDiscoveryMapProps {
  merchants: MerchantDiscoveryItem[];
  userLocation: { lat: number; lng: number; accuracy?: number } | null;
  onSelectSlug: (slug: string) => void;
  onSelectBrand?: (slug: string) => void;
  highlightedId?: MerchantDiscoveryItem["id"] | null;
  onHighlight?: (id: MerchantDiscoveryItem["id"] | null) => void;
  selectedId?: MerchantDiscoveryItem["id"] | null;
  onSelect?: (id: MerchantDiscoveryItem["id"] | null) => void;
  searchArea?: MapSearchArea | null;
  onSearchArea?: (center: LatLng, radiusKm: number) => void;
  onResetArea?: () => void;
  onLocate?: () => void;
  manualLocation?: boolean;
  onSetManualLocation?: (point: LatLng) => void;
  onUseGps?: () => void;
  pickRequest?: number;
  fitToken?: number | string;
  resultsPending?: boolean;
  busy?: boolean;
  className?: string;
  onFatalError?: () => void;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

function areaBounds({ lat, lng }: LatLng, radiusKm: number): [number, number, number, number] {
  const dy = radiusKm / 110.574;
  const dx = radiusKm / (111.32 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01));
  return [lng - dx, lat - dy, lng + dx, lat + dy];
}

function fitMapToPoints(
  map: NativeMap,
  points: LatLng[],
  options: {
    duration: number;
    padding: number | { top: number; right: number; bottom: number; left: number };
    maxZoom: number;
  },
  center?: LatLng | null,
) {
  if (points.length === 0) return;

  if (center) {
    let maxKm = 0;
    for (const point of points) {
      maxKm = Math.max(maxKm, haversineKm(center, point));
    }
    const radiusKm = Math.max(maxKm * 1.12, 0.3);
    map.fitBounds(areaBounds(center, radiusKm), options);
    return;
  }

  let minLat = points[0].lat;
  let maxLat = points[0].lat;
  let minLng = points[0].lng;
  let maxLng = points[0].lng;

  for (const point of points) {
    if (point.lat < minLat) minLat = point.lat;
    if (point.lat > maxLat) maxLat = point.lat;
    if (point.lng < minLng) minLng = point.lng;
    if (point.lng > maxLng) maxLng = point.lng;
  }

  map.fitBounds(
    [
      [minLng, minLat],
      [maxLng, maxLat],
    ],
    {
      padding: options.padding,
      maxZoom: options.maxZoom,
      duration: options.duration,
    },
  );
}

function ClusterMarkers({
  pins,
  selectedId,
  highlightedId,
  onSelect,
  onHighlight,
  prefersReducedMotion,
}: {
  pins: DiscoveryPin[];
  selectedId: MerchantDiscoveryItem["id"] | null;
  highlightedId: MerchantDiscoveryItem["id"] | null;
  onSelect?: (id: MerchantDiscoveryItem["id"] | null) => void;
  onHighlight?: (id: MerchantDiscoveryItem["id"] | null) => void;
  prefersReducedMotion: boolean;
}) {
  const maps = useMap();
  const currentMap = maps.current;

  const points = useMemo<PinFeature[]>(
    () =>
      pins.map((pin) => ({
        type: "Feature",
        properties: { pin },
        geometry: {
          type: "Point",
          coordinates: [pin.lng, pin.lat],
        },
      })),
    [pins],
  );

  const { clusters, supercluster } = useSupercluster(points, {
    radius: 48,
    maxZoom: 16,
    minPoints: 2,
    boundsPadding: 0.12,
  });

  function expandCluster(clusterId: number, lng: number, lat: number) {
    const map = currentMap?.getMap();
    if (!map) return;
    const zoom = Math.min(supercluster.getClusterExpansionZoom(clusterId), 18);
    map.easeTo({
      center: [lng, lat],
      zoom,
      duration: prefersReducedMotion ? 0 : 450,
    });
  }

  return (
    <>
      {clusters.map((feature) => {
        const [lng, lat] = feature.geometry.coordinates;

        if (isCluster(feature)) {
          const count = feature.properties.point_count;
          const clusterId = feature.properties.cluster_id;
          return (
            <Marker
              key={`cluster-${clusterId}`}
              longitude={lng}
              latitude={lat}
              anchor="center"
              style={{ zIndex: 15 }}
            >
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  expandCluster(clusterId, lng, lat);
                }}
                aria-label={`${count} stores here. Zoom in to see them.`}
                title={`${count} stores here`}
                className="grid h-12 min-w-12 cursor-pointer place-items-center rounded-full border-2 border-white bg-ink-contrast px-2.5 text-sm font-bold text-primary-foreground shadow-[0_3px_10px_rgba(0,0,0,0.3)] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-safe:active:scale-95"
              >
                {count > 99 ? "99+" : count}
              </button>
            </Marker>
          );
        }

        const pin = feature.properties.pin;
        const selected = pin.id === selectedId;
        const highlighted = pin.id === highlightedId;
        const size = selected ? 34 : highlighted ? 31 : 28;
        const labelParts = [`${pin.rank}. ${pin.name}`, pin.isOpen ? "Open" : "Closed"];
        const distanceLabel = formatDistance(pin.distanceKm);
        if (distanceLabel) labelParts.push(`${distanceLabel} away`);
        if (pin.offersCount > 0) {
          labelParts.push(`${pin.offersCount} active offer${pin.offersCount === 1 ? "" : "s"}`);
        }

        return (
          <Marker
            key={`store-${pin.id}`}
            longitude={pin.lng}
            latitude={pin.lat}
            anchor="bottom"
            style={{ zIndex: selected ? 30 : highlighted ? 25 : 10 }}
          >
            <button
              type="button"
              aria-label={labelParts.join(", ")}
              aria-pressed={selected}
              title={`${pin.rank}. ${pin.name}`}
              onClick={(event) => {
                event.stopPropagation();
                event.currentTarget.focus({ preventScroll: true });
                onSelect?.(pin.id);
              }}
              onMouseEnter={() => onHighlight?.(pin.id)}
              onMouseLeave={() => onHighlight?.(null)}
              onFocus={() => onHighlight?.(pin.id)}
              onBlur={() => onHighlight?.(null)}
              className="relative block cursor-pointer rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              style={{ width: size, height: size }}
            >
              <span
                className="absolute inset-0 grid place-items-center rounded-[9999px_9999px_9999px_4px] border-2 border-white shadow-[0_2px_6px_rgba(0,0,0,0.35)]"
                style={{
                  backgroundColor: pin.pinColor ?? "#14532d",
                  transform: "rotate(-45deg)",
                  filter: highlighted || selected ? "brightness(1.12)" : undefined,
                  boxShadow: selected
                    ? "0 0 0 2px #fff, 0 0 0 4px var(--ember, #166534), 0 4px 10px rgba(0,0,0,0.35)"
                    : undefined,
                }}
              >
                <span
                  className="rotate-45 font-semibold leading-none text-white"
                  style={{ fontSize: selected ? 13 : 12 }}
                >
                  {pin.rank}
                </span>
              </span>
            </button>
          </Marker>
        );
      })}
    </>
  );
}

export function CafeDiscoveryMapInner({
  merchants,
  userLocation,
  highlightedId = null,
  onHighlight,
  selectedId = null,
  onSelect,
  searchArea = null,
  onSearchArea,
  onResetArea,
  onLocate,
  manualLocation = false,
  onSetManualLocation,
  onUseGps,
  pickRequest,
  fitToken,
  resultsPending = false,
  busy = false,
  className,
  onFatalError,
}: CafeDiscoveryMapProps) {
  const { resolved } = useTheme();
  const isMobile = useIsMobile();
  const prefersReducedMotion = usePrefersReducedMotion();
  const mapRef = useRef<MapRef | null>(null);
  const mapLoadedRef = useRef(false);
  const onFatalErrorRef = useRef(onFatalError);
  onFatalErrorRef.current = onFatalError;

  const [mapLoaded, setMapLoaded] = useState(false);
  const [pickMode, setPickMode] = useState(false);
  const [tileIssue, setTileIssue] = useState(false);
  const [tileBannerDismissed, setTileBannerDismissed] = useState(false);
  const [viewportArea, setViewportArea] = useState<{
    lat: number;
    lng: number;
    radiusKm: number;
  } | null>(null);
  const lastFitTokenRef = useRef<number | string | null>(null);
  const lastAutoFitKeyRef = useRef<string | null>(null);
  const lastFitUserRef = useRef<{ lat: number; lng: number; tier: string } | null>(null);
  const pannedSelectionRef = useRef<MerchantDiscoveryItem["id"] | null>(null);

  const pins = useMemo<DiscoveryPin[]>(
    () =>
      merchants.flatMap((merchant, index) => {
        const point = toLatLng(merchant.latitude, merchant.longitude);
        if (!point) return [];
        return [
          {
            id: merchant.id,
            name: merchant.business_name,
            lat: point.lat,
            lng: point.lng,
            rank: index + 1,
            pinColor: merchant.brand
              ? resolveBrandPinColor(merchant.brand.theme_color, merchant.brand.slug)
              : null,
            isOpen: merchant.is_open_now ?? merchant.is_open,
            distanceKm: merchant.distance_km,
            offersCount: merchant.active_offers_count ?? 0,
          },
        ];
      }),
    [merchants],
  );

  const userPoint =
    userLocation && Number.isFinite(userLocation.lat) && Number.isFinite(userLocation.lng)
      ? { lat: userLocation.lat, lng: userLocation.lng, accuracy: userLocation.accuracy }
      : null;
  const userLat = userPoint?.lat ?? null;
  const userLng = userPoint?.lng ?? null;
  const userAccuracy = userPoint?.accuracy ?? null;
  const hasUser = userLat != null && userLng != null;

  const [initialView] = useState(() => {
    // Restore the searched area when switching back from list view.
    if (searchArea) return { bounds: areaBounds(searchArea, searchArea.radiusKm) };
    return {
      longitude: userLng ?? pins[0]?.lng ?? 85.324001,
      latitude: userLat ?? pins[0]?.lat ?? 27.717245,
      zoom: hasUser || pins.length ? 14 : 7,
    };
  });

  useEffect(() => {
    if (pickRequest) setPickMode(true);
  }, [pickRequest]);

  const selectedPin = useMemo(
    () => pins.find((pin) => pin.id === selectedId) ?? null,
    [pins, selectedId],
  );

  const isCoarseLocation =
    !manualLocation &&
    userAccuracy != null &&
    Number.isFinite(userAccuracy) &&
    userAccuracy > COARSE_ACCURACY_M;

  const accuracyFeature = useMemo(() => {
    if (!hasUser || userLat == null || userLng == null) return null;
    if (
      userAccuracy == null ||
      !Number.isFinite(userAccuracy) ||
      userAccuracy <= 0 ||
      userAccuracy > 10_000
    ) {
      return null;
    }
    return circleGeoJson({ lat: userLat, lng: userLng }, userAccuracy / 1000, 48);
  }, [hasUser, userLat, userLng, userAccuracy]);

  const searchAreaFeature = useMemo(
    () =>
      searchArea
        ? circleGeoJson({ lat: searchArea.lat, lng: searchArea.lng }, searchArea.radiusKm)
        : null,
    [searchArea],
  );

  const fitPoints = useMemo<LatLng[]>(() => {
    const points: LatLng[] = pins.map((pin) => ({ lat: pin.lat, lng: pin.lng }));
    if (hasUser && userLat != null && userLng != null) {
      points.unshift({ lat: userLat, lng: userLng });
    }
    return points;
  }, [pins, hasUser, userLat, userLng]);

  const updateViewportArea = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    const center = map.getCenter();
    const bounds = map.getBounds();
    const centerPoint = { lat: center.lat, lng: center.lng };
    const radiusKm = Math.min(
      haversineKm(centerPoint, { lat: bounds.getNorth(), lng: center.lng }),
      haversineKm(centerPoint, { lat: bounds.getSouth(), lng: center.lng }),
      haversineKm(centerPoint, { lat: center.lat, lng: bounds.getEast() }),
      haversineKm(centerPoint, { lat: center.lat, lng: bounds.getWest() }),
    );
    setViewportArea({ lat: center.lat, lng: center.lng, radiusKm });
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (!mapLoadedRef.current) onFatalErrorRef.current?.();
    }, 12_000);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!mapLoaded) return;
    const map = mapRef.current?.getMap();
    if (!map) return;
    const onContextLost = () => onFatalErrorRef.current?.();
    map.on("webglcontextlost", onContextLost);
    return () => {
      map.off("webglcontextlost", onContextLost);
    };
  }, [mapLoaded]);

  const handleLoad = useCallback(() => {
    mapLoadedRef.current = true;
    setMapLoaded(true);
    setTileIssue(false);
    setTileBannerDismissed(false);
    updateViewportArea();
    requestAnimationFrame(() => {
      mapRef.current
        ?.getMap()
        .getContainer()
        .querySelector(".maplibregl-ctrl-attrib.maplibregl-compact")
        ?.classList.remove("maplibregl-compact-show");
    });
  }, [updateViewportArea]);

  const handleMapError = useCallback((event: { error?: Error }) => {
    if (!mapLoadedRef.current) return;
    if (event.error && /webgl/i.test(event.error.message)) return;
    setTileIssue(true);
  }, []);

  const fitPointsKey = useMemo(() => JSON.stringify(fitPoints), [fitPoints]);
  const userFitTier = manualLocation
    ? "manual"
    : userAccuracy != null && userAccuracy > COARSE_ACCURACY_M
      ? "coarse"
      : "precise";
  const userFitPoint = useMemo(
    () => (hasUser && userLat != null && userLng != null ? { lat: userLat, lng: userLng } : null),
    [hasUser, userLat, userLng],
  );

  useEffect(() => {
    if (!mapLoaded || !mapRef.current || resultsPending || searchArea) return;
    const map = mapRef.current.getMap();
    const tokenChanged = fitToken != null && lastFitTokenRef.current !== fitToken;
    const autoKeyChanged = fitToken == null && lastAutoFitKeyRef.current !== fitPointsKey;
    const lastFitUser = lastFitUserRef.current;
    const userMovedKm =
      userFitPoint && lastFitUser ? haversineKm(lastFitUser, userFitPoint) : Infinity;
    const refitDistanceKm = userFitTier === "manual" ? 0.05 : 0.5;
    const userNeedsFit =
      userFitPoint != null &&
      (lastFitUser == null || lastFitUser.tier !== userFitTier || userMovedKm >= refitDistanceKm);
    if (!tokenChanged && !autoKeyChanged && !userNeedsFit) return;

    if (fitToken != null) lastFitTokenRef.current = fitToken;
    else lastAutoFitKeyRef.current = fitPointsKey;
    lastFitUserRef.current = userFitPoint ? { ...userFitPoint, tier: userFitTier } : null;

    fitMapToPoints(
      map,
      fitPoints,
      {
        duration: prefersReducedMotion ? 0 : 450,
        padding: { top: 48, bottom: 48, left: 48, right: 60 },
        maxZoom: 15,
      },
      userFitPoint,
    );
  }, [
    mapLoaded,
    resultsPending,
    searchArea,
    fitToken,
    fitPoints,
    fitPointsKey,
    prefersReducedMotion,
    userFitPoint,
    userFitTier,
  ]);

  useEffect(() => {
    if (selectedId == null) {
      if (pannedSelectionRef.current != null) {
        pannedSelectionRef.current = null;
        if (mapLoaded && mapRef.current) {
          mapRef.current.getMap().easeTo({
            padding: { top: 0, right: 0, bottom: 0, left: 0 },
            duration: prefersReducedMotion ? 0 : 300,
          });
        }
      }
      return;
    }
    if (
      !mapLoaded ||
      !mapRef.current ||
      !selectedPin ||
      pannedSelectionRef.current === selectedId
    ) {
      return;
    }
    pannedSelectionRef.current = selectedId;

    const map = mapRef.current.getMap();
    const container = map.getContainer();
    const rect = container.getBoundingClientRect();
    const usableHeight = isMobile ? window.innerHeight * 0.5 : window.innerHeight;
    const visibleHeight = Math.min(rect.bottom, usableHeight) - Math.max(rect.top, 0);
    if (visibleHeight < Math.min(rect.height * 0.55, 220)) {
      container.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }

    const bottomPadding = isMobile ? Math.max(120, Math.round(container.clientHeight * 0.5)) : 200;
    map.easeTo({
      center: [selectedPin.lng, selectedPin.lat],
      zoom: Math.max(map.getZoom(), 16),
      padding: { top: isMobile ? 112 : 32, right: 48, bottom: bottomPadding, left: 48 },
      duration: prefersReducedMotion ? 0 : 450,
    });
  }, [selectedId, selectedPin, mapLoaded, isMobile, prefersReducedMotion]);

  const searchRadius = viewportArea ? viewportSearchRadiusKm(viewportArea.radiusKm) : null;
  const canSearchArea = viewportArea != null && searchRadius != null;
  const searchButtonLabel =
    !canSearchArea && !busy ? "Zoom in to search this area" : "Search this area";

  function handleSearchAreaClick() {
    if (!viewportArea || searchRadius == null || !onSearchArea) return;
    onSearchArea({ lat: viewportArea.lat, lng: viewportArea.lng }, searchRadius);
  }

  function zoomBy(direction: 1 | -1) {
    const map = mapRef.current?.getMap();
    if (!map) return;
    const options = { duration: prefersReducedMotion ? 0 : 250 };
    if (direction === 1) map.zoomIn(options);
    else map.zoomOut(options);
  }

  function handleLocateClick() {
    const map = mapRef.current?.getMap();
    if (map && hasUser && userLat != null && userLng != null) {
      map.easeTo({
        center: [userLng, userLat],
        zoom: Math.max(map.getZoom(), 14),
        duration: prefersReducedMotion ? 0 : 450,
      });
    }
    onLocate?.();
  }

  const containerClass = className ?? "glass rounded-3xl h-[260px] w-full";

  if (!hasUser && pins.length === 0 && !onSearchArea) {
    return (
      <div className={containerClass}>
        <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
          <MapPin className="h-6 w-6 text-muted-foreground/60" aria-hidden="true" />
          <p className="text-sm font-medium text-muted-foreground">Waiting for your location</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn(containerClass, "discovery-map relative", pickMode && "is-picking")}>
      <Map
        ref={mapRef}
        mapStyle={resolved === "dark" ? MAP_STYLES.dark : MAP_STYLES.light}
        workerUrl={maplibreWorkerUrl}
        initialViewState={initialView}
        attributionControl={false}
        reuseMaps={false}
        style={{ width: "100%", height: "100%" }}
        onLoad={handleLoad}
        onError={handleMapError}
        onMoveEnd={updateViewportArea}
        onResize={updateViewportArea}
        onClick={(event) => {
          if (pickMode && onSetManualLocation) {
            onSetManualLocation({ lat: event.lngLat.lat, lng: event.lngLat.lng });
            setPickMode(false);
            return;
          }
          onSelect?.(null);
        }}
        scrollZoom={false}
        dragRotate={false}
        pitchWithRotate={false}
        touchPitch={false}
        minZoom={4}
        maxZoom={19}
        renderWorldCopies={false}
      >
        <AttributionControl compact position="top-left" />

        {accuracyFeature && (
          <Source id="discovery-user-accuracy" type="geojson" data={accuracyFeature}>
            <Layer
              id="discovery-user-accuracy-fill"
              type="fill"
              paint={{ "fill-color": "#3b82f6", "fill-opacity": 0.12 }}
            />
            <Layer
              id="discovery-user-accuracy-line"
              type="line"
              paint={{ "line-color": "#3b82f6", "line-opacity": 0.35, "line-width": 1 }}
            />
          </Source>
        )}

        {searchAreaFeature && (
          <Source id="discovery-search-area" type="geojson" data={searchAreaFeature}>
            <Layer
              id="discovery-search-area-fill"
              type="fill"
              paint={{ "fill-color": "#166534", "fill-opacity": 0.08 }}
            />
            <Layer
              id="discovery-search-area-line"
              type="line"
              paint={{ "line-color": "#166534", "line-opacity": 0.65, "line-width": 1.5 }}
            />
          </Source>
        )}

        <ClusterMarkers
          pins={pins}
          selectedId={selectedId}
          highlightedId={highlightedId}
          onSelect={onSelect}
          onHighlight={onHighlight}
          prefersReducedMotion={prefersReducedMotion}
        />

        {hasUser && userLat != null && userLng != null && (
          <Marker
            longitude={userLng}
            latitude={userLat}
            anchor="center"
            draggable={Boolean(onSetManualLocation && pickMode)}
            onDragEnd={(event) => {
              onSetManualLocation?.({ lat: event.lngLat.lat, lng: event.lngLat.lng });
              setPickMode(false);
            }}
            onClick={(event) => event.originalEvent.stopPropagation()}
            style={{
              zIndex: 40,
              pointerEvents: onSetManualLocation && pickMode ? "auto" : "none",
            }}
          >
            <div
              role="img"
              aria-label={
                manualLocation
                  ? "Your pinned location"
                  : isCoarseLocation
                    ? `Approximate location (${formatAccuracy(userAccuracy ?? 0)})`
                    : "Your live location"
              }
              title={pickMode ? "Drag to correct your location" : undefined}
              className={cn(
                "relative h-4 w-4 rounded-full border-[3px] border-white",
                isCoarseLocation
                  ? "bg-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,0.35)]"
                  : "bg-blue-500 shadow-[0_0_0_2px_rgba(59,130,246,0.4)]",
                onSetManualLocation && pickMode && "cursor-grab active:cursor-grabbing",
              )}
            />
          </Marker>
        )}
      </Map>

      <p role="status" aria-live="polite" className="sr-only">
        {resultsPending
          ? "Updating nearby stores."
          : `${pins.length} store${pins.length === 1 ? "" : "s"} shown${searchArea ? " in the searched area" : ""}.`}
      </p>

      {!mapLoaded && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-mist/40">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/95 px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-soft backdrop-blur">
            <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" aria-hidden="true" />
            Loading map…
          </div>
        </div>
      )}

      {onSearchArea && !pickMode && (
        <div className="absolute left-3 top-11 z-20 max-w-[calc(100%-5.5rem)]">
          <button
            type="button"
            onClick={handleSearchAreaClick}
            disabled={!canSearchArea || busy}
            title={searchButtonLabel}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card/95 px-3 text-xs font-semibold text-foreground shadow-soft backdrop-blur transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-70"
          >
            {busy ? (
              <Loader2
                className="h-3.5 w-3.5 shrink-0 motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{searchButtonLabel}</span>
          </button>
        </div>
      )}

      {searchArea && (
        <div className="absolute left-3 top-[5.5rem] z-20 flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full border border-border bg-card/95 px-3 py-1 text-[11px] font-medium text-foreground shadow-soft backdrop-blur">
          <MapPin className="h-3 w-3 shrink-0 text-ember" aria-hidden="true" />
          <span className="truncate">
            Area · {formatDistance(searchArea.radiusKm) ?? `${Math.round(searchArea.radiusKm)} km`}{" "}
            radius
          </span>
          {onResetArea && (
            <button
              type="button"
              onClick={onResetArea}
              className="shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold text-ember underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {hasUser ? "Near me" : "Clear"}
            </button>
          )}
        </div>
      )}

      <div className="absolute right-2.5 top-2.5 z-20 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => zoomBy(1)}
          disabled={!mapLoaded}
          aria-label="Zoom in"
          className="grid h-9 w-9 place-items-center rounded-xl border border-border bg-card/95 text-foreground shadow-soft backdrop-blur transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(-1)}
          disabled={!mapLoaded}
          aria-label="Zoom out"
          className="grid h-9 w-9 place-items-center rounded-xl border border-border bg-card/95 text-foreground shadow-soft backdrop-blur transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleLocateClick}
          disabled={!mapLoaded || (!hasUser && !onLocate)}
          aria-label={hasUser ? "Center map on my location" : "Find my location"}
          title={hasUser ? "Center map on my location" : "Find my location"}
          className="grid h-9 w-9 place-items-center rounded-xl border border-border bg-card/95 text-foreground shadow-soft backdrop-blur transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <Crosshair className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {onSetManualLocation && (
        <div
          className={cn(
            "absolute left-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-1.5 rounded-full border border-border bg-card/95 px-3 py-1 text-[11px] font-medium text-foreground shadow-soft backdrop-blur",
            tileIssue && !tileBannerDismissed ? "bottom-16" : "bottom-3",
          )}
        >
          {pickMode ? (
            <>
              <MapPin className="h-3 w-3 shrink-0 text-ember" aria-hidden="true" />
              <span>
                {hasUser ? "Tap the map or drag your pin" : "Tap the map to pin your location"}
              </span>
              <button
                type="button"
                onClick={() => setPickMode(false)}
                className="shrink-0 rounded-full px-1.5 py-0.5 font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setPickMode(true)}
                className="inline-flex items-center gap-1.5 rounded-full font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <MapPin
                  className={cn(
                    "h-3 w-3 shrink-0",
                    isCoarseLocation ? "text-amber-600" : "text-ember",
                  )}
                  aria-hidden="true"
                />
                {manualLocation
                  ? "Pinned location · Move"
                  : isCoarseLocation
                    ? `Approximate (${formatAccuracy(userAccuracy ?? 0)}) · Set exact spot`
                    : hasUser
                      ? "Adjust location"
                      : "Pin my location"}
              </button>
              {manualLocation && onUseGps && (
                <>
                  <span className="h-3 w-px bg-border" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={onUseGps}
                    className="shrink-0 rounded-full px-1.5 py-0.5 font-semibold text-ember hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Use live GPS
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}

      {tileIssue && !tileBannerDismissed && (
        <div
          role="status"
          className="absolute inset-x-3 bottom-3 z-20 flex items-center gap-2 rounded-xl border border-amber-300/60 bg-amber-50/95 px-3 py-2 text-xs text-amber-900 shadow-soft backdrop-blur dark:border-amber-700/60 dark:bg-amber-950/90 dark:text-amber-200"
        >
          <TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            Some map tiles couldn’t load. The store list below still works.
          </span>
          <button
            type="button"
            onClick={() => setTileBannerDismissed(true)}
            aria-label="Dismiss map tile warning"
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-amber-900"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
