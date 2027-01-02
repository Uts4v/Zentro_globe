import type { MenuCatalog, MenuCatalogMerchant } from "@/shared/types/api.types";

type Profile = Omit<MenuCatalogMerchant, "name" | "currency_code" | "currency_symbol"> & {
  business_name?: string;
  is_open_now?: boolean;
  name?: string;
  currency_code?: string;
  currency_symbol?: string;
};

export type PublicCatalog = Omit<MenuCatalog, "merchant"> & {
  merchant: Profile;
  currency?: { code: string; symbol: string };
};

// The public endpoint sends the store profile and currency separately.
export function catalogMerchant({
  merchant,
  currency,
}: Pick<PublicCatalog, "merchant" | "currency">): MenuCatalogMerchant {
  return {
    ...merchant,
    name: merchant.name || merchant.business_name || merchant.slug,
    currency_code: merchant.currency_code || currency?.code || "NPR",
    currency_symbol: merchant.currency_symbol || currency?.symbol || "Rs",
    is_open: merchant.is_open_now ?? merchant.is_open,
  };
}
