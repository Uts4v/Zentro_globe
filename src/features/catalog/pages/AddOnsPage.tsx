import { getRouteApi } from "@tanstack/react-router";
import { OptionGroupsEditor } from "@/features/catalog/components/OptionGroupsEditor";

const routeApi = getRouteApi("/merchant/menu_/$itemId/add-ons");

export function AddOnsPage() {
  const { itemId } = routeApi.useParams();
  return <OptionGroupsEditor key={itemId} itemId={itemId} kind="modifier" />;
}
