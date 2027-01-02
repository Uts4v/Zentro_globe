import { getRouteApi } from "@tanstack/react-router";
import { MembershipCardDetail } from "@/features/cards/components/MembershipCardDetail";

const routeApi = getRouteApi("/cards/$merchantSlug");

export function CardDetailPage() {
  const { merchantSlug } = routeApi.useParams();
  return <MembershipCardDetail key={merchantSlug} merchantSlug={merchantSlug} />;
}
