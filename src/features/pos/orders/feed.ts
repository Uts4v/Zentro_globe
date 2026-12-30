/**
 * The single source of live order data for the POS terminal.
 *
 * One 5s poll feeds both the Incoming Orders panel and the voice announcer, so
 * there is no second request loop competing with the first. It uses the paged
 * order endpoint because that path already prefetches `kots` and item options —
 * exactly the data an announcement needs — without an extra backend round-trip.
 *
 * The feed owns the "first load" rule: whatever is already on the server when a
 * terminal starts is remembered silently, and only orders/KOTs that appear
 * afterwards are emitted as events.
 */

import { posListOrdersPaged, type PosOrder } from "../api";
import { cachedServerOrders } from "../offline/db";
import { isPosRealtimeConnected, subscribePosRealtime, subscribePosRealtimeStatus } from "../realtime";
import { usePosStore } from "../store";
import { orderEventFromKot, orderEventFromOrder, orderKots } from "../voice/normalize";
import type { OrderEvent } from "../voice/types";

// Live updates arrive immediately via /ws/pos/<merchant_id>/ (`order.changed`).
// Polling acts as a lightweight safety net: 45s while WS is healthy, 10s while
// WS is disconnected, and exponential backoff up to 60s on consecutive errors.
const WS_CONNECTED_FALLBACK_MS = 45_000;
const WS_DISCONNECTED_POLL_MS = 10_000;
const ERROR_BACKOFF_MAX_MS = 60_000;
const REALTIME_DEBOUNCE_MS = 250;
const PAGE_SIZE = 30;
/** Cap on remembered ids so a very long shift cannot grow memory without bound. */
const SEEN_LIMIT = 800;

export type PosOrderListener = (events: OrderEvent[]) => void;

let timer: ReturnType<typeof setTimeout> | null = null;
let realtimeDebounce: ReturnType<typeof setTimeout> | null = null;
let unsubscribeRealtime: (() => void) | null = null;
let unsubscribeRealtimeStatus: (() => void) | null = null;
let listenersAttached = false;
let inFlight = false;
let firstLoadDone = false;
let consecutiveFailures = 0;
const listeners = new Set<PosOrderListener>();
const seenOrders = new Set<string>();
const seenKots = new Set<string>();

function nextPollDelayMs(): number {
  const base = isPosRealtimeConnected() ? WS_CONNECTED_FALLBACK_MS : WS_DISCONNECTED_POLL_MS;
  if (consecutiveFailures === 0) return base;
  return Math.min(ERROR_BACKOFF_MAX_MS, WS_DISCONNECTED_POLL_MS * 2 ** (consecutiveFailures - 1));
}

function clearPollTimer(): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}

function scheduleNextPoll(): void {
  clearPollTimer();
  if (listeners.size === 0) return;
  timer = setTimeout(() => {
    timer = null;
    if (listeners.size === 0) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") {
      // Tab is hidden — skip the network request; visibilitychange triggers an immediate resync.
      scheduleNextPoll();
      return;
    }
    void poll();
  }, nextPollDelayMs());
}

function scheduleRealtimePoll(): void {
  if (realtimeDebounce !== null) clearTimeout(realtimeDebounce);
  realtimeDebounce = setTimeout(() => {
    realtimeDebounce = null;
    if (listeners.size > 0) void poll();
  }, REALTIME_DEBOUNCE_MS);
}

function handleVisibilityOrOnline(): void {
  if (listeners.size === 0) return;
  if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  consecutiveFailures = 0;
  void poll();
}

function trim(set: Set<string>): void {
  if (set.size <= SEEN_LIMIT) return;
  const keep = Array.from(set).slice(set.size - SEEN_LIMIT);
  set.clear();
  for (const key of keep) set.add(key);
}

function kotUuid(order: PosOrder, kot: ReturnType<typeof orderKots>[number]): string {
  return kot.uuid || `kot:${kot.kot_number}`;
}

function isIncoming(order: PosOrder): boolean {
  return (
    ["customer_app", "table_qr"].includes(order.source) &&
    ["pending", "confirmed"].includes(order.status)
  );
}

function remember(order: PosOrder): void {
  seenOrders.add(order.uuid);
  for (const kot of orderKots(order)) seenKots.add(kot.uuid || `kot:${kot.kot_number}`);
}

async function poll(): Promise<void> {
  if (inFlight) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    scheduleNextPoll();
    return;
  }
  inFlight = true;
  try {
    const page = await posListOrdersPaged(1, PAGE_SIZE);
    consecutiveFailures = 0;
    const results = page.results ?? [];

    // Keep the offline copy current even if nobody opens the Orders screen.
    cachedServerOrders.save(results);
    usePosStore.getState().setIncomingOrders(results.filter(isIncoming));

    if (!firstLoadDone) {
      // Never read out the backlog a terminal discovers on its first poll.
      results.forEach(remember);
      firstLoadDone = true;
      return;
    }

    const events: OrderEvent[] = [];
    for (const order of results) {
      const kots = orderKots(order);
      if (!seenOrders.has(order.uuid)) {
        seenOrders.add(order.uuid);
        if (isIncoming(order)) events.push(orderEventFromOrder(order));
      } else {
        for (const kot of kots) {
          if (seenKots.has(kotUuid(order, kot))) continue;
          events.push(orderEventFromKot(order, kot));
        }
      }
      for (const kot of kots) seenKots.add(kotUuid(order, kot));
    }

    trim(seenOrders);
    trim(seenKots);

    for (const listener of listeners) {
      try {
        listener(events);
      } catch {
        // A misbehaving listener must never stop the feed.
      }
    }
  } catch {
    // Offline or server error — back off exponentially to avoid retry storms.
    consecutiveFailures = Math.min(consecutiveFailures + 1, 6);
  } finally {
    inFlight = false;
    scheduleNextPoll();
  }
}

/** Subscribe to new order/KOT events. Starts realtime + fallback loop on first subscriber. */
export function subscribePosOrderFeed(listener: PosOrderListener): () => void {
  const wasEmpty = listeners.size === 0;
  listeners.add(listener);
  if (wasEmpty) {
    consecutiveFailures = 0;
    unsubscribeRealtime = subscribePosRealtime((event) => {
      if (event.event === "order.changed") scheduleRealtimePoll();
    });
    unsubscribeRealtimeStatus = subscribePosRealtimeStatus((connected) => {
      // Resync immediately on socket (re)connect, or tighten fallback interval on drop.
      if (connected) {
        consecutiveFailures = 0;
        scheduleRealtimePoll();
      } else {
        scheduleNextPoll();
      }
    });
    if (!listenersAttached && typeof window !== "undefined") {
      window.addEventListener("online", handleVisibilityOrOnline);
      document.addEventListener("visibilitychange", handleVisibilityOrOnline);
      listenersAttached = true;
    }
    void poll();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearPollTimer();
      if (realtimeDebounce !== null) {
        clearTimeout(realtimeDebounce);
        realtimeDebounce = null;
      }
      unsubscribeRealtime?.();
      unsubscribeRealtime = null;
      unsubscribeRealtimeStatus?.();
      unsubscribeRealtimeStatus = null;
      if (listenersAttached && typeof window !== "undefined") {
        window.removeEventListener("online", handleVisibilityOrOnline);
        document.removeEventListener("visibilitychange", handleVisibilityOrOnline);
        listenersAttached = false;
      }
    }
  };
}

/** Force an immediate poll (the panel's refresh button). Resolves when done. */
export function refreshPosOrderFeed(): Promise<void> {
  return poll();
}
