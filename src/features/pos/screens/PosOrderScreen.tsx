import { useState, useEffect, useRef } from "react";
import { usePosStore } from "../store";
import { loadPosBootstrap } from "../offline/loader";
import { formatCurrency } from "@/shared/lib/currency";
import { usePosCartPricing } from "../hooks/usePosCartPricing";
import MenuGrid from "./MenuGrid";
import CartPanel from "./CartPanel";
import PaymentSheet from "./PaymentSheet";
import DiscountModal from "./DiscountModal";
import LoyaltyRedeemModal from "./LoyaltyRedeemModal";
import IncomingOrdersPanel from "./IncomingOrdersPanel";
import WaiterCallPanel from "./WaiterCallPanel";
import { Loader2, AlertTriangle, ArrowLeft, ChevronRight, ShoppingBag } from "lucide-react";

export default function PosOrderScreen() {
  const bootstrap = usePosStore((s) => s.bootstrap);
  const merchant = usePosStore((s) => s.merchant);
  const [loading, setLoading] = useState(!merchant);
  const [error, setError] = useState<string | null>(null);
  const [showPayment, setShowPayment] = useState(false);
  const [showDiscount, setShowDiscount] = useState(false);
  const [showRedeem, setShowRedeem] = useState(false);

  useEffect(() => {
    if (merchant) {
      setLoading(false);
      return;
    }

    // Fallback for reaching this screen without the layout's bootstrap having
    // run. Same loader the layout uses, so a till cannot end up with two
    // different notions of what "the server is unreachable" means.
    async function init() {
      setLoading(true);
      setError(null);
      try {
        const loaded = await loadPosBootstrap();
        const opts = loaded.source === "saved" ? { savedAt: loaded.savedAt! } : undefined;
        bootstrap(loaded.data, opts);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to initialize POS");
      } finally {
        setLoading(false);
      }
    }

    init();
  }, [merchant, bootstrap]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">Initializing POS...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center px-6">
        <div className="text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
          <h2 className="mt-3 text-lg font-bold text-foreground">POS Error</h2>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 min-h-[44px] rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-background min-[820px]:flex-row">
      {/* Center: menu workspace */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="max-h-[22dvh] shrink-0 overflow-y-auto px-4 empty:hidden sm:px-6">
          <WaiterCallPanel />
          <IncomingOrdersPanel />
        </div>
        <div className="min-h-0 flex-1">
          <MenuGrid />
        </div>
      </div>

      {/* Right: current order panel */}
      <aside
        aria-label="Order ticket"
        className="hidden w-[clamp(20rem,34vw,27rem)] shrink-0 border-l border-border min-[820px]:block"
      >
        <CartPanel
          onCheckout={() => setShowPayment(true)}
          onDiscount={() => setShowDiscount(true)}
          onRedeemOffer={() => setShowRedeem(true)}
        />
      </aside>

      {/* Mobile cart drawer toggle */}
      <MobileCartButton
        onCheckout={() => setShowPayment(true)}
        onDiscount={() => setShowDiscount(true)}
        onRedeemOffer={() => setShowRedeem(true)}
      />

      <LoyaltyRedeemModal open={showRedeem} onClose={() => setShowRedeem(false)} />

      {/* Payment sheet */}
      <PaymentSheet
        open={showPayment}
        onClose={() => setShowPayment(false)}
        onPaid={() => {
          // Refresh orders
        }}
      />

      {/* Discount modal */}
      {showDiscount && (
        <DiscountModal
          open={showDiscount}
          onApplied={() => {
            // The discount now sits on the cart; the cashier continues from there.
            setShowDiscount(false);
          }}
          onClose={() => setShowDiscount(false)}
        />
      )}
    </div>
  );
}

// ── Mobile order bar and drawer ──────────────────────────────────────────────
function MobileCartButton({
  onCheckout,
  onDiscount,
  onRedeemOffer,
}: {
  onCheckout: () => void;
  onDiscount: () => void;
  onRedeemOffer: () => void;
}) {
  const cart = usePosStore((s) => s.cart);
  const posSettings = usePosStore((s) => s.posSettings);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const currencySymbol = posSettings?.currency_symbol || "Rs";

  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const grandTotal = usePosCartPricing().totalValue;
  const fulfillmentType = usePosStore((s) => s.fulfillmentType);
  const tables = usePosStore((s) => s.tables);
  const selectedTableId = usePosStore((s) => s.selectedTableId);
  const pickTable = fulfillmentType === "dine-in" && tables.length > 0;
  const tableName = tables.find((t) => t.id === selectedTableId)?.name;

  useEffect(() => {
    if (open) backRef.current?.focus();
  }, [open]);

  function returnToMenu() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <>
      {/* Keep table selection reachable before the first item is added. */}
      <div className="shrink-0 border-t border-border bg-card px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] min-[820px]:hidden">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={
            count === 0 && pickTable && !tableName ? "Choose table" : "Open current order"
          }
          className="flex min-h-[52px] w-full items-center gap-3 rounded-xl bg-primary px-4 py-2 text-left text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ShoppingBag className="size-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">
              View order{count > 0 ? ` · ${count}` : ""}
            </span>
            {pickTable && (
              <span className="block truncate text-xs">{tableName ?? "Choose table"}</span>
            )}
          </span>
          {count > 0 && (
            <span className="numeric shrink-0 text-sm font-bold">
              {formatCurrency(grandTotal, currencySymbol)}
            </span>
          )}
          <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* Mobile cart drawer */}
      {open && (
        <div className="fixed inset-0 z-50 min-[820px]:hidden">
          <div className="absolute inset-0 bg-black/50" />
          <div className="absolute bottom-0 left-0 right-0 top-0 flex">
            <div className="flex-1" onClick={returnToMenu} />
            <div
              role="dialog"
              aria-label="Order ticket"
              className="flex h-full min-h-0 w-104 max-w-full flex-col bg-card shadow-xl"
              onKeyDown={(event) => {
                if (event.key !== "Escape" && event.key !== "Tab") return;
                const ticket = event.currentTarget;
                // Product and customer dialogs can open from the ticket, some through a portal.
                const childDialog = [...document.querySelectorAll('[role="dialog"]')].some(
                  (dialog) => dialog !== ticket && dialog.getClientRects().length > 0,
                );
                if (childDialog) return;
                if (event.key === "Escape") {
                  event.preventDefault();
                  returnToMenu();
                } else {
                  const controls = [
                    ...ticket.querySelectorAll<HTMLElement>(
                      'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]',
                    ),
                  ].filter((control) => control.getClientRects().length > 0);
                  const first = controls[0];
                  const last = controls.at(-1);
                  if (
                    (event.shiftKey && event.target === first) ||
                    (!event.shiftKey && event.target === last)
                  ) {
                    event.preventDefault();
                    (event.shiftKey ? last : first)?.focus();
                  }
                }
              }}
            >
              {/* On a phone the drawer fills the screen, so it needs its own way back. */}
              <button
                ref={backRef}
                type="button"
                onClick={returnToMenu}
                className="flex min-h-[48px] shrink-0 items-center gap-2 border-b border-border px-4 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to menu
              </button>
              <div className="min-h-0 flex-1">
                <CartPanel
                  onCheckout={() => {
                    setOpen(false);
                    onCheckout();
                  }}
                  onDiscount={() => {
                    setOpen(false);
                    onDiscount();
                  }}
                  onRedeemOffer={() => {
                    setOpen(false);
                    onRedeemOffer();
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
