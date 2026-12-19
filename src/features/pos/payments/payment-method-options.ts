import { Banknote, CreditCard, QrCode, Smartphone, Split, Wallet } from "lucide-react";
import { PAYMENT_METHOD_LABELS } from "@/shared/lib/payment-methods";
import type { PosSettings } from "../api";
import { isOfflineCapableMethod } from "../offline/tenders";

const methodIcons: Record<string, typeof Banknote> = {
  cash: Banknote,
  card: CreditCard,
  bank_qr: QrCode,
  mobile_wallet: Smartphone,
  debit: Wallet,
};

export function paymentMethodOptions(settings: PosSettings | null, queued: boolean) {
  const qr = settings?.payment_qr ?? null;
  // The POS API already resolves defaults for unconfigured merchants. An empty
  // list means there are no usable methods, not that every method is enabled.
  const methodOptions = (settings?.payment_methods ?? [])
    .filter(
      (option) => (!option.is_qr || Boolean(qr)) && (!queued || isOfflineCapableMethod(option.key)),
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
  return { methodOptions, qrMethod, qr };
}
