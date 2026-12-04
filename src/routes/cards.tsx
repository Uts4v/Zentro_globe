import { useState } from "react";
import { createFileRoute, Outlet, useMatches, useNavigate } from "@tanstack/react-router";
import { requireCustomer } from "@/lib/auth-guard";
import { MobileShell, TopBar } from "@/components/MobileShell";
import { MembershipCardStack } from "@/features/cards/components/MembershipCardStack";
import { QRScanner } from "@/features/transfers/components/QRScanner";
import { InstallBanner, UpdateBanner } from "@/features/pwa/InstallZentroButton";
import { Scan } from "lucide-react";

export const Route = createFileRoute("/cards")({
  beforeLoad: requireCustomer,
  head: () => ({ meta: [{ title: "Wallet · Zentro" }] }),
  component: CardsPage,
});

function CardsPage() {
  const matches = useMatches();
  const isIndex = matches[matches.length - 1]?.routeId === "/cards";
  const navigate = useNavigate();
  const [scannerOpen, setScannerOpen] = useState(false);

  return (
    <MobileShell wide>
      <TopBar
        compact
        right={
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            aria-label="Scan QR"
            className="grid size-[44px] shrink-0 place-items-center rounded-full border border-border bg-card text-primary transition-colors hover:bg-muted"
          >
            <Scan className="h-4 w-4" />
          </button>
        }
      />
      <main className="mx-5 pb-10 pt-5 sm:mx-7 sm:pt-7 lg:mx-8">
        {isIndex ? <MembershipCardStack /> : <Outlet />}
      </main>

      <InstallBanner />
      <UpdateBanner />

      {scannerOpen && (
        <QRScanner
          onScan={(code) => {
            setScannerOpen(false);
            navigate({ to: "/transfers", search: { code } });
          }}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </MobileShell>
  );
}
