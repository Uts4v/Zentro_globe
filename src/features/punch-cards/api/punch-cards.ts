import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type { MerchantPunchCard, CustomerPunchCard, PunchCardHistory } from "../../../shared/types/api.types";
import { punchCardsApiRoutes } from "./routes";

export const punchCardApi = {
  history: async (params?: {
    event_type?: string;
    card?: string;
    customer?: string;
  }): Promise<PunchCardHistory> => {
    const q = new URLSearchParams();
    if (params?.event_type) q.set("event_type", params.event_type);
    if (params?.card) q.set("card", params.card);
    if (params?.customer) q.set("customer", params.customer);
    const suffix = q.toString() ? `?${q.toString()}` : "";
    return djangoFetch<PunchCardHistory>(
      apiUrl(punchCardsApiRoutes.history(suffix)),
      {
        headers: authHeaders(),
      },
    );
  },
  generateProof: async (
    id: string,
  ): Promise<{
    proof_code: string;
    expires_at: string;
    reward_text: string;
    store_name: string;
    customer_name: string;
  }> => {
    return djangoFetch(apiUrl(punchCardsApiRoutes.generateProof(id)), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify({}),
    });
  },

  confirmProof: async (
    proofCode: string,
  ): Promise<{
    success: boolean;
    customer_name: string;
    reward_text: string;
    order_id: string;
    new_card_started: boolean;
  }> => {
    return djangoFetch(apiUrl(punchCardsApiRoutes.confirmProof), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify({ proof_code: proofCode }),
    });
  },

  merchantList: async (): Promise<MerchantPunchCard[]> => {
    return djangoFetch<MerchantPunchCard[]>(apiUrl(punchCardsApiRoutes.merchantList), {
      headers: authHeaders(),
    });
  },

  merchantCreate: async (data: Partial<MerchantPunchCard>): Promise<MerchantPunchCard> => {
    return djangoFetch<MerchantPunchCard>(apiUrl(punchCardsApiRoutes.merchantCreate), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify(data),
    });
  },

  merchantUpdate: async (
    id: string,
    data: Partial<MerchantPunchCard>,
  ): Promise<MerchantPunchCard> => {
    return djangoFetch<MerchantPunchCard>(apiUrl(punchCardsApiRoutes.merchantUpdate(id)), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(data),
    });
  },

  customerList: async (
    merchantId: string,
  ): Promise<{ active: CustomerPunchCard[]; completed: CustomerPunchCard[] }> => {
    return djangoFetch<{ active: CustomerPunchCard[]; completed: CustomerPunchCard[] }>(
      apiUrl(punchCardsApiRoutes.customerList(merchantId)),
      {
        headers: authHeaders(),
      },
    );
  },

  customerRedeem: async (id: string): Promise<CustomerPunchCard> => {
    return djangoFetch<CustomerPunchCard>(apiUrl(punchCardsApiRoutes.customerRedeem(id)), {
      method: "POST",
      headers: authHeaders(),
    });
  },
};
