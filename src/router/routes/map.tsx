import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/map")({
  beforeLoad: () => {
    throw redirect({
      to: "/stores",
      search: {
        view: "map",
        q: undefined,
        category: undefined,
        merchant: undefined,
        sort: undefined,
        offerSort: undefined,
        radius: undefined,
        open: undefined,
        offers: undefined,
      },
    });
  },
});
