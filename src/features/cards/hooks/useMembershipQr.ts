import { useEffect, useState } from "react";
import type { MembershipQrResolve } from "@/shared/types/api.types";
import { publicQrApi } from "../api/cards";

export function useMembershipQr(token: string) {
  const [data, setData] = useState<MembershipQrResolve | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    publicQrApi
      .resolve(token)
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((e: unknown) => {
        if (!cancelled)
          setError((e as { message?: string } | null)?.message || "Invalid or expired QR code.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  return { data, loading, error };
}
