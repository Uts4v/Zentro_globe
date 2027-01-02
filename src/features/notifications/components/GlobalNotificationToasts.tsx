import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { playMaximize008Sound } from "@/shared/lib/audio";
import { useAuth } from "@/shared/lib/auth";
import { DJANGO_BASE } from "@/shared/lib/django-api-base";
import { setMerchantNotificationSoundEnabled } from "@/shared/lib/notification-sound";
import { registerPushSubscription } from "@/shared/lib/push";
import {
  emitRealtimeNotification,
  getWsToken,
  setNotificationWsConnected,
} from "@/shared/lib/ws";

export function GlobalNotificationToasts() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user) return;

    let ws: WebSocket | undefined;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let retryAttempt = 0;
    let cancelled = false;

    const scheduleReconnect = () => {
      if (cancelled || reconnectTimer !== null) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      const delay = Math.min(30_000, 1_000 * 2 ** retryAttempt);
      retryAttempt += 1;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        void connectWebSocket();
      }, delay);
    };

    // Defer WebSocket connection until after page load to avoid blocking initial render
    const connectWebSocket = async (): Promise<void> => {
      if (cancelled) return;
      let token: string;
      try {
        token = await getWsToken();
      } catch {
        setNotificationWsConnected(false);
        scheduleReconnect();
        return;
      }
      if (cancelled) return;
      const apiBase = new URL(DJANGO_BASE, window.location.href);
      const wsUrl = new URL("/ws/notifications/", apiBase);
      wsUrl.protocol = apiBase.protocol === "https:" ? "wss:" : "ws:";
      wsUrl.searchParams.set("token", token);
      const socket = new WebSocket(wsUrl);
      ws = socket;

      socket.onopen = () => {
        if (cancelled) {
          socket.close();
          return;
        }
        retryAttempt = 0;
        setNotificationWsConnected(true);
      };

      socket.onmessage = (event) => {
        try {
          const notif = JSON.parse(event.data);
          const silent = notif.silent === true;
          if (silent) setMerchantNotificationSoundEnabled(false);
          if (!silent) void playMaximize008Sound(0.7);
          toast.success(notif.title, {
            description: notif.message,
            duration: 6000,
          });
          if (notif && typeof notif === "object") {
            emitRealtimeNotification(notif as Record<string, unknown>);
          }
          queryClient.invalidateQueries({ queryKey: ["notifications", "list"] });
        } catch {
          // ignore malformed messages
        }
      };

      socket.onerror = () => {};

      socket.onclose = () => {
        if (ws === socket) ws = undefined;
        setNotificationWsConnected(false);
        scheduleReconnect();
      };
    };

    const onOnlineOrVisible = () => {
      if (cancelled || !navigator.onLine) return;
      if (document.visibilityState !== "visible") return;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        retryAttempt = 0;
        if (reconnectTimer !== null) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        void connectWebSocket();
      }
    };

    const onLoad = () => {
      void connectWebSocket();
    };

    if (document.readyState === "complete") {
      void connectWebSocket();
    } else {
      window.addEventListener("load", onLoad, { once: true });
    }
    window.addEventListener("online", onOnlineOrVisible);
    document.addEventListener("visibilitychange", onOnlineOrVisible);

    return () => {
      cancelled = true;
      setNotificationWsConnected(false);
      if (reconnectTimer !== null) clearTimeout(reconnectTimer);
      window.removeEventListener("load", onLoad);
      window.removeEventListener("online", onOnlineOrVisible);
      document.removeEventListener("visibilitychange", onOnlineOrVisible);
      ws?.close();
    };
  }, [user, queryClient]);

  // Subscribe installed-PWA users to Web Push (OS-level notifications).
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      if (!cancelled) void registerPushSubscription(user.id);
    }, 3000); // give the SW a moment to activate
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [user]);

  return null;
}
