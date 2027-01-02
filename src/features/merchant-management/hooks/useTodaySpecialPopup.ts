import { useEffect, useMemo, useState } from "react";
import { useMerchantSpecials } from "@/features/customer-management/hooks/useCustomerData";

export function useTodaySpecialPopup(slug: string) {
  const query = useMerchantSpecials(slug);
  const specials = useMemo(
    () => (query.data ?? []).filter((special) => special.is_active),
    [query.data],
  );
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!slug || specials.length === 0) return;
    if (sessionStorage.getItem(`special_seen_${slug}`)) return;
    setVisible(true);
  }, [slug, specials.length]);

  function hide() {
    setVisible(false);
    sessionStorage.setItem(`special_seen_${slug}`, "1");
  }

  return { specials, visible, hide };
}
