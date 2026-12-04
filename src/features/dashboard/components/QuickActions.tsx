import { Link } from "@tanstack/react-router";
import { ScanLine, ArrowLeftRight, ChevronDown, ChevronRight, TicketPercent } from "lucide-react";

interface QuickActionsProps {
  onScanQR: () => void;
  onTransfer: () => void;
  transferOpen: boolean;
}

export function QuickActions({ onScanQR, onTransfer, transferOpen }: QuickActionsProps) {
  return (
    <section aria-label="Quick actions" className="px-5">
      <button
        type="button"
        onClick={onScanQR}
        className="flex min-h-[54px] w-full items-center gap-3 rounded-xl bg-primary px-4 py-2.5 text-left text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
      >
        <ScanLine className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="flex-1">Scan table QR to order</span>
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onTransfer}
          aria-expanded={transferOpen}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground hover:bg-muted"
        >
          <ArrowLeftRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          Transfer points
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 ${transferOpen ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
        <Link
          to="/offers"
          className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground hover:bg-muted"
        >
          <TicketPercent className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          Browse offers
        </Link>
      </div>
    </section>
  );
}
