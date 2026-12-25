import { createFileRoute } from "@tanstack/react-router";
import { OfferRoutePage } from "@/features/offers/pages/OfferRoutePage";

export const Route = createFileRoute("/offers/$id")({
  validateSearch: (search: Record<string, unknown>) => ({
    t: typeof search.t === "string" && search.t ? search.t : undefined,
  }),
  head: () => ({ meta: [{ title: "Offer · Zentro" }] }),
  component: OfferRoutePage,
});
