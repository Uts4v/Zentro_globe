import { useCallback, useEffect, useRef, useState } from "react";

import { posListTableStatuses, type PosTableStatus } from "../api";
import { isPosRealtimeConnected, subscribePosRealtime, subscribePosRealtimeStatus } from "../realtime";

const WS_CONNECTED_FALLBACK_MS = 45_000;
const WS_DISCONNECTED_POLL_MS = 15_000;
const REALTIME_DEBOUNCE_MS = 300;

export interface LiveTableStatuses {
  statuses: PosTableStatus[];
  loading: boolean;
  error: string | null;
  refresh: (silent?: boolean) => Promise<void>;
}

/**
 * Live table availability for screens that show occupancy. Polling is the
 * fallback; a table move broadcasts `order.changed`, which refreshes within
 * the debounce window so the table picker does not wait for the next poll.
 */
export function useLiveTableStatuses(): LiveTableStatuses {
  const [statuses, setStatuses] = useState<PosTableStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const load = useCallback(async (silent = false) => {
    if (inFlight.current) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setLoading(false);
      return;
    }

    inFlight.current = true;
    if (!silent) setLoading(true);
    try {
      const data = await posListTableStatuses();
      setStatuses(data.tables);
      setError(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error && err.message ? err.message : "Could not load table availability.",
      );
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const schedule = () => {
      if (timer !== null) clearTimeout(timer);
      if (cancelled) return;
      const delay = isPosRealtimeConnected() ? WS_CONNECTED_FALLBACK_MS : WS_DISCONNECTED_POLL_MS;
      timer = setTimeout(() => {
        timer = null;
        if (cancelled) return;
        if (navigator.onLine && document.visibilityState === "visible") {
          void load(true).finally(schedule);
        } else {
          schedule();
        }
      }, delay);
    };

    void load(false).finally(schedule);

    const onOnline = () => void load(true);
    const onVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void load(true);
    };
    const unsubscribeStatus = subscribePosRealtimeStatus((connected) => {
      if (connected && document.visibilityState === "visible" && navigator.onLine) {
        void load(true);
      }
      schedule();
    });

    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      if (timer !== null) clearTimeout(timer);
      unsubscribeStatus();
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribePosRealtime((event) => {
      if (event.event !== "order.changed") return;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        void load(true);
      }, REALTIME_DEBOUNCE_MS);
    });

    return () => {
      if (timer !== null) clearTimeout(timer);
      unsubscribe();
    };
  }, [load]);

  return { statuses, loading, error, refresh: load };
}
