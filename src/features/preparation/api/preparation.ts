import { apiUrl, djangoFetch, tokenStore } from "@/shared/lib/django-api-base";
import type {
  ActiveStaffShiftResponse,
  PreparationArea,
  PreparationAreaOrdersResponse,
  PreparationSettings,
  StaffAreaAssignment,
  StaffShift,
} from "../types/preparation.types";
import { preparationApiRoutes } from "./routes";

const headers = () => ({
  Authorization: `Bearer ${tokenStore.getAccess()}`,
  "Content-Type": "application/json",
});

// ── Settings ─────────────────────────────────────────────────────────────────

export const getPreparationSettings = () =>
  djangoFetch<PreparationSettings>(apiUrl(preparationApiRoutes.settings), {
    headers: headers(),
  });

export const updatePreparationSettings = (data: { preparation_routing_enabled: boolean }) =>
  djangoFetch<{ preparation_routing_enabled: boolean }>(apiUrl(preparationApiRoutes.settings), {
    method: "PATCH",
    headers: headers(),
    body: JSON.stringify(data),
  });

// ── Areas ────────────────────────────────────────────────────────────────────

export const listPreparationAreas = () =>
  djangoFetch<PreparationArea[]>(apiUrl(preparationApiRoutes.areas), {
    headers: headers(),
  });

export const createPreparationArea = (data: {
  name: string;
  display_order?: number;
  color?: string;
}) =>
  djangoFetch<PreparationArea>(apiUrl(preparationApiRoutes.areas), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const updatePreparationArea = (
  id: number,
  data: Partial<{
    name: string;
    is_default: boolean;
    is_active: boolean;
    display_order: number;
    color: string;
  }>,
) =>
  djangoFetch<PreparationArea>(apiUrl(preparationApiRoutes.area(id)), {
    method: "PATCH",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const deletePreparationArea = (id: number) =>
  djangoFetch<{ message?: string; deactivated?: boolean }>(
    apiUrl(preparationApiRoutes.area(id)),
    {
      method: "DELETE",
      headers: headers(),
    },
  );

export const setupCafePreset = () =>
  djangoFetch<PreparationArea[]>(apiUrl(preparationApiRoutes.setupCafePreset), {
    method: "POST",
    headers: headers(),
  });

// ── Bulk Assign ──────────────────────────────────────────────────────────────

export const bulkAssignMenuItems = (data: {
  menu_item_ids: number[];
  preparation_area_id: number | null;
  requires_preparation: boolean;
}) =>
  djangoFetch<{ updated: number; area: string | null; requires_preparation: boolean }>(
    apiUrl(preparationApiRoutes.bulkAssignMenuItems),
    {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(data),
    },
  );

// ── Staff Assignment ─────────────────────────────────────────────────────────

export const getStaffPreparationAreas = (workerId: string) =>
  djangoFetch<StaffAreaAssignment[]>(apiUrl(preparationApiRoutes.staffAreas(workerId)), {
    headers: headers(),
  });

export const setStaffPreparationAreas = (workerId: string, areaIds: number[]) =>
  djangoFetch<{ assigned: number }>(apiUrl(preparationApiRoutes.staffAreas(workerId)), {
    method: "PUT",
    headers: headers(),
    body: JSON.stringify({ area_ids: areaIds }),
  });

// ── Area Orders (KDS) ───────────────────────────────────────────────────────

export const getAreaOrders = (
  areaId: number,
  status?: "active" | "ready" | "all",
  workerId?: string,
) => {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (workerId) params.set("worker_id", workerId);
  const qs = params.toString();
  return djangoFetch<PreparationAreaOrdersResponse>(
    apiUrl(preparationApiRoutes.areaOrders(areaId, qs ? `?${qs}` : "")),
    { headers: headers() },
  );
};

// ── Staff Shift (KDS clock-in/out) ───────────────────────────────────────────

export const openStaffShift = (data: {
  worker_id: string;
  area_ids?: number[];
  device_id?: string | null;
}) =>
  djangoFetch<StaffShift>(apiUrl(preparationApiRoutes.openShift), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const closeStaffShift = (shiftId: string, workerId: string) =>
  djangoFetch<StaffShift>(apiUrl(preparationApiRoutes.closeShift), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ shift_id: shiftId, worker_id: workerId }),
  });

export const getActiveStaffShift = (workerId: string) =>
  djangoFetch<ActiveStaffShiftResponse>(apiUrl(preparationApiRoutes.activeShift(workerId)), {
    headers: headers(),
  });

export const listStaffShifts = (status: "active" | "closed" = "active") =>
  djangoFetch<StaffShift[]>(apiUrl(preparationApiRoutes.shifts(status)), { headers: headers() });

// ── Status Actions ───────────────────────────────────────────────────────────

export const preparationAction = (
  areaId: number,
  action: "start" | "ready" | "cancel",
  data: { order_id: number; worker_id?: string; staff_shift_id?: string },
) =>
  djangoFetch<{
    order_id: number;
    area_id: number;
    action: string;
    status: string;
    items_updated: number;
  }>(apiUrl(preparationApiRoutes.areaAction(areaId, action)), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

// ── Menu Items (with preparation fields) ─────────────────────────────────────

export const getMerchantMenuItems = () =>
  djangoFetch<
    Array<{
      id: number;
      name: string;
      category: string;
      price: string;
      emoji: string;
      is_available: boolean;
      preparation_area: number | null;
      requires_preparation: boolean;
    }>
  >(apiUrl(preparationApiRoutes.menuItems), {
    headers: headers(),
  });

export const updateMenuItemPreparation = (
  itemId: number,
  data: {
    preparation_area: number | null;
    requires_preparation: boolean;
  },
) =>
  djangoFetch<{ id: number }>(apiUrl(preparationApiRoutes.menuItem(itemId)), {
    method: "PATCH",
    headers: headers(),
    body: JSON.stringify(data),
  });
