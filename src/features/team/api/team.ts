// Team: employees, roles & permissions, staff mode, and table areas.
import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type { MerchantTable } from "../../../shared/types/api.types";
import { teamApiRoutes } from "./routes";

export interface TableArea {
  id: number;
  name: string;
  display_order: number;
  is_active: boolean;
  table_count: number;
  tables: MerchantTable[];
}

export interface BulkTables {
  table_count: number;
  prefix: string;
  start_number: number;
  seats: number;
}

export interface PermissionGroup {
  key: string;
  label: string;
  permissions: { code: string; label: string; hint: string }[];
}

export interface StaffRole {
  id: number;
  name: string;
  description: string;
  is_system: boolean;
  is_admin: boolean;
  is_active: boolean;
  permissions: string[];
  permission_count: number;
  employee_count: number;
}

export interface Employee {
  id: string;
  display_name: string;
  staff_code?: string;
  phone?: string;
  email?: string;
  /** Plain PIN, returned by the team endpoints so the merchant page can show it. */
  pin?: string;
  role: string;
  is_active: boolean;
  is_deleted?: boolean;
  staff_role: number | null;
  role_name: string;
  permissions: string[];
  area_ids: number[];
}

export interface Access {
  mode: "admin" | "staff";
  worker: { id: string; name: string } | null;
  role: { id?: number; name: string; is_admin: boolean };
  permissions: string[];
  /** Dining areas the employee works in; null = all areas. */
  area_ids: number[] | null;
  staff_mode_available: boolean;
  business_name: string;
}

export interface StaffPickerWorker {
  id: string;
  name: string;
  staff_code?: string;
  role_name: string;
  can_unlock: boolean;
}

const get = <T>(path: string) => djangoFetch<T>(apiUrl(path), { headers: authHeaders() });
const send = <T>(path: string, method: string, body?: unknown) =>
  djangoFetch<T>(apiUrl(path), {
    method,
    headers: authHeaders(true),
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export const areaApi = {
  list: () => get<{ areas: TableArea[]; unassigned: MerchantTable[] }>(teamApiRoutes.tableAreas),
  create: (name: string, bulk?: Partial<BulkTables>) =>
    send<TableArea>(teamApiRoutes.tableAreas, "POST", { name, ...bulk }),
  update: (id: number, patch: Partial<Pick<TableArea, "name" | "display_order" | "is_active">>) =>
    send<TableArea>(teamApiRoutes.tableArea(id), "PATCH", patch),
  remove: (id: number) => send<void>(teamApiRoutes.tableArea(id), "DELETE"),
  addTables: (id: number, bulk: BulkTables) =>
    send<MerchantTable[]>(teamApiRoutes.tableAreaTables(id), "POST", bulk),
  reorder: (order: number[]) =>
    send<{ ok: boolean }>(teamApiRoutes.reorderTableAreas, "POST", { order }),
};

export const teamApi = {
  me: () => get<Access>(teamApiRoutes.me),
  staffWorkers: () => get<StaffPickerWorker[]>(teamApiRoutes.staffWorkers),
  startStaffSession: (
    payloadOrWorkerId: string | { worker_id?: string; staff_code?: string; pin: string },
    pin?: string,
  ) => {
    const payload =
      typeof payloadOrWorkerId === "string"
        ? { worker_id: payloadOrWorkerId, pin: pin || "" }
        : payloadOrWorkerId;
    return send<Access & { token: string }>(teamApiRoutes.startStaffSession, "POST", payload);
  },
  endStaffSession: (payload: { password?: string; worker_id?: string; pin?: string }) =>
    send<{ ok: boolean }>(teamApiRoutes.endStaffSession, "POST", payload),

  roles: () => get<{ roles: StaffRole[]; permission_groups: PermissionGroup[] }>(teamApiRoutes.roles),
  createRole: (payload: {
    name: string;
    description?: string;
    clone_from?: number;
    permissions?: string[];
  }) => send<StaffRole>(teamApiRoutes.roles, "POST", payload),
  updateRole: (
    id: number,
    payload: { name?: string; description?: string; permissions?: string[] },
  ) => send<StaffRole>(teamApiRoutes.role(id), "PATCH", payload),
  deleteRole: (id: number) => send<void>(teamApiRoutes.role(id), "DELETE"),

  employees: () => get<Employee[]>(teamApiRoutes.employees),
  createEmployee: (payload: {
    display_name: string;
    pin: string;
    staff_code?: string;
    phone?: string;
    email?: string;
    staff_role?: number;
    area_ids?: number[];
    is_active?: boolean;
    permissions?: string[];
  }) => send<Employee>(teamApiRoutes.employees, "POST", payload),
  updateEmployee: (
    id: string,
    payload: Partial<{
      display_name: string;
      pin: string;
      staff_code: string;
      phone: string;
      email: string;
      staff_role: number;
      area_ids: number[];
      is_active: boolean;
      permissions: string[];
    }>,
  ) => send<Employee>(teamApiRoutes.employee(id), "PATCH", payload),
  deleteEmployee: (id: string) => send<void>(teamApiRoutes.employee(id), "DELETE"),
};
