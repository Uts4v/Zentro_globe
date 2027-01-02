import { getRouteApi } from "@tanstack/react-router";
import { OfferDetailPage } from "@/features/offers/pages/OfferDetailPage";

const routeApi = getRouteApi("/offers/$id");

export function OfferRoutePage() {
  const { id } = routeApi.useParams();
  const { t } = routeApi.useSearch();
  return <OfferDetailPage id={id} linkToken={t} />;
}
