import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type { BrandDashboard, OwnedBrand, PublicBrand } from "@/shared/types/api.types";
import { brandApiRoutes } from "./routes";

export interface BrandInput {
  name: string;
  slug?: string;
  description?: string;
  logo_url?: string;
  banner_url?: string;
  theme_color?: string;
}

export const brandApi = {
  publicBySlug: async (slug: string): Promise<PublicBrand> =>
    djangoFetch<PublicBrand>(apiUrl(brandApiRoutes.publicBySlug(slug))),

  dashboard: async (): Promise<BrandDashboard> =>
    djangoFetch<BrandDashboard>(apiUrl(brandApiRoutes.me), {
      headers: authHeaders(),
    }),

  create: async (input: BrandInput): Promise<BrandDashboard> =>
    djangoFetch<BrandDashboard>(apiUrl(brandApiRoutes.create), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    }),

  update: async (input: Partial<BrandInput>): Promise<BrandDashboard> =>
    djangoFetch<BrandDashboard>(apiUrl(brandApiRoutes.me), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    }),

  remove: async (): Promise<BrandDashboard> =>
    djangoFetch<BrandDashboard>(apiUrl(brandApiRoutes.me), {
      method: "DELETE",
      headers: authHeaders(),
    }),

  inviteBranch: async (merchantSlug: string): Promise<BrandDashboard> =>
    djangoFetch<BrandDashboard>(apiUrl(brandApiRoutes.invites), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify({ merchant_slug: merchantSlug }),
    }),

  cancelInvite: async (id: number | string): Promise<BrandDashboard> =>
    djangoFetch<BrandDashboard>(apiUrl(brandApiRoutes.invite(id)), {
      method: "DELETE",
      headers: authHeaders(),
    }),

  removeBranch: async (id: number | string): Promise<BrandDashboard> =>
    djangoFetch<BrandDashboard>(apiUrl(brandApiRoutes.branch(id)), {
      method: "DELETE",
      headers: authHeaders(),
    }),

  leave: async (): Promise<BrandDashboard> =>
    djangoFetch<BrandDashboard>(apiUrl(brandApiRoutes.leave), {
      method: "POST",
      headers: authHeaders(),
    }),

  acceptInvite: async (id: number | string): Promise<BrandDashboard> =>
    djangoFetch<BrandDashboard>(apiUrl(brandApiRoutes.acceptInvite(id)), {
      method: "POST",
      headers: authHeaders(),
    }),

  declineInvite: async (id: number | string): Promise<BrandDashboard> =>
    djangoFetch<BrandDashboard>(apiUrl(brandApiRoutes.declineInvite(id)), {
      method: "POST",
      headers: authHeaders(),
    }),
};

export type { OwnedBrand };
