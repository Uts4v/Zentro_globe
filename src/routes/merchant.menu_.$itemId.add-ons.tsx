import { createFileRoute } from "@tanstack/react-router";
import { OptionGroupsEditor } from "@/features/catalog/components/OptionGroupsEditor";

export const Route = createFileRoute("/merchant/menu_/$itemId/add-ons")({
  head: () => ({ meta: [{ title: "Add-ons · Menu · Zentro" }] }),
  component: AddOnsPage,
});

function AddOnsPage() {
  const { itemId } = Route.useParams();
  return <OptionGroupsEditor key={itemId} itemId={itemId} kind="modifier" />;
}
