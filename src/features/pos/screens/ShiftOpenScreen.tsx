import { useState, useEffect } from "react";
import { usePosStore } from "../store";
import { formatCurrency } from "@/shared/lib/currency";
import { posOpenShift, posGetLastClosedShift, CashShift } from "../api";
import { useOnlineStatus } from "../offline/hooks";
import { Wallet, Loader2, ArrowRight, AlertTriangle, WifiOff } from "lucide-react";

interface ShiftOpenProps {
  onShiftOpened: (shift: CashShift) => void;
}

const QUICK_CASH = [0, 50, 100, 200, 500];

export default function ShiftOpenScreen({ onShiftOpened }: ShiftOpenProps) {
  const device = usePosStore((s) => s.device);
  const currentWorker = usePosStore((s) => s.currentWorker);
  const posSettings = usePosStore((s) => s.posSettings);
  const currencySymbol = posSettings?.currency_symbol || "Rs";
  const isOnline = useOnlineStatus();
  const [openingCash, setOpeningCash] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastClosed, setLastClosed] = useState<CashShift | null>(null);

  useEffect(() => {
    if (!device) return;
    posGetLastClosedShift(device.id)
      .then((resp) => setLastClosed(resp.shift))
      .catch(() => {});
  }, [device?.id]);

  const cash = parseFloat(openingCash) || 0;
  const expectedCash = lastClosed ? Number(lastClosed.closing_cash) : null;
  const cashMismatch = expectedCash !== null && openingCash !== "" && cash !== expectedCash;
  // A shift is opened by the server, so it cannot be started offline.
  const canSubmit = cash >= 0 && !loading && device && currentWorker && isOnline;

  async function handleSubmit() {
    if (!canSubmit || !device || !currentWorker) return;
    setLoading(true);
    setError(null);

    try {
      const result = await posOpenShift(device.id, currentWorker.id, cash);
      onShiftOpened(result);
    } catch (error) {
      setError(error instanceof Error && error.message ? error.message : "Failed to open shift");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-background px-4 py-5 sm:py-8">
      <div className="mx-auto my-auto w-full max-w-md rounded-2xl border border-border bg-card p-4 sm:p-6">
        <div className="mb-5 border-b border-border pb-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-primary">
            <Wallet className="size-4" aria-hidden="true" /> Cash drawer
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Open shift</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Count the cash in the drawer and enter the opening amount
          </p>
        </div>

        {/* Opening cash input */}
        <div className="mb-4">
          <label
            htmlFor="opening-cash"
            className="mb-1 block text-sm font-medium text-muted-foreground"
          >
            Opening Cash ({currencySymbol})
          </label>
          <input
            id="opening-cash"
            type="number"
            value={openingCash}
            onChange={(e) => setOpeningCash(e.target.value)}
            placeholder="0.00"
            min={0}
            step="0.10"
            autoFocus
            className="numeric min-h-[52px] w-full rounded-lg border border-input bg-background px-4 text-2xl font-bold"
          />
        </div>

        {/* Quick cash buttons */}
        <div
          className="mb-4 grid grid-cols-3 gap-1.5 min-[400px]:grid-cols-5"
          role="group"
          aria-label="Opening cash presets"
        >
          {QUICK_CASH.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setOpeningCash(String(amt))}
              aria-pressed={cash === amt}
              className={`min-h-[44px] rounded-lg px-1 py-2 text-xs font-semibold transition-colors ${
                cash === amt
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {amt === 0 ? "Empty" : formatCurrency(amt, currencySymbol)}
            </button>
          ))}
        </div>

        {/* Expected cash from previous shift */}
        {expectedCash !== null && (
          <div className="mb-4 rounded-xl bg-muted/50 px-4 py-2.5 text-center text-xs text-muted-foreground">
            Previous shift closing cash:{" "}
            <span className="numeric font-bold text-foreground">
              {formatCurrency(expectedCash, currencySymbol)}
            </span>
          </div>
        )}

        {/* Cash mismatch warning */}
        {cashMismatch && (
          <div className="mb-4 flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {cash > expectedCash
              ? `Over by ${formatCurrency(cash - expectedCash, currencySymbol)} from previous shift`
              : `Short by ${formatCurrency(expectedCash - cash, currencySymbol)} from previous shift`}
          </div>
        )}

        {/* Worker info */}
        {currentWorker && (
          <div className="mb-4 rounded-xl bg-muted/50 px-4 py-2.5 text-center text-xs text-muted-foreground">
            Opening as{" "}
            <span className="font-medium text-foreground">{currentWorker.display_name}</span>
          </div>
        )}

        {!isOnline && (
          <div className="mb-4 flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
            <WifiOff className="h-4 w-4 shrink-0" />A shift can only be opened with a connection.
            Orders can be taken offline once a shift is open.
          </div>
        )}

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        {/* Submit */}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSubmit}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Opening...
            </>
          ) : (
            <>
              Open shift
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
