import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type { Reward, Redemption } from "../../../shared/types/api.types";
import { rewardApiRoutes } from "./routes";

export const rewardApi = {
  list: async (merchantId?: string): Promise<Reward[]> => {
    const qs = merchantId ? `?merchant=${merchantId}` : "";
    return djangoFetch<Reward[]>(apiUrl(rewardApiRoutes.list(qs)));
  },

  redeem: async (rewardId: string): Promise<Redemption> => {
    return djangoFetch<Redemption>(apiUrl(rewardApiRoutes.redeem(rewardId)), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify({}),
    });
  },
};
