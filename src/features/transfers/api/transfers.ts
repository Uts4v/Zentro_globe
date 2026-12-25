import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type { PointTransaction, TransferResponse } from "../../../shared/types/api.types";
import { transfersApiRoutes } from "./routes";

export const transferApi = {
  create: async (payload: {
    receiver_transfer_code: string;
    merchant_id: number;
    amount: number;
    description?: string;
  }): Promise<TransferResponse> => {
    return djangoFetch<TransferResponse>(apiUrl(transfersApiRoutes.create), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify(payload),
    });
  },

  customerList: async (merchantId?: string): Promise<PointTransaction[]> => {
    const qs = merchantId ? `?merchant=${merchantId}` : "";
    return djangoFetch<PointTransaction[]>(apiUrl(transfersApiRoutes.customerList(qs)), {
      headers: authHeaders(),
    });
  },

  merchantList: async (): Promise<PointTransaction[]> => {
    return djangoFetch<PointTransaction[]>(apiUrl(transfersApiRoutes.merchantList), {
      headers: authHeaders(),
    });
  },
};
