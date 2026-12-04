import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type {
  MembershipCardDesign,
  MembershipCard,
  MembershipQrToken,
  MembershipQrResolve,
} from "../../../shared/types/api.types";
import { cardsApiRoutes } from "./routes";

export const merchantCardDesignApi = {
  get: async (): Promise<MembershipCardDesign> => {
    return djangoFetch<MembershipCardDesign>(apiUrl(cardsApiRoutes.cardDesign), {
      headers: authHeaders(),
    });
  },

  update: async (data: Partial<MembershipCardDesign>): Promise<MembershipCardDesign> => {
    return djangoFetch<MembershipCardDesign>(apiUrl(cardsApiRoutes.cardDesign), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(data),
    });
  },

  publish: async (): Promise<MembershipCardDesign> => {
    return djangoFetch<MembershipCardDesign>(apiUrl(cardsApiRoutes.publishCardDesign), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify({}),
    });
  },
};

export const membershipCardApi = {
  list: async (): Promise<MembershipCard[]> => {
    return djangoFetch<MembershipCard[]>(apiUrl(cardsApiRoutes.membershipCards), {
      headers: authHeaders(),
    });
  },

  getQr: async (merchantSlug: string): Promise<MembershipQrToken> => {
    return djangoFetch<MembershipQrToken>(
      apiUrl(cardsApiRoutes.qr(encodeURIComponent(merchantSlug))),
      { headers: authHeaders() },
    );
  },

  rotateQr: async (merchantSlug: string): Promise<MembershipQrToken> => {
    return djangoFetch<MembershipQrToken>(
      apiUrl(cardsApiRoutes.qr(encodeURIComponent(merchantSlug))),
      {
        method: "POST",
        headers: authHeaders(true),
        body: JSON.stringify({}),
      },
    );
  },

  getMembershipDetail: async (merchantSlug: string) => {
    return djangoFetch<any>(apiUrl(cardsApiRoutes.membershipDetail(encodeURIComponent(merchantSlug))), {
      headers: authHeaders(),
    });
  },
};

export const publicQrApi = {
  resolve: async (token: string): Promise<MembershipQrResolve> => {
    return djangoFetch<MembershipQrResolve>(apiUrl(cardsApiRoutes.resolveQr(encodeURIComponent(token))));
  },
};
