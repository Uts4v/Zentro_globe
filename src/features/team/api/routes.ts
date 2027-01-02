export const teamApiRoutes = {
  tableAreas: "/merchants/table-areas/",
  tableArea: (id: number) => `/merchants/table-areas/${id}/`,
  tableAreaTables: (id: number) => `/merchants/table-areas/${id}/tables/`,
  reorderTableAreas: "/merchants/table-areas/reorder/",
  me: "/pos/staff/me/",
  staffWorkers: "/pos/staff/workers/",
  startStaffSession: "/pos/staff/session/",
  endStaffSession: "/pos/staff/session/end/",
  roles: "/pos/roles/",
  role: (id: number) => `/pos/roles/${id}/`,
  employees: "/pos/workers/team/",
  employee: (id: string) => `/pos/workers/team/${id}/`,
} as const;
