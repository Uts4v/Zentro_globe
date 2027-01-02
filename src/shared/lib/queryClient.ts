import { QueryClient } from "@tanstack/react-query";

// Each router gets its own cache, including for separate SSR requests.
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Baseline freshness. Realtime endpoints (KDS area orders, incoming
        // orders) override staleTime per-hook so live data is never stale.
        staleTime: 30_000,
        retry: 1,
      },
    },
  });
}
