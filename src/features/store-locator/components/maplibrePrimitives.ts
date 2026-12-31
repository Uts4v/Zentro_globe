import { createElement, type ComponentProps, type ReactElement } from "react";
import { Layer as MaplibreLayer, Source as MaplibreSource } from "react-map-gl/maplibre";

type DevtoolsSourceProps = { "data-tsd-source"?: string };

function withoutDevtoolsSource<T extends object>(props: T): T {
  if (!("data-tsd-source" in props)) return props;
  const { "data-tsd-source": _dropped, ...rest } = props as T & DevtoolsSourceProps;
  return rest as T;
}

export function Source(props: ComponentProps<typeof MaplibreSource>): ReactElement {
  return createElement(MaplibreSource, withoutDevtoolsSource(props));
}

export function Layer(props: ComponentProps<typeof MaplibreLayer>): ReactElement {
  return createElement(MaplibreLayer, withoutDevtoolsSource(props));
}
