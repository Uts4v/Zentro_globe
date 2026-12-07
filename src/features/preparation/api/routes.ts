export const preparationApiRoutes = {
  settings: "/orders/preparation-settings/",
  areas: "/orders/preparation-areas/",
  area: (id: number) => `/orders/preparation-areas/${id}/`,
  setupCafePreset: "/orders/preparation-areas/setup-cafe/",
  bulkAssignMenuItems: "/orders/preparation-areas/bulk-assign/",
  staffAreas: (workerId: string) => `/orders/staff/${workerId}/preparation-areas/`,
  areaOrders: (areaId: number, queryString: string) =>
    `/orders/preparation-areas/${areaId}/orders/${queryString}`,
  openShift: "/pos/staff-shift/open/",
  closeShift: "/pos/staff-shift/close/",
  activeShift: (workerId: string) => `/pos/staff-shift/active/?worker_id=${workerId}`,
  shifts: (status: string) => `/pos/staff-shifts/?status=${status}`,
  areaAction: (areaId: number, action: string) =>
    `/orders/preparation-areas/${areaId}/action/${action}/`,
  menuItems: "/merchants/menu-items/my-items/",
  menuItem: (itemId: number) => `/merchants/menu-items/${itemId}/`,
} as const;
