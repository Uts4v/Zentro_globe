// src/features/store-locator/components/LocationPickerMap.tsx
//
// Client-only (MapLibre touches `window` at import). Loaded via dynamic
// import() from LocationPicker.tsx — never import it directly.
import { useCallback, useEffect, useRef } from "react";
import Map, { AttributionControl, Marker, useMap, type MapRef } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { useTheme } from "@/shared/lib/theme";
import { cn } from "@/shared/lib/utils";
import type { LatLng } from "../lib/geo";
import { MAP_STYLES } from "../lib/mapStyles";

export interface LocationPickerMapProps {
  value: LatLng;
  /** Bumped when the value came from outside the map (GPS, pasted coords). */
  focusKey: number;
  onPick: (point: LatLng) => void;
  className?: string;
}

function FocusOnValue({ value, focusKey }: { value: LatLng; focusKey: number }) {
  const maps = useMap();
  const map = maps.current?.getMap();
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    if (!map) return;
    const current = valueRef.current;
    map.jumpTo({
      center: [current.lng, current.lat],
      zoom: Math.max(map.getZoom(), 17),
    });
  }, [focusKey, map]);

  return null;
}

function SyncMapSize() {
  const maps = useMap();
  const map = maps.current?.getMap();

  useEffect(() => {
    if (!map) return;
    const container = map.getContainer();
    let frame = 0;
    const scheduleResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => map.resize());
    };

    scheduleResize();
    const observer = new ResizeObserver(scheduleResize);
    observer.observe(container);
    window.addEventListener("orientationchange", scheduleResize);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("orientationchange", scheduleResize);
    };
  }, [map]);

  return null;
}

export function LocationPickerMap({ value, focusKey, onPick, className }: LocationPickerMapProps) {
  const { resolved } = useTheme();
  const mapRef = useRef<MapRef | null>(null);

  const handleLoad = useCallback(() => {
    requestAnimationFrame(() => {
      mapRef.current
        ?.getMap()
        .getContainer()
        .querySelector(".maplibregl-ctrl-attrib.maplibregl-compact")
        ?.classList.remove("maplibregl-compact-show");
    });
  }, []);

  return (
    <div className={cn("location-picker-map relative isolate z-0 w-full", className)}>
      <Map
        ref={mapRef}
        mapStyle={resolved === "dark" ? MAP_STYLES.dark : MAP_STYLES.light}
        workerUrl={maplibreWorkerUrl}
        initialViewState={{ longitude: value.lng, latitude: value.lat, zoom: 17 }}
        attributionControl={false}
        reuseMaps={false}
        style={{ width: "100%", height: "100%" }}
        onLoad={handleLoad}
        onClick={(event) => onPick({ lat: event.lngLat.lat, lng: event.lngLat.lng })}
        scrollZoom={false}
        dragRotate={false}
        pitchWithRotate={false}
        touchPitch={false}
        minZoom={4}
        maxZoom={19}
        renderWorldCopies={false}
      >
        <AttributionControl compact position="bottom-right" />
        <FocusOnValue value={value} focusKey={focusKey} />
        <SyncMapSize />
        <Marker
          longitude={value.lng}
          latitude={value.lat}
          anchor="bottom"
          draggable
          onDragEnd={(event) => onPick({ lat: event.lngLat.lat, lng: event.lngLat.lng })}
          onClick={(event) => event.originalEvent.stopPropagation()}
        >
          <div
            role="img"
            aria-label="Store location pin"
            className="relative flex h-9 w-9 -rotate-45 cursor-grab items-center justify-center rounded-full rounded-bl-none border-[3px] border-white bg-[#166534] shadow-[0_3px_10px_rgba(0,0,0,0.28)] active:cursor-grabbing"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-white" />
          </div>
        </Marker>
      </Map>
    </div>
  );
}
