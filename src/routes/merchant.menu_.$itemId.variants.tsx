import { createFileRoute } from "@tanstack/react-router";
import { OptionGroupsEditor } from "@/features/catalog/components/OptionGroupsEditor";

export const Route = createFileRoute("/merchant/menu_/$itemId/variants")({
  head: () => ({ meta: [{ title: "Variants · Menu · Zentro" }] }),
  component: VariantsPage,
});

function VariantsPage() {
  const { itemId } = Route.useParams();
  return <OptionGroupsEditor key={itemId} itemId={itemId} kind="variant" />;
}
