import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type { MerchantPhoto, MerchantProfile } from "../../../shared/types/api.types";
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
    return djangoFetch<MerchantProfile>(
      apiUrl(merchantManagementApiRoutes.bySlug(encodeURIComponent(slug))),
    );
  },

  update: async (input: Partial<MerchantProfile>): Promise<MerchantProfile> => {
    return djangoFetch<MerchantProfile>(apiUrl(merchantManagementApiRoutes.update), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  photos: async (): Promise<MerchantPhoto[]> => {
    return djangoFetch<MerchantPhoto[]>(apiUrl(merchantManagementApiRoutes.photos), {
      headers: authHeaders(),
    });
  },

  addPhoto: async (input: { image_url: string; caption?: string }): Promise<MerchantPhoto> => {
    return djangoFetch<MerchantPhoto>(apiUrl(merchantManagementApiRoutes.photos), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  updatePhoto: async (
    id: number,
    input: { caption?: string; image_url?: string },
  ): Promise<MerchantPhoto> => {
    return djangoFetch<MerchantPhoto>(apiUrl(merchantManagementApiRoutes.photo(id)), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  removePhoto: async (id: number): Promise<void> => {
    return djangoFetch<void>(apiUrl(merchantManagementApiRoutes.photo(id)), {
      method: "DELETE",
      headers: authHeaders(),
    });
  },

  reorderPhotos: async (ids: number[]): Promise<MerchantPhoto[]> => {
    return djangoFetch<MerchantPhoto[]>(apiUrl(merchantManagementApiRoutes.photosReorder), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify({ ids }),
    });
  },
};
