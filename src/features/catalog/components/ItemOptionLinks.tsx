import { Link } from "@tanstack/react-router";
import { type MenuItem } from "@/shared/types/api.types";
import { Button } from "@/shared/components/ui/button";

export function ItemOptionLinks({ item }: { item: MenuItem }) {
  const variants = item.groups?.filter((group) => group.kind === "variant").length ?? 0;
  const addOns = item.groups?.filter((group) => group.kind === "modifier").length ?? 0;
  return (
    <div
      role="group"
      aria-label={`Customize ${item.name}`}
      className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3"
    >
      <Button asChild variant="outline" className="min-w-0 px-2 text-xs">
        <Link to="/merchant/menu/$itemId/variants" params={{ itemId: String(item.id) }}>
          Variants{variants > 0 && ` (${variants})`}
        </Link>
      </Button>
      <Button asChild variant="outline" className="min-w-0 px-2 text-xs">
        <Link to="/merchant/menu/$itemId/add-ons" params={{ itemId: String(item.id) }}>
          Add-ons{addOns > 0 && ` (${addOns})`}
        </Link>
      </Button>
    </div>
  );
}
