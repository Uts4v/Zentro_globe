import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type { TodaySpecial } from "../../../shared/types/api.types";
import { catalogApiRoutes } from "./routes";

export const specialApi = {
  forSlug: async (slug: string): Promise<TodaySpecial[]> => {
    const data = await djangoFetch<TodaySpecial[]>(apiUrl(catalogApiRoutes.forSlug(slug)));
    return data ?? [];
  },

  list: async (): Promise<TodaySpecial[]> => {
    return djangoFetch<TodaySpecial[]>(apiUrl(catalogApiRoutes.merchantSpecials), {
      headers: authHeaders(),
    });
  },

  create: async (input: Partial<TodaySpecial>): Promise<TodaySpecial> => {
    return djangoFetch<TodaySpecial>(apiUrl(catalogApiRoutes.merchantSpecials), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  update: async (id: string, input: Partial<TodaySpecial>): Promise<TodaySpecial> => {
    return djangoFetch<TodaySpecial>(apiUrl(catalogApiRoutes.merchantSpecial(id)), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  delete: async (id: string): Promise<void> => {
    return djangoFetch<void>(apiUrl(catalogApiRoutes.merchantSpecial(id)), {
      method: "DELETE",
      headers: authHeaders(),
    });
  },
};
