export const merchantManagementApiRoutes = {
  me: "/merchants/me/",
  list: "/merchants/",
  get: (id: string) => `/merchants/${id}/`,
  bySlug: (slug: string) => `/merchants/slug/${slug}/`,
  update: "/merchants/me/update/",
  photos: "/merchants/me/photos/",
  photo: (id: number | string) => `/merchants/me/photos/${id}/`,
  photosReorder: "/merchants/me/photos/reorder/",
} as const;
