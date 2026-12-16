import { useState, useEffect, useId, useRef } from "react";
import { usePosStore } from "../store";
import { loadPosBootstrap } from "../offline/loader";
import { hasStaffPermission } from "@/shared/lib/staff-session";
import { formatCurrency } from "@/shared/lib/currency";
import { usePosCartPricing } from "./usePosCartPricing";
import { useTableBill } from "./useTableBill";
import MenuGrid from "./MenuGrid";
import CartPanel from "./CartPanel";
import UnpaidBillsPanel from "../orders/UnpaidBillsPanel";
import PaymentSheet from "../payments/PaymentSheet";
import CollectPaymentSheet from "../payments/CollectPaymentSheet";
import DiscountModal from "../payments/DiscountModal";
import LoyaltyRedeemModal from "./LoyaltyRedeemModal";
import IncomingOrdersPanel from "../orders/IncomingOrdersPanel";
import WaiterCallPanel from "./WaiterCallPanel";
import { Loader2, AlertTriangle, ChevronRight, ShoppingBag } from "lucide-react";

export default function PosOrderScreen() {
  const bootstrap = usePosStore((s) => s.bootstrap);
  const merchant = usePosStore((s) => s.merchant);
  const isDineIn = usePosStore((s) => s.fulfillmentType === "dine-in");
  const [loading, setLoading] = useState(!merchant);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<"menu" | "order" | "checkout" | "bills" | "table-payment">(
    "menu",
  );
  const [showTables, setShowTables] = useState(false);
  const [checkoutAttempt, setCheckoutAttempt] = useState(0);
  const [showDiscount, setShowDiscount] = useState(false);
  const [showRedeem, setShowRedeem] = useState(false);
  const orderPanel = useRef<HTMLElement>(null);
  const orderButton = useRef<HTMLButtonElement>(null);
  const billsButton = useRef<HTMLButtonElement>(null);
  const tablesButton = useRef<HTMLButtonElement>(null);
  const checkoutButton = useRef<HTMLButtonElement>(null);
  const focusAfterChange = useRef<
    "panel" | "order-button" | "bills-button" | "tables-button" | "checkout-button" | null
  >(null);
  const checkoutFormId = useId();
  const showCheckout = panel === "checkout";
  const showBills = panel === "bills";
  const showTablePayment = panel === "table-payment";
  const replacingCart = (showCheckout && isDineIn) || showBills;
  const canViewBills = hasStaffPermission("orders.view") && hasStaffPermission("payments.take");
  const tableBill = useTableBill();
  const savedOrder = tableBill.order;

  useEffect(() => {
    const next = focusAfterChange.current;
    if (!next) return;
    focusAfterChange.current = null;
    const trigger =
      next === "order-button"
        ? orderButton.current
        : next === "bills-button"
          ? billsButton.current
          : next === "tables-button"
            ? tablesButton.current
            : next === "checkout-button"
              ? checkoutButton.current
              : null;
    (trigger?.getClientRects().length ? trigger : orderPanel.current)?.focus({
      preventScroll: true,
    });
  }, [panel]);

  function showPanel(
    next: typeof panel,
    focus: NonNullable<typeof focusAfterChange.current> = "panel",
  ) {
    focusAfterChange.current = focus;
    setPanel(next);
  }

  function leaveCheckout(next: "menu" | "order") {
    setCheckoutAttempt((attempt) => attempt + 1);
    showPanel(next, next === "menu" ? "order-button" : isDineIn ? "panel" : "checkout-button");
  }

  function openTables() {
    setShowTables(true);
    if (panel === "menu") {
      tablesButton.current?.focus();
    } else {
      showPanel("menu", "tables-button");
    }
  }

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
      <div
        inert={showCheckout || showTablePayment || tableBill.busy}
        onClickCapture={(event) => {
          if (
            showBills &&
            event.target instanceof Node &&
            event.currentTarget.contains(event.target) &&
            !billsButton.current?.contains(event.target)
          ) {
            setPanel("menu");
          }
        }}
        className={`min-h-0 min-w-0 flex-1 flex-col ${panel === "menu" ? "flex" : "hidden min-[820px]:flex"}`}
      >
        <div className="max-h-[22dvh] shrink-0 overflow-y-auto px-4 empty:hidden sm:px-6">
          <WaiterCallPanel />
          <IncomingOrdersPanel />
        </div>
        <div className="min-h-0 flex-1">
          <MenuGrid
            showTables={showTables}
            onShowTablesChange={setShowTables}
            tablesButtonRef={tablesButton}
            onSelectTable={tableBill.select}
            canAddItems={!savedOrder || (tableBill.canAppend && !tableBill.pending)}
            onOpenBills={
              canViewBills && !tableBill.pending && !tableBill.selecting
                ? () => (showBills ? showPanel("menu", "bills-button") : showPanel("bills"))
                : undefined
            }
            billsButtonRef={billsButton}
          />
        </div>
        {panel === "menu" && (
          <MobileOrderButton buttonRef={orderButton} onOpen={() => showPanel("order")} />
        )}
      </div>

      <aside
        ref={orderPanel}
        id="pos-order-ticket"
        tabIndex={-1}
        aria-label="Order ticket"
        className={`min-h-0 min-w-0 flex-1 flex-col bg-card outline-none min-[820px]:flex min-[820px]:w-[clamp(22rem,36vw,29rem)] min-[820px]:flex-none min-[820px]:border-l min-[820px]:border-border ${panel === "menu" ? "hidden" : "flex"}`}
      >
        <div
          inert={showCheckout || showTablePayment || tableBill.selecting}
          className={replacingCart ? "hidden" : "min-h-0 flex-1"}
        >
          <CartPanel
            onBackToMenu={() => showPanel("menu", "order-button")}
            onChooseTable={openTables}
            checkoutFormId={checkoutFormId}
            checkoutButtonRef={checkoutButton}
            onDiscount={() => setShowDiscount(true)}
            onRedeemOffer={() => setShowRedeem(true)}
            savedBill={
              savedOrder
                ? {
                    order: savedOrder,
                    busy: tableBill.busy,
                    pending: Boolean(tableBill.pending),
                    error: tableBill.error,
                    canAppend: tableBill.canAppend,
                    canPay: tableBill.canPay,
                    onSend: tableBill.sendItems,
                    onPay: async () => {
                      if (await tableBill.preparePayment()) setPanel("table-payment");
                    },
                    onClose: tableBill.close,
                  }
                : undefined
            }
          />
        </div>
        {!savedOrder && (
          <PaymentSheet
            key={checkoutAttempt}
            open={showCheckout}
            checkoutFormId={checkoutFormId}
            onStart={() => {
              if (isDineIn) showPanel("checkout");
              else setPanel("checkout");
            }}
            onBack={() => leaveCheckout("order")}
            onDone={() => leaveCheckout("menu")}
          />
        )}
        {showTablePayment && savedOrder && (
          <CollectPaymentSheet
            inline
            verifyTableBill
            order={savedOrder}
            onClose={() => showPanel("order", "checkout-button")}
            onPaid={() => {
              tableBill.close();
              showPanel("menu", "order-button");
            }}
            onBillChanged={(figures) =>
              usePosStore.setState({ tableBill: { ...savedOrder, ...figures } })
            }
          />
        )}
        {showBills && canViewBills && (
          <UnpaidBillsPanel onBack={() => showPanel("menu", "bills-button")} />
        )}
      </aside>

      <LoyaltyRedeemModal open={showRedeem} onClose={() => setShowRedeem(false)} />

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

function MobileOrderButton({
  buttonRef,
  onOpen,
}: {
  buttonRef: React.Ref<HTMLButtonElement>;
  onOpen: () => void;
}) {
  const cart = usePosStore((s) => s.cart);
  const tableBill = usePosStore((s) => s.tableBill);
  const posSettings = usePosStore((s) => s.posSettings);
  const currencySymbol = posSettings?.currency_symbol || "Rs";
  const count = [...(tableBill?.items ?? []), ...cart].reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
  const draftTotal = usePosCartPricing().totalValue;
  const grandTotal = tableBill ? Number(tableBill.total_amount) : draftTotal;

  return (
    <div className="shrink-0 border-t border-border bg-card px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] min-[820px]:hidden">
      <button
        ref={buttonRef}
        type="button"
        onClick={onOpen}
        aria-controls="pos-order-ticket"
        className="flex min-h-[52px] w-full items-center gap-3 rounded-xl bg-primary px-4 py-2 text-left text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <ShoppingBag className="size-5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1">View order{count > 0 ? ` · ${count}` : ""}</span>
        {count > 0 && (
          <span className="numeric text-right">{formatCurrency(grandTotal, currencySymbol)}</span>
        )}
        <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
      </button>
    </div>
  );
}
