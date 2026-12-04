import { type WalletTab } from "../hooks/useOffers";

export const TABS: Array<{ key: WalletTab; label: string }> = [
  { key: "available", label: "Available" },
  { key: "used", label: "Used" },
  { key: "expired", label: "Expired" },
];
