import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import { loyaltyEngineApiRoutes } from "./routes";

export const leaderboardApi = {
  get: async (merchantId?: string, limit = 10) => {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (merchantId) qs.set("merchant", merchantId);
    return djangoFetch<any[]>(apiUrl(loyaltyEngineApiRoutes.leaderboard(qs)), {
      headers: authHeaders(),
    });
  },
};
