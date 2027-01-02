import { Link } from "@tanstack/react-router";
import { ScanLine, ArrowLeftRight, ArrowRight, TicketPercent } from "lucide-react";

interface QuickActionsProps {
  onScanQR: () => void;
  onTransfer: () => void;
  availablePoints: number;
  transferOpen: boolean;
}

export function QuickActions({
  onScanQR,
  onTransfer,
  availablePoints,
  transferOpen,
}: QuickActionsProps) {
  return (
    <section aria-label="Quick actions" className="px-5">
      <div className="grid grid-cols-2 gap-3">
        {/* Scan to Order (Clean Minimal White Tile) */}
        <button
          type="button"
          onClick={onScanQR}
          className="group motion-safe:animate-card-enter relative overflow-hidden bg-card p-4.5 pb-12 text-left transition-all active:scale-[0.97]"
          style={{
            borderRadius: 28,
            boxShadow: "var(--shadow-card)",
            border: "1px solid var(--border)",
            animationDelay: "0.1s",
          }}
        >
          <div className="relative mb-3.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-ember-soft text-ember transition-transform duration-300 group-active:scale-95">
            <ScanLine className="h-5.5 w-5.5" strokeWidth={2} />
          </div>

          <p className="relative text-[15px] font-extrabold text-foreground">Scan QR</p>
          <p className="relative mt-0.5 text-[11px] font-medium leading-snug text-muted-foreground">
            Scan table QR to order
          </p>

          <span className="absolute bottom-4 right-4 flex h-7 w-7 items-center justify-center rounded-full bg-muted text-foreground transition-all group-hover:translate-x-0.5">
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} />
          </span>
        </button>

        {/* Transfer Points (Clean Minimal White Tile) */}
        <button
          type="button"
          onClick={onTransfer}
          aria-expanded={transferOpen}
          className="group motion-safe:animate-card-enter relative overflow-hidden bg-card p-4.5 pb-12 text-left transition-all active:scale-[0.97]"
          style={{
            borderRadius: 28,
            boxShadow: "var(--shadow-card)",
            border: "1px solid var(--border)",
            animationDelay: "0.2s",
          }}
        >
          {/* Points Balance Badge */}
          <span className="absolute top-2.5 right-2.5 rounded-full bg-foreground px-2.5 py-0.5 text-[10px] font-extrabold text-background shadow-xs">
            {availablePoints.toLocaleString()} pts
          </span>

          <div className="relative mb-3.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-muted text-foreground transition-transform duration-300 group-active:scale-95">
            <ArrowLeftRight className="h-5.5 w-5.5" strokeWidth={2} />
          </div>

          <p className="relative text-[15px] font-extrabold text-foreground">Transfer Points</p>
          <p className="relative mt-0.5 text-[11px] font-medium leading-snug text-muted-foreground">
            Send or receive points
          </p>

          <span className="absolute bottom-4 right-4 flex h-7 w-7 items-center justify-center rounded-full bg-muted text-foreground transition-all group-hover:translate-x-0.5">
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} />
          </span>
        </button>

        {/* Zentro Offers: discover and claim deals from all stores */}
        <Link
          to="/offers"
          className="group motion-safe:animate-card-enter relative col-span-2 flex items-center gap-3.5 overflow-hidden bg-card p-4 text-left transition-all active:scale-[0.98]"
          style={{
            borderRadius: 28,
            boxShadow: "var(--shadow-card)",
            border: "1px solid var(--border)",
            animationDelay: "0.3s",
          }}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ember-soft text-ember">
            <TicketPercent className="h-5.5 w-5.5" strokeWidth={2} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-extrabold text-foreground">Offers</p>
            <p className="mt-0.5 text-[11px] font-medium leading-snug text-muted-foreground">
              Discover deals near you and save them to My Offers
            </p>
          </div>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-foreground transition-all group-hover:translate-x-0.5">
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} />
          </span>
        </Link>
      </div>
    </section>
  );
}
