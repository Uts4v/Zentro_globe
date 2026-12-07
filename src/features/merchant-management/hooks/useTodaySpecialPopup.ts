import { useEffect, useState } from "react";
import { specialApi } from "@/features/catalog/api/specials";
import type { TodaySpecial } from "@/shared/types/api.types";

export function useTodaySpecialPopup(slug: string) {
  const [specials, setSpecials] = useState<TodaySpecial[]>([]);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const seenKey = `special_seen_${slug}`;
    if (sessionStorage.getItem(seenKey)) return;

    specialApi.forSlug(slug).then((list) => {
      const active = list.filter((s) => s.is_active);
      if (active.length > 0) {
        setSpecials(active);
        setVisible(true);
      }
    });
  }, [slug]);

  function hide() {
    setVisible(false);
    sessionStorage.setItem(`special_seen_${slug}`, "1");
  }

  return { specials, visible, hide };
}
