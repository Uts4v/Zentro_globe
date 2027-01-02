import { getRouteApi } from "@tanstack/react-router";
import { OptionGroupsEditor } from "@/features/catalog/components/OptionGroupsEditor";

const routeApi = getRouteApi("/merchant/menu_/$itemId/variants");

export function VariantsPage() {
  const { itemId } = routeApi.useParams();
  return <OptionGroupsEditor key={itemId} itemId={itemId} kind="variant" />;
}
