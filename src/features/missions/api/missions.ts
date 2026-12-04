import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type { Mission, MissionView } from "../../../shared/types/api.types";
import { missionsApiRoutes } from "./routes";

export const missionApi = {
  myMissions: async (merchantId?: string): Promise<MissionView[]> => {
    const qs = merchantId ? `?merchant=${merchantId}` : "";
    return djangoFetch<MissionView[]>(apiUrl(missionsApiRoutes.myMissions(qs)), {
      headers: authHeaders(),
    });
  },

  merchantMissions: async (): Promise<Mission[]> => {
    return djangoFetch<Mission[]>(apiUrl(missionsApiRoutes.merchantMissions), {
      headers: authHeaders(),
    });
  },

  create: async (
    input: Omit<Mission, "id" | "merchant_id" | "created_at" | "linked_menu_item_name">,
  ): Promise<Mission> => {
    return djangoFetch<Mission>(apiUrl(missionsApiRoutes.create), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  update: async (id: string, input: Partial<Mission>): Promise<Mission> => {
    return djangoFetch<Mission>(apiUrl(missionsApiRoutes.update(id)), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  delete: async (id: string): Promise<void> => {
    return djangoFetch<void>(apiUrl(missionsApiRoutes.update(id)), {
      method: "DELETE",
      headers: authHeaders(),
    });
  },
};
