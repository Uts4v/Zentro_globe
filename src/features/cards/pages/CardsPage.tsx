import { useState } from "react";
import { Outlet, useMatches, useNavigate } from "@tanstack/react-router";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";
import { MembershipCardStack } from "@/features/cards/components/MembershipCardStack";
import { QRScanner } from "@/features/transfers/components/QRScanner";
import { InstallBanner, UpdateBanner } from "@/features/pwa/components/InstallZentroButton";
import { Scan } from "lucide-react";

export function CardsPage() {
  const matches = useMatches();
  const isIndex = matches[matches.length - 1]?.routeId === "/cards";
  const navigate = useNavigate();
  const [scannerOpen, setScannerOpen] = useState(false);

  return (
    <>
      <MobileShell>
        <TopBar
          right={
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              aria-label="Scan QR"
              className="grid size-[44px] shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-muted"
            >
              <Scan className="h-4 w-4" />
            </button>
          }
        />
        <main className="px-5 pb-10 pt-2">{isIndex ? <MembershipCardStack /> : <Outlet />}</main>

        <InstallBanner />
        <UpdateBanner />
      </MobileShell>

      {scannerOpen && (
        <QRScanner
          onScan={(code) => {
            setScannerOpen(false);
            navigate({ to: "/transfers", search: { code } });
          }}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </>
  );
}
