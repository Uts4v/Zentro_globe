import {
  Component,
  useCallback,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { MapPinOff, RotateCw } from "lucide-react";
import type { MerchantDiscoveryItem } from "@/shared/types/api.types";
import { cn } from "@/shared/lib/utils";
import type { CafeDiscoveryMapProps } from "./CafeDiscoveryMapInner";

class MapErrorBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

type MapPhase = "checking" | "loading" | "ready" | "unsupported" | "import-error" | "runtime-error";

function MapFallback({
  title,
  message,
  onRetry,
  className,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
  className: string;
}) {
  return (
    <div
      role="alert"
      className={cn(className, "relative grid place-items-center bg-mist/60 p-6 text-center")}
    >
      <div className="max-w-sm">
        <MapPinOff className="mx-auto h-7 w-7 text-muted-foreground" aria-hidden="true" />
        <p className="mt-2 font-display text-lg leading-tight text-foreground">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-ink-contrast px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-ink-contrast/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

export function CafeDiscoveryMap(props: CafeDiscoveryMapProps) {
  const [InnerMap, setInnerMap] = useState<ComponentType<CafeDiscoveryMapProps> | null>(null);
  const [phase, setPhase] = useState<MapPhase>("checking");
  const [attempt, setAttempt] = useState(0);
  const containerClass = props.className ?? "glass rounded-3xl h-[260px] w-full";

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
      setPhase("unsupported");
      return;
    }

    setPhase("loading");
    setInnerMap(null);

    import("./CafeDiscoveryMapInner")
      .then((mod) => {
        if (!active) return;
        setInnerMap(() => mod.CafeDiscoveryMapInner);
        setPhase("ready");
      })
      .catch(() => {
        if (active) setPhase("import-error");
      });

    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setInnerMap(null);
    setPhase("checking");
    setAttempt((value) => value + 1);
  }, []);

  const handleRuntimeError = useCallback(() => {
    setInnerMap(null);
    setPhase("runtime-error");
  }, []);

  if (phase === "unsupported") {
    return (
      <MapFallback
        title="Map unavailable on this device"
        message="This browser can't display the interactive map because WebGL 2 is unavailable. You can still browse the store list below."
        className={containerClass}
      />
    );
  }

  if (phase === "import-error") {
    return (
      <MapFallback
        title="Map couldn't load"
        message="Check your connection and try again. The store list below still works."
        onRetry={retry}
        className={containerClass}
      />
    );
  }

  if (phase === "runtime-error") {
    return (
      <MapFallback
        title="Map stopped working"
        message="The interactive map hit a snag. Try again, or use the store list below."
        onRetry={retry}
        className={containerClass}
      />
    );
  }

  if (!InnerMap) {
    return (
      <div
        role="status"
        aria-label="Loading map"
        className={cn(containerClass, "animate-pulse bg-mist/60")}
      />
    );
  }

  return (
    <MapErrorBoundary key={attempt} onError={handleRuntimeError}>
      <InnerMap {...props} onFatalError={handleRuntimeError} />
    </MapErrorBoundary>
  );
}

export type { MerchantDiscoveryItem };
