import type { MerchantMenuFormValues } from "../defaults/merchant-menu.defaults";

export function canSubmitMenuItem({ name, price }: Pick<MerchantMenuFormValues, "name" | "price">) {
  return Boolean(name.trim() && price);
}
