export const brandApiRoutes = {
  publicBySlug: (slug: string) => `/brands/${encodeURIComponent(slug)}/`,
  me: "/brands/me/",
  create: "/brands/",
  leave: "/brands/me/leave/",
  invites: "/brands/me/invites/",
  invite: (id: number | string) => `/brands/me/invites/${id}/`,
  branch: (id: number | string) => `/brands/me/branches/${id}/`,
  acceptInvite: (id: number | string) => `/brands/invites/${id}/accept/`,
  declineInvite: (id: number | string) => `/brands/invites/${id}/decline/`,
} as const;
