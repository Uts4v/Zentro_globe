import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type { PointTransaction } from "../../../shared/types/api.types";
import { transactionsApiRoutes } from "./routes";

export const transactionApi = {
  customerList: async (merchantId: string): Promise<PointTransaction[]> => {
    return djangoFetch<PointTransaction[]>(
      apiUrl(transactionsApiRoutes.customerList(merchantId)),
      {
        headers: authHeaders(),
      },
    );
  },

  merchantList: async (): Promise<PointTransaction[]> => {
    return djangoFetch<PointTransaction[]>(apiUrl(transactionsApiRoutes.merchantList), {
      headers: authHeaders(),
    });
  },
};
