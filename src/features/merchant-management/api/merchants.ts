import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type { MerchantProfile } from "../../../shared/types/api.types";
import { merchantManagementApiRoutes } from "./routes";

export const merchantApi = {
  me: async (): Promise<MerchantProfile> => {
    return djangoFetch<MerchantProfile>(apiUrl(merchantManagementApiRoutes.me), {
      headers: authHeaders(),
    });
  },

  list: async (): Promise<MerchantProfile[]> => {
    return djangoFetch<MerchantProfile[]>(apiUrl(merchantManagementApiRoutes.list));
  },

  get: async (id: string): Promise<MerchantProfile> => {
    return djangoFetch<MerchantProfile>(apiUrl(merchantManagementApiRoutes.get(id)));
  },

  bySlug: async (slug: string): Promise<MerchantProfile> => {
    return djangoFetch<MerchantProfile>(apiUrl(merchantManagementApiRoutes.bySlug(encodeURIComponent(slug))));
  },

  update: async (input: Partial<MerchantProfile>): Promise<MerchantProfile> => {
    return djangoFetch<MerchantProfile>(apiUrl(merchantManagementApiRoutes.update), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },
};
