export const tablesApiRoutes = {
  tables: "/merchants/tables/",
  table: (id: number) => `/merchants/tables/${id}/`,
  deleteTable: (id: number) => `/merchants/tables/${id}/delete/`,
  generate: "/merchants/tables/generate/",
  regenerateQR: (id: number) => `/merchants/tables/${id}/regenerate-qr/`,
  resolveBySlug: (slug: string, token: string) => `/merchants/public/${slug}/tables/${token}/`,
  resolveByToken: (token: string) => `/merchants/public/tables/${token}/`,
} as const;
