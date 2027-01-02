import { useCallback, useEffect, useState } from "react";
import { pdfMenuApi, type PdfMenuInfo } from "../api/pdf-menu";

export function useMerchantPdfMenu(onLoadError: () => void) {
  const [info, setInfo] = useState<PdfMenuInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchInfo = useCallback(async () => {
    try {
      const data = await pdfMenuApi.fetch();
      setInfo(data);
    } catch {
      onLoadError();
    } finally {
      setLoading(false);
    }
  }, [onLoadError]);

  useEffect(() => {
    fetchInfo();
  }, [fetchInfo]);

  return { info, setInfo, loading };
}
