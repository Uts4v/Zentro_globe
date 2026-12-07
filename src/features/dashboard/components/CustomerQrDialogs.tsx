import { lazy } from "react";

export const PersonalQR = lazy(() =>
  import("@/features/transfers/components/PersonalQR").then((m) => ({ default: m.PersonalQR })),
);

export const TableQRScanner = lazy(() =>
  import("@/features/pos/screens/TableQRScanner").then((m) => ({ default: m.TableQRScanner })),
);
