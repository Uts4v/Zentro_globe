import type { MenuItem, MenuItemSelectable } from "@/shared/types/api.types";
import { fromPrice } from "../../../shared/lib/menu-utils.ts";

export const stateAction =
  "mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90";

export const sorts = {
  default: "Menu order",
  low: "Price low to high",
  high: "Price high to low",
  name: "Name A–Z",
};

export type MenuSort = keyof typeof sorts;

export function catalogPrice(item: MenuItemSelectable & Pick<MenuItem, "from_price">) {
  // The public catalog excludes unavailable variants when calculating the minimum.
  const price = Number.parseFloat(item.from_price ?? "");
  return Number.isFinite(price) ? price : fromPrice(item);
}

export function menuResults(
  items: MenuItem[],
  category: string | null,
  query: string,
  sort: MenuSort,
) {
  const term = query.trim().toLowerCase();
  const result = items.filter(
    (item) =>
      (!category || (item.category_name || item.category) === category) &&
      (!term ||
        [
          item.name,
          item.category_name,
          item.category,
          item.description,
          item.short_description,
          ...(item.dietary_tags ?? []),
        ].some((value) => value?.toLowerCase().includes(term))),
  );
  if (sort === "name") result.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort !== "default")
    result.sort((a, b) => (catalogPrice(a) - catalogPrice(b)) * (sort === "low" ? 1 : -1));
  return result;
}
