// src/features/preparation/screens/PreparationAreaScreen.tsx
import { useState, useEffect, useRef, useCallback } from "react";
import { toast } from "sonner";
import { usePosStore } from "@/features/pos/store";
import { playOrderChime } from "@/shared/lib/audio";
import { DJANGO_BASE } from "@/shared/lib/django-api-base";
import { getWsToken } from "@/shared/lib/ws";
import {
  useAreaOrders,
  usePreparationAreas,
  usePreparationAction,
  useActiveStaffShift,
  useOpenStaffShift,
  useCloseStaffShift,
} from "../hooks/usePreparation";
import { PreparationOrderCard } from "../components/PreparationOrderCard";

interface Props {
  areaId: number;
}

function formatShiftTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function PreparationAreaScreen({ areaId }: Props) {
  const worker = usePosStore((s) => s.currentWorker);
  const device = usePosStore((s) => s.device);
  const { data: areas = [] } = usePreparationAreas();
  const [viewStatus, setViewStatus] = useState<"active" | "ready" | "all">("active");
  const [wsConnected, setWsConnected] = useState(false);

  const { data: activeShiftData } = useActiveStaffShift(worker?.id ?? null);
  const activeShift = activeShiftData?.shift ?? null;

  const { data, isLoading, refetch } = useAreaOrders(areaId, viewStatus, worker?.id, wsConnected);
  const actionMutation = usePreparationAction();
  const openShiftMutation = useOpenStaffShift();
  const closeShiftMutation = useCloseStaffShift();

  const knownOrderIds = useRef(new Set<number>());
  const prevOrderCount = useRef(0);

  // Sound on new orders
  useEffect(() => {
    if (!data) return;
    const currentIds = new Set(data.orders.map((o) => o.id));
    const newOrders = data.orders.filter((o) => !knownOrderIds.current.has(o.id));

    if (knownOrderIds.current.size > 0 && newOrders.length > 0) {
      playOrderChime();
    }

    knownOrderIds.current = currentIds;
    prevOrderCount.current = data.orders.length;
  }, [data]);

  // WebSocket connection (derives wss:// from DJANGO_BASE in production, with auto-reconnect)
  useEffect(() => {
    const merchant = usePosStore.getState().merchant;
    if (!merchant) return;

    const configuredWsBase = import.meta.env.VITE_WS_URL as string | undefined;
    const buildWsUrl = (token: string) => {
      if (configuredWsBase) {
        const url = new URL(`/ws/preparation/${merchant.id}/${areaId}/`, configuredWsBase);
        url.searchParams.set("token", token);
        return url.toString();
      }
      const apiBase = new URL(DJANGO_BASE, window.location.href);
      const url = new URL(`/ws/preparation/${merchant.id}/${areaId}/`, apiBase);
      url.protocol = apiBase.protocol === "https:" ? "wss:" : "ws:";
      url.searchParams.set("token", token);
      return url.toString();
    };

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
        void connect();
      }, delay);
    };

    const connect = async () => {
      if (cancelled) return;
      try {
        const token = await getWsToken();
        if (cancelled) return;
        const socket = new WebSocket(buildWsUrl(token));
        ws = socket;
        socket.onopen = () => {
          if (cancelled) return;
          retryAttempt = 0;
          setWsConnected(true);
          void refetch();
        };
        socket.onmessage = () => {
          void refetch();
        };
        socket.onerror = () => {
          // Fall back to polling (already configured in useAreaOrders)
        };
        socket.onclose = () => {
          if (ws === socket) ws = undefined;
          if (!cancelled) {
            setWsConnected(false);
            scheduleReconnect();
          }
        };
      } catch {
        if (!cancelled) {
          setWsConnected(false);
          scheduleReconnect();
        }
      }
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
        void connect();
      } else {
        void refetch();
      }
    };

    void connect();
    window.addEventListener("online", onOnlineOrVisible);
    document.addEventListener("visibilitychange", onOnlineOrVisible);

    return () => {
      cancelled = true;
      setWsConnected(false);
      if (reconnectTimer !== null) clearTimeout(reconnectTimer);
      window.removeEventListener("online", onOnlineOrVisible);
      document.removeEventListener("visibilitychange", onOnlineOrVisible);
      ws?.close();
    };
  }, [areaId, refetch]);

  const handleOpenShift = useCallback(() => {
    if (!worker) return;
    openShiftMutation.mutate({
      worker_id: worker.id,
      area_ids: [areaId],
      device_id: device?.id ?? null,
    });
  }, [openShiftMutation, worker, areaId, device]);

  const handleCloseShift = useCallback(() => {
    if (!worker || !activeShift) return;
    closeShiftMutation.mutate({ shiftId: activeShift.id, workerId: worker.id });
  }, [closeShiftMutation, worker, activeShift]);

  const handleAction = useCallback(
    (action: "start" | "ready" | "cancel", orderId: number) => {
      actionMutation.mutate(
        {
          areaId,
          action,
          orderId,
          workerId: worker?.id,
          staffShiftId: activeShift?.id,
        },
        {
          onError: (err) => {
            toast.error(err instanceof Error ? err.message : "Action failed. Please try again.");
          },
        },
      );
    },
    [actionMutation, areaId, worker?.id, activeShift?.id],
  );

  const areaName = areas.find((a) => a.id === areaId)?.name ?? "Preparation";
  const orders = data?.orders ?? [];
  const activeCount = data?.active_count ?? 0;

  // KDS staff must clock in before acting
  if (!activeShift && worker) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted px-4">
        <div className="w-full max-w-sm bg-card rounded-2xl border border-border p-6 text-center">
          <div className="text-4xl mb-3">🕐</div>
          <h2 className="text-lg font-bold text-foreground">Open your shift</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {worker.display_name}, you&apos;re about to cover{" "}
            <span className="font-semibold text-foreground">{areaName}</span>. Multiple staff can be
            on shift at the same time — Ramesh on Bar, Sita on Kitchen, etc.
          </p>
          <button
            onClick={handleOpenShift}
            disabled={openShiftMutation.isPending}
            className="mt-5 w-full py-3 bg-green-600 text-white rounded-lg text-sm font-bold hover:bg-green-700 disabled:opacity-50"
          >
            {openShiftMutation.isPending ? "Opening..." : "Open Shift"}
          </button>
          <p className="mt-3 text-xs text-muted-foreground">
            Opening a staff shift does not open a cash drawer.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted">
      {/* Header */}
      <div className="bg-card border-b border-border px-4 py-3 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold uppercase tracking-wide">{areaName}</h1>
            <div className="numeric text-sm text-muted-foreground">
              {activeCount} active order{activeCount !== 1 ? "s" : ""}
              {worker && <span className="ml-2">· {worker.display_name}</span>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {activeShift && (
              <div className="flex items-center gap-2 rounded-lg bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                Shift since {formatShiftTime(activeShift.opened_at)}
                <button
                  onClick={handleCloseShift}
                  disabled={closeShiftMutation.isPending}
                  className="ml-1 text-success underline hover:opacity-80 disabled:opacity-50"
                >
                  Close
                </button>
              </div>
            )}
            {!activeShift && <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />}
            <span className="text-xs text-muted-foreground">
              {activeShift ? "Online" : "No shift"}
            </span>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center gap-1 mt-3">
          {(["active", "ready", "all"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setViewStatus(tab)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium ${
                viewStatus === tab
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-foreground hover:bg-secondary"
              }`}
            >
              {tab === "active" ? "Active" : tab === "ready" ? "Ready" : "All"}
              {tab === "active" && activeCount > 0 && (
                <span className="numeric ml-1 bg-card text-foreground text-xs px-1.5 rounded-full">
                  {activeCount}
                </span>
              )}
            </button>
          ))}
          <button
            onClick={() => refetch()}
            aria-label="Refresh list"
            className="flex h-10 min-w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
          >
            ↻
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        {isLoading && orders.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">Loading orders...</div>
        ) : orders.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-4xl mb-3">✨</div>
            <div className="text-lg font-medium text-foreground">{areaName} is clear</div>
            <div className="text-sm text-muted-foreground mt-1">
              New orders will appear here automatically.
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {orders.map((order) => (
              <PreparationOrderCard
                key={order.id}
                order={order}
                areaId={areaId}
                onAction={handleAction}
                isPending={actionMutation.isPending}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
