/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from "workbox-precaching";
import { registerRoute, setCatchHandler } from "workbox-routing";
import { CacheFirst, NetworkFirst, StaleWhileRevalidate } from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";
import { clientsClaim } from "workbox-core";
import { NAVIGATION_CACHE, STATIC_CACHE } from "./features/pwa/cache-names";

declare let self: ServiceWorkerGlobalScope;

const IMAGES_CACHE = "zentro-images-v2";
const AUDIO_CACHE = "zentro-audio-v2";
const FONTS_CACHE = "zentro-fonts-v2";
const RUNTIME_CACHES = [STATIC_CACHE, NAVIGATION_CACHE, IMAGES_CACHE, AUDIO_CACHE, FONTS_CACHE];

// Never let a partial/redirected/uncacheable response reject Cache.put().
// This is what prevented old workers from storing navigations and assets.
const cacheableResponses = {
  cacheWillUpdate: async ({ response }: { response?: Response }) => {
    if (!response) return null;
    if (response.status === 206) return null;
    if (response.status === 200) {
      if (response.redirected) return null;
      const vary = response.headers.get("vary");
      if (vary?.trim() === "*") return null;
      return response;
    }
    if (response.type === "opaque" && response.status === 0) return response;
    return null;
  },
};

// ── Precache build assets ─────────────────────────────────────────────────────
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// ── Remove caches from older worker versions ────────────────────────────────
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("zentro-") && !RUNTIME_CACHES.includes(name))
            .map((name) => caches.delete(name)),
        ),
      ),
  );
});

// ── Claim clients ─────────────────────────────────────────────────────────────
// Deliberately NOT calling skipWaiting() here.
//
// A till is open all day and mid-service when a deploy lands. Taking over
// immediately reloaded every open POS terminal at once, losing the cart on
// screen. Instead a new worker waits, the page is told an update is ready
// (`updatefound` in PwaProvider), and the swap happens only when the user
// accepts — PwaProvider.applyUpdate() posts SKIP_WAITING below.
clientsClaim();

// ── Cache-first: static assets ────────────────────────────────────────────────
registerRoute(
  ({ request }) =>
    request.destination === "style" ||
    request.destination === "script" ||
    request.destination === "worker",
  new CacheFirst({
    cacheName: STATIC_CACHE,
    plugins: [
      cacheableResponses,
      // The build has a few hundred chunks. A smaller limit evicts the POS's
      // own scripts once other pages have been used, and then the POS cannot
      // be reopened offline.
      new ExpirationPlugin({
        maxEntries: 500,
        maxAgeSeconds: 60 * 60 * 24 * 30,
        purgeOnQuotaError: true,
      }),
    ],
  }),
);

// ── Cache-first: images ───────────────────────────────────────────────────────
registerRoute(
  ({ request }) => request.destination === "image",
  new CacheFirst({
    cacheName: IMAGES_CACHE,
    plugins: [
      cacheableResponses,
      new ExpirationPlugin({
        maxEntries: 80,
        maxAgeSeconds: 60 * 60 * 24 * 30,
        purgeOnQuotaError: true,
      }),
    ],
  }),
);

// ── Cache-first: notification sounds ──────────────────────────────────────────
// POS alerts must fire instantly (and keep working offline), so the mp3s are
// cached on first load instead of being bundled into the precache manifest.
registerRoute(
  ({ request, url }) => request.destination === "audio" || url.pathname.startsWith("/sounds/"),
  new CacheFirst({
    cacheName: AUDIO_CACHE,
    plugins: [
      cacheableResponses,
      new ExpirationPlugin({
        maxEntries: 8,
        maxAgeSeconds: 60 * 60 * 24 * 365,
        purgeOnQuotaError: true,
      }),
    ],
  }),
);

// ── Cache-first: Google Fonts ───────────────────────────  ──────────────────────
registerRoute(
  ({ url }) =>
    url.origin === "https://fonts.googleapis.com" || url.origin === "https://fonts.gstatic.com",
  new CacheFirst({
    cacheName: FONTS_CACHE,
    plugins: [
      cacheableResponses,
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
        purgeOnQuotaError: true,
      }),
    ],
  }),
);

// Merchant/customer API responses are intentionally NOT cached by the worker.
// React Query owns their caching; this also guarantees private endpoints
// (including every /api/loyalty/merchant/* authenticated route) never leak
// across accounts or get served stale by a service worker.

// ── NEVER cache private routes ────────────────────────────────────────────────
// JWT tokens, wallet balances, transactions, orders, transfers, auth endpoints
// are explicitly excluded from all caching strategies above by route matching.

// ── Navigation fallback → offline page ────────────────────────────────────────
registerRoute(
  ({ request }) => request.mode === "navigate",
  new NetworkFirst({
    cacheName: NAVIGATION_CACHE,
    networkTimeoutSeconds: 3,
    plugins: [
      cacheableResponses,
      new ExpirationPlugin({
        maxEntries: 20,
        maxAgeSeconds: 60 * 60 * 24 * 7,
        purgeOnQuotaError: true,
      }),
    ],
  }),
);

// Graceful fallback for navigation requests when network and cache both miss
setCatchHandler(async ({ request }) => {
  if (request.mode === "navigate") {
    const navCache = await caches.open(NAVIGATION_CACHE);
    const requestUrl = new URL(request.url);
    if (/^\/pos(?:\/|$)/.test(requestUrl.pathname)) {
      const posUrl = new URL("/pos", self.location.origin).href;
      const posMatch =
        (await navCache.match(posUrl)) ||
        (await navCache.match(new URL("/pos/orders", self.location.origin).href));
      if (posMatch) return posMatch;
    }
    const rootMatch = await navCache.match(new URL("/", self.location.origin).href);
    if (rootMatch) return rootMatch;

    // Self-contained offline HTML page so Safari never shows the fatal 'no-response' error
    return new Response(
      `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Offline · Zentro</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0c0d0e; color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; text-align: center; padding: 24px; box-sizing: border-box; }
    .card { max-width: 360px; padding: 32px 24px; border-radius: 24px; background: #16181a; border: 1px solid #282a2d; box-shadow: 0 12px 30px rgba(0,0,0,0.5); }
    h1 { font-size: 1.5rem; margin: 0 0 10px; color: #FA6A4A; }
    p { color: #9da3ae; font-size: 0.95rem; line-height: 1.5; margin: 0 0 24px; }
    button { background: #FA6A4A; color: #fff; border: none; padding: 12px 28px; border-radius: 999px; font-weight: 600; font-size: 0.9rem; cursor: pointer; transition: opacity 0.2s; }
    button:hover { opacity: 0.9; }
  </style>
</head>
<body>
  <div class="card">
    <h1>You're Offline</h1>
    <p>Connection lost or server is taking a moment to respond. Reconnect to Wi-Fi and tap reload.</p>
    <button onclick="window.location.reload()">Reload Page</button>
  </div>
</body>
</html>`,
      {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      },
    );
  }
  return Response.error();
});

// ── Push events ───────────────────────────────────────────────────────────────
self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload: {
    title: string;
    body: string;
    icon?: string;
    badge?: string;
    url?: string;
    data?: unknown;
    silent?: boolean;
  };

  try {
    payload = event.data.json();
  } catch {
    payload = { title: "Zentro", body: event.data.text() };
  }

  const silent = payload.silent === true;
  const options: NotificationOptions & {
    vibrate?: number[];
    renotify?: boolean;
    silent?: boolean;
  } = {
    body: payload.body,
    icon: payload.icon || "/icons/pwa-192x192.png",
    badge: payload.badge || "/icons/pwa-192x192.png",
    data: payload.data || { url: payload.url || "/" },
    vibrate: silent ? [] : [100, 50, 100],
    silent,
    tag: "zentro-notification",
    renotify: true,
  };

  event.waitUntil(self.registration.showNotification(payload.title || "Zentro", options));
});

// ── Notification click events ─────────────────────────────────────────────────
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl = event.notification.data?.url || "/";
  const query = targetUrl.includes("?") ? targetUrl : `${targetUrl}?source=notification`;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      // Focus existing window if open
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(query);
          return client.focus();
        }
      }
      // Open new window
      return self.clients.openWindow(query);
    }),
  );
});

// ── Service worker update ─────────────────────────────────────────────────────
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
