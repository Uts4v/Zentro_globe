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
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <>
      <MobileShell wide>
        <TopBar
          compact
          right={
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              aria-label="Scan QR"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-accent px-3 text-[13px] font-bold text-accent-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              <Scan className="size-4" aria-hidden="true" />{" "}
              <span className="hidden min-[350px]:inline">Scan</span>
            </button>
          }
        />
        <main className="min-w-0 px-4 pt-4 pb-5 md:px-7 lg:px-8">
          {isIndex ? (
            <MembershipCardStack selected={selected} setSelected={setSelected} />
          ) : (
            <Outlet />
          )}
        </main>

        <div className="mx-auto max-w-[1120px] pb-4">
          <InstallBanner />
          <UpdateBanner />
        </div>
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
