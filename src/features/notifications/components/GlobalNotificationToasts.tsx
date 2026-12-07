import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { playMaximize008Sound } from "@/shared/lib/audio";
import { useAuth } from "@/shared/lib/auth";
import { DJANGO_BASE } from "@/shared/lib/django-api-base";
import { setMerchantNotificationSoundEnabled } from "@/shared/lib/notification-sound";
import { registerPushSubscription } from "@/shared/lib/push";
import { getWsToken } from "@/shared/lib/ws";

export function GlobalNotificationToasts() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user) return;

    // Defer WebSocket connection until after page load to avoid blocking initial render
    const connectWebSocket = async (): Promise<WebSocket | undefined> => {
      let token: string;
      try {
        token = await getWsToken();
      } catch {
        // Not authenticated or backend unreachable — retry on next mount.
        return undefined;
      }
      const apiBase = new URL(DJANGO_BASE, window.location.href);
      const wsUrl = new URL("/ws/notifications/", apiBase);
      wsUrl.protocol = apiBase.protocol === "https:" ? "wss:" : "ws:";
      wsUrl.searchParams.set("token", token);
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {};

      ws.onmessage = (event) => {
        try {
          const notif = JSON.parse(event.data);
          const silent = notif.silent === true;
          if (silent) setMerchantNotificationSoundEnabled(false);
          if (!silent) void playMaximize008Sound(0.7);
          toast.success(notif.title, {
            description: notif.message,
            duration: 6000,
          });
          queryClient.invalidateQueries({ queryKey: ["notifications", "list"] });
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        // Notification WebSocket error — will retry on next mount
      };

      ws.onclose = () => {};

      return ws;
    };

    let ws: WebSocket | undefined;
    let cancelled = false;

    const start = async () => {
      const socket = await connectWebSocket();
      if (cancelled) {
        socket?.close();
        return;
      }
      ws = socket;
    };

    if (document.readyState === "complete") {
      void start();
    } else {
      const onLoad = () => {
        void start();
      };
      window.addEventListener("load", onLoad, { once: true });
      return () => {
        cancelled = true;
        window.removeEventListener("load", onLoad);
        ws?.close();
      };
    }

    return () => {
      cancelled = true;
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
