import { useRef } from "react";
import { Check, ChevronDown, QrCode } from "lucide-react";
import type { ResolvedPaymentQr } from "./payment-method-options";

interface PaymentQrPickerProps {
  qrs: ResolvedPaymentQr[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export default function PaymentQrPicker({ qrs, selectedId, onSelect }: PaymentQrPickerProps) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  if (qrs.length < 2) return null;
  const selected = qrs.find((qr) => qr.id === selectedId) ?? qrs[0];

  function select(id: string) {
    onSelect(id);
    if (detailsRef.current) detailsRef.current.open = false;
  }

  return (
    <details ref={detailsRef} className="group mx-6 mb-3 rounded-xl border border-border bg-card">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
        <QrCode className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="text-xs font-medium text-muted-foreground">QR shown to customer</span>
        <span className="ml-auto min-w-0 truncate text-xs font-semibold text-foreground">
          {selected?.name || "Payment QR"}
        </span>
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div
        role="group"
        aria-label="Choose which payment QR to show"
        className="space-y-1 border-t border-border p-1.5"
      >
        {qrs.map((qr) => {
          const active = qr.id === selected?.id;
          return (
            <button
              key={qr.id}
              type="button"
              onClick={() => select(qr.id)}
              aria-pressed={active}
              className={`flex min-h-[44px] w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                active ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted"
              }`}
            >
              <span className="min-w-0 flex-1 break-words">{qr.name || "Payment QR"}</span>
              {active && <Check className="size-4 shrink-0" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </details>
  );
}
