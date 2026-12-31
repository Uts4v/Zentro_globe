import { createRouter } from "@tanstack/react-router";
import { createQueryClient } from "@/shared/lib/queryClient";
import { routeTree } from "./routeTree.gen";
import { RoutePending } from "./RoutePending";

export const getRouter = () => {
  const queryClient = createQueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadDelay: 50,
    defaultPreloadStaleTime: 30_000,
    defaultPendingMs: 120,
    defaultPendingMinMs: 300,
    defaultPendingComponent: RoutePending,
  });

  return router;
};
