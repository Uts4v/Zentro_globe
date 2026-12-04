export const PAYMENT_METHOD_OPTIONS = [
  { key: "cash", label: "Cash" },
  { key: "card", label: "Card" },
  { key: "bank_qr", label: "Bank QR", needsQr: true },
  { key: "mobile_wallet", label: "Mobile Wallet" },
  { key: "credit", label: "Credit" },
  { key: "debit", label: "Debit" },
  { key: "other", label: "Other" },
] as const;
