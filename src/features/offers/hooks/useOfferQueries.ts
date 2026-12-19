import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { offersApi, counterRedeemApi, merchantOffersApi } from "@/features/offers/api/offers";

export function useOfferList(filters: Parameters<typeof offersApi.list>[0], signedIn: boolean) {
  const PAGE = 18;
  return useInfiniteQuery({
    queryKey: ["offers", "list", filters, signedIn],
    queryFn: ({ pageParam }) => offersApi.list({ ...filters, limit: PAGE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.results.length, 0);
      return loaded < last.count ? loaded : undefined;
    },
  });
}

export function useOfferDetail(id: string, linkToken: string | undefined) {
  return useQuery({
    queryKey: ["offers", "detail", id, linkToken],
    queryFn: () => offersApi.detail(id, linkToken),
  });
}

export function useStorePinStatus() {
  return useQuery({
    queryKey: ["offers", "store-pin"],
    queryFn: counterRedeemApi.pinStatus,
  });
}

export function useCampaignStats(campaignId: number) {
  return useQuery({
    queryKey: ["offers", "stats", campaignId],
    queryFn: () => merchantOffersApi.stats(campaignId),
  });
}

export function useMerchantCampaigns() {
  return useQuery({
    queryKey: ["offers", "merchant"],
    queryFn: () => merchantOffersApi.list(),
  });
}
