export const merchantManagementApiRoutes = {
  me: "/merchants/me/",
  list: "/merchants/",
  get: (id: string) => `/merchants/${id}/`,
  bySlug: (slug: string) => `/merchants/slug/${slug}/`,
  update: "/merchants/me/update/",
} as const;
