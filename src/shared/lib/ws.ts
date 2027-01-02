// WebSocket connection helper.
//
// WebSocket URLs appear in logs, proxies and monitoring tools, so we must
// never put a long-lived access token in the query string. Instead we fetch a
// short-lived (60s) WS-only JWT from /api/auth/ws-token/ and use that in the
// URL. The backend rejects long-lived access tokens in WS URLs.

import { apiUrl, tokenStore } from "./django-api-base";

export async function getWsToken(): Promise<string> {
  const access = tokenStore.getAccess();
  if (!access) throw new Error("Not authenticated");
  const res = await fetch(apiUrl("/auth/ws-token/"), {
    headers: { Authorization: `Bearer ${access}` },
  });
  if (!res.ok) throw new Error(`ws-token request failed: ${res.status}`);
  const data = (await res.json()) as { token?: string };
  if (!data.token) throw new Error("ws-token response missing token");
  return data.token;
}

type NotificationListener = (payload: Record<string, unknown>) => void;
type WsStatusListener = (connected: boolean) => void;

const notificationListeners = new Set<NotificationListener>();
const notificationWsStatusListeners = new Set<WsStatusListener>();
let notificationWsConnected = false;

export function emitRealtimeNotification(payload: Record<string, unknown>): void {
  for (const listener of notificationListeners) {
    try {
      listener(payload);
    } catch {
      continue;
    }
  }
}

export function subscribeRealtimeNotifications(listener: NotificationListener): () => void {
  notificationListeners.add(listener);
  return () => {
    notificationListeners.delete(listener);
  };
}

export function setNotificationWsConnected(connected: boolean): void {
  if (notificationWsConnected === connected) return;
  notificationWsConnected = connected;
  for (const listener of notificationWsStatusListeners) {
    try {
      listener(connected);
    } catch {
      continue;
    }
  }
}

export function isNotificationWsConnected(): boolean {
  return notificationWsConnected;
}

export function subscribeNotificationWsStatus(listener: WsStatusListener): () => void {
  notificationWsStatusListeners.add(listener);
  return () => {
    notificationWsStatusListeners.delete(listener);
  };
}
