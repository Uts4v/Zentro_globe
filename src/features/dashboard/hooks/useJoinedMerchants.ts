import { useEffect, useState } from "react";
import type { JoinedMerchant } from "@/shared/types/api.types";
import { customerApi } from "@/features/customer-management/api/customer";

export function useJoinedMerchants() {
  const [merchants, setMerchants] = useState<JoinedMerchant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    customerApi
      .joinedMerchants()
      .then((data) => {
        if (!cancelled) setMerchants(data);
      })
      .catch((e: unknown) => {
        if (!cancelled)
          setError((e as { message?: string }).message || "Failed to load your cafés");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { merchants, loading, error };
}
