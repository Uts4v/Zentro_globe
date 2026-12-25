import { createFileRoute } from "@tanstack/react-router";
import { StoresPage } from "@/features/store-locator/pages/StoresPage";

const STORE_SORTS = ["distance", "featured", "offers", "name", "recommended"] as const;
const OFFER_SORTS = ["recommended", "popular", "discount", "latest", "trending"] as const;

export type StoresSearch = {
  view: "list" | "map";
  q?: string;
  category?: string;
  brand?: string;
  merchant?: string;
  sort?: (typeof STORE_SORTS)[number];
  offerSort?: (typeof OFFER_SORTS)[number];
  radius?: number;
  open?: boolean;
  offers?: boolean;
  branches?: boolean;
};

export const Route = createFileRoute("/stores")({
  validateSearch: (search: Record<string, unknown>): StoresSearch => ({
    view: search.view === "map" ? "map" : "list",
    q: typeof search.q === "string" ? search.q : undefined,
    category: typeof search.category === "string" ? search.category : undefined,
    brand:
      typeof search.brand === "string" && search.brand.trim() ? search.brand.trim() : undefined,
    merchant: typeof search.merchant === "string" ? search.merchant : undefined,
    sort:
      typeof search.sort === "string" && (STORE_SORTS as readonly string[]).includes(search.sort)
        ? (search.sort as (typeof STORE_SORTS)[number])
        : undefined,
    offerSort:
      typeof search.offerSort === "string" &&
      (OFFER_SORTS as readonly string[]).includes(search.offerSort)
        ? (search.offerSort as (typeof OFFER_SORTS)[number])
        : undefined,
    radius:
      typeof search.radius === "number" && Number.isFinite(search.radius) && search.radius > 0
        ? search.radius
        : typeof search.radius === "string" && Number(search.radius) > 0
          ? Number(search.radius)
          : undefined,
    open: search.open === true || search.open === "1" ? true : undefined,
    offers: search.offers === true || search.offers === "1" ? true : undefined,
    branches: search.branches === true || search.branches === "1" ? true : undefined,
  }),
  head: () => ({ meta: [{ title: "Discover · Zentro" }] }),
  component: StoresPage,
});
