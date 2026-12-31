import { Banknote, CreditCard, QrCode, Smartphone, Split, Wallet } from "lucide-react";
import { PAYMENT_METHOD_LABELS } from "@/shared/lib/payment-methods";
import type { PosPaymentQr, PosSettings } from "../api";
import { isOfflineCapableMethod } from "../offline/tenders";

const methodIcons: Record<string, typeof Banknote> = {
  cash: Banknote,
  card: CreditCard,
  bank_qr: QrCode,
  mobile_wallet: Smartphone,
  debit: Wallet,
};

export type ResolvedPaymentQr = PosPaymentQr & { id: string };

export function paymentMethodOptions(settings: PosSettings | null, queued: boolean) {
  const storedQrs = (settings?.payment_qrs ?? [])
    .filter((qr) => Boolean(qr?.url))
    .map((qr, index): ResolvedPaymentQr => ({
      ...qr,
      id: qr.id || `qr-${index + 1}`,
    }));
  const legacyQr = settings?.payment_qr?.url
    ? [{ ...settings.payment_qr, id: settings.payment_qr.id || "qr-1" }]
    : [];
  const qrs = storedQrs.length > 0 ? storedQrs : legacyQr;
  const qr = qrs[0] ?? null;
  // The POS API already resolves defaults for unconfigured merchants. An empty
  // list means there are no usable methods, not that every method is enabled.
  const methodOptions = (settings?.payment_methods ?? [])
    .filter(
      (option) =>
        (!option.is_qr || qrs.length > 0) && (!queued || isOfflineCapableMethod(option.key)),
    )
    .map((option) => ({
      key: option.key,
      label: option.label,
      isQr: option.is_qr,
      icon: methodIcons[option.key] ?? Banknote,
    }));
  const qrMethod = methodOptions.find((method) => method.isQr);
  if (qrMethod && methodOptions.some((method) => method.key === "cash")) {
    methodOptions.push({
      key: "split",
      label: PAYMENT_METHOD_LABELS.split,
      isQr: false,
      icon: Split,
    });
  }
  return { methodOptions, qrMethod, qr, qrs };
}
