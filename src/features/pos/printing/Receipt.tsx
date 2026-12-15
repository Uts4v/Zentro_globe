import { useRef } from "react";
import { PosReceiptData } from "../api";
import { formatCurrency } from "@/shared/lib/currency";
import { paymentMethodLabel } from "@/shared/lib/payment-methods";
import { receiptToEscPos } from "./escpos";
import { dispatchPrint } from "./print-bridge";
import { tableLabel } from "./table-label";
import {
  LOGO_PX,
  TICKET_FONT,
  TICKET_MARGIN,
  TICKET_WIDTH,
  type TicketPaper,
} from "./ticket-style";

function formatDate(iso: string | null) {
  if (!iso) return "-";
  const d = new Date(iso);
  return d.toLocaleString("en-MY", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const DIVIDER = "--------------------------------";

interface ReceiptProps {
  data: PosReceiptData;
  printSize?: TicketPaper;
  showPrintButton?: boolean;
  currencySymbol?: string;
}

export default function Receipt({
  data,
  printSize = "80mm",
  showPrintButton = true,
  currencySymbol = "Rs",
}: ReceiptProps) {
  const receiptRef = useRef<HTMLDivElement>(null);

  const handlePrint = async () => {
    // Routed printers (e.g. reception only) get the bill silently via the
    // print bridge; the popup below is the fallback when none are configured.
    const { mode } = await dispatchPrint("bill", (paper) => receiptToEscPos(data, paper));
    if (mode === "bridge") return;

    if (!receiptRef.current) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    // Type sizes mirror the KOT scale so both documents of a single order read
    // at the same size on the counter.
    const baseFont = printSize === "58mm" ? "13px" : printSize === "80mm" ? "14px" : "14px";
    const width = TICKET_WIDTH[printSize];

    const printCSS = `
      @page { size: ${printSize} auto; margin: ${TICKET_MARGIN[printSize]}; }
      * { box-sizing: border-box; }
      body {
        font-family: ${TICKET_FONT};
        font-size: ${baseFont};
        line-height: 1.3;
        margin: 0; padding: 0;
        color: #000; background: #fff;
        width: ${width};
      }
      .receipt-wrap { width: 100%; }
      .receipt-center, .text-center { text-align: center !important; }
      .receipt-header {
        width: 100% !important;
        margin: 0 auto 6px auto !important;
        text-align: center !important;
      }
      .receipt-header * {
        text-align: center !important;
      }
      .receipt-header p {
        margin: 2px 0 !important;
        text-align: center !important;
        width: 100% !important;
      }
      .receipt-logo {
        display: block !important;
        margin: 0 auto 4px auto !important;
        object-fit: contain;
      }
      .receipt-merchant-name {
        font-size: 1.2em !important;
        font-weight: bold !important;
        letter-spacing: 0.04em !important;
        margin: 0 0 2px 0 !important;
        text-align: center !important;
      }
      .receipt-tagline {
        font-size: 0.92em !important;
        font-style: italic !important;
        color: #333 !important;
        margin: 1px 0 2px 0 !important;
        text-align: center !important;
      }
      .receipt-custom-text {
        font-size: 0.95em !important;
        margin: 4px 0 0 0 !important;
        text-align: center !important;
        white-space: pre-wrap !important;
      }
      .receipt-gst {
        font-size: 0.92em !important;
        font-weight: bold !important;
        margin: 2px 0 !important;
        text-align: center !important;
      }
      .receipt-address, .receipt-phone {
        font-size: 0.88em !important;
        color: #333 !important;
        margin: 2px 0 !important;
        text-align: center !important;
      }
      .receipt-bold { font-weight: bold; }
      .receipt-line { display: flex; justify-content: space-between; gap: 8px; width: 100%; }
      .receipt-line > span:last-child { text-align: right; }
      .receipt-divider { border: none; border-top: 1px dashed #000; margin: 5px 0; width: 100%; }
      .receipt-divider-thick { border: none; border-top: 2px solid #000; margin: 7px 0; width: 100%; }
      .receipt-item-row { display: flex; justify-content: space-between; gap: 8px; }
      .receipt-item-row > span:last-child { text-align: right; white-space: nowrap; }
      .receipt-total-row { display: flex; justify-content: space-between; gap: 8px; font-weight: bold; font-size: 150%; }
      .receipt-total-row > span:last-child { text-align: right; white-space: nowrap; }
      .receipt-subtext { font-size: 0.85em; color: #333; }
      .receipt-footer { margin-top: 8px; text-align: center; font-size: 0.95em; }
      .receipt-offline-badge {
        display: inline-block; border: 1px solid #000; padding: 1px 4px;
        font-size: 0.85em; margin-top: 4px;
      }
      @media print {
        html, body { width: ${width}; }
        .no-print { display: none !important; }
      }
    `;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html><head><title>Receipt #${data.order_number}</title>
      <style>${printCSS}</style></head>
      <body>
        <div class="receipt-wrap">
          ${receiptRef.current.innerHTML}
        </div>
      </body></html>
    `);
    printWindow.document.close();
    setTimeout(() => printWindow.print(), 300);
  };

  const merchantName = data.merchant?.name || "ZENTRO";
  const merchantTagline = data.merchant?.tagline?.trim();
  const customFooterText = data.merchant?.footer_text?.trim();
  const receiptTable = tableLabel(data.table?.name, data.table?.number);

  return (
    <div className="relative">
      {showPrintButton && (
        <button
          onClick={handlePrint}
          className="no-print mb-3 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-[var(--primary-hover)]"
        >
          Print {data.type === "receipt" ? "Receipt" : "Bill"}
        </button>
      )}

      <div
        ref={receiptRef}
        className={`receipt-print receipt-${printSize} rounded border border-neutral-300 bg-white p-4 font-mono text-sm text-black`}
      >
        {/* ── Header ── */}
        <div
          className="receipt-header receipt-center text-center space-y-0.5"
          style={{ textAlign: "center", width: "100%", margin: "0 auto 6px auto" }}
        >
          {data.merchant?.logo_url && (
            <img
              src={data.merchant.logo_url}
              alt=""
              className="receipt-logo mx-auto mb-1 object-contain"
              style={{
                height: LOGO_PX,
                width: LOGO_PX,
                display: "block",
                marginLeft: "auto",
                marginRight: "auto",
                marginBottom: "4px",
              }}
              crossOrigin="anonymous"
            />
          )}
          <p
            className="receipt-merchant-name text-lg font-bold tracking-wide"
            style={{
              textAlign: "center",
              fontWeight: "bold",
              fontSize: "16px",
              letterSpacing: "0.025em",
              margin: "0 0 2px 0",
              lineHeight: 1.25,
            }}
          >
            {merchantName}
          </p>
          {merchantTagline ? (
            <p
              className="receipt-tagline text-[13px] italic text-neutral-600"
              style={{
                textAlign: "center",
                fontSize: "12px",
                fontStyle: "italic",
                color: "#333",
                margin: "1px 0 2px 0",
                lineHeight: 1.25,
              }}
            >
              {merchantTagline}
            </p>
          ) : null}
          {data.merchant?.gst_number ? (
            <p
              className="receipt-gst text-[13px] font-semibold text-black"
              style={{
                textAlign: "center",
                fontWeight: "600",
                fontSize: "12px",
                margin: "2px 0",
                lineHeight: 1.25,
              }}
            >
              GST: {data.merchant.gst_number}
            </p>
          ) : null}
          {data.merchant?.address && (
            <p
              className="receipt-address text-[13px] text-neutral-600"
              style={{
                textAlign: "center",
                fontSize: "12px",
                color: "#444",
                margin: "2px 0",
                lineHeight: 1.25,
              }}
            >
              {data.merchant.address}
            </p>
          )}
          {data.merchant?.phone && (
            <p
              className="receipt-phone text-[13px] text-neutral-600"
              style={{
                textAlign: "center",
                fontSize: "12px",
                color: "#444",
                margin: "2px 0",
                lineHeight: 1.25,
              }}
            >
              Phone: {data.merchant.phone}
            </p>
          )}
        </div>

        <hr className="receipt-divider my-2" />

        {/* ── Order info ── */}
        <div className="space-y-0.5 text-[13px]">
          <div className="receipt-line">
            <span>Order</span>
            <span className="receipt-bold">{data.order_number}</span>
          </div>
          {data.kot_number && (
            <div className="receipt-line">
              <span>KOT</span>
              <span className="receipt-bold">#{String(data.kot_number).padStart(3, "0")}</span>
            </div>
          )}
          <div className="receipt-line">
            <span>Date</span>
            <span>{formatDate(data.created_at || data.client_created_at)}</span>
          </div>
          <div className="receipt-line">
            <span>Type</span>
            <span className="capitalize">{data.fulfillment_type}</span>
          </div>
          {receiptTable && (
            <div className="receipt-line">
              <span>Table</span>
              <span>{receiptTable}</span>
            </div>
          )}
          {data.customer_name && (
            <div className="receipt-line">
              <span>Customer</span>
              <span>{data.customer_name}</span>
            </div>
          )}
          {data.worker_name && (
            <div className="receipt-line">
              <span>Served by</span>
              <span>{data.worker_name}</span>
            </div>
          )}
        </div>

        <hr className="receipt-divider-thick my-2" />

        {/* ── Items ── */}
        <div className="space-y-1">
          {data.items.map((item, i) => (
            <div key={i}>
              <div className="receipt-item-row text-[15px]">
                <span className="receipt-bold">
                  {item.quantity}x {item.name}
                  {item.is_custom ? <span className="text-[11px] opacity-70"> (custom)</span> : null}
                </span>
                <span>
                  {Number(item.price) === 0
                    ? "FREE"
                    : formatCurrency(item.subtotal, currencySymbol)}
                </span>
              </div>
              {item.quantity > 1 && Number(item.price) > 0 && (
                <div className="receipt-subtext text-right">
                  @ {formatCurrency(item.price, currencySymbol)} each
                </div>
              )}
            </div>
          ))}
        </div>

        <hr className="receipt-divider my-2" />

        {/* ── Totals ── */}
        <div className="space-y-0.5 text-[13px]">
          <div className="receipt-line">
            <span>Subtotal</span>
            <span>
              {formatCurrency(
                Number(data.item_discount_total) > 0
                  ? data.list_subtotal ?? data.subtotal
                  : data.subtotal,
                currencySymbol,
              )}
            </span>
          </div>
          {Number(data.item_discount_total) > 0 && (
            <div className="receipt-line text-green-700">
              <span>Item discounts</span>
              <span>-{formatCurrency(data.item_discount_total ?? 0, currencySymbol)}</span>
            </div>
          )}
          {data.discounts
            .filter((d) => Number(d.amount) > 0)
            .map((d, i) => (
              <div key={i} className="receipt-line text-green-700">
                <span>
                  {d.label && d.label !== "Discount" ? d.label : "Discount"}{" "}
                  {d.type === "percentage" ? `(${d.value}%)` : ""}
                </span>
                <span>-{formatCurrency(d.amount, currencySymbol)}</span>
              </div>
            ))}
          {Number(data.discount_amount) > 0 && data.discounts.length === 0 && (
            <div className="receipt-line text-green-700">
              <span>Discount</span>
              <span>-{formatCurrency(data.discount_amount, currencySymbol)}</span>
            </div>
          )}
          {data.charges && data.charges.length > 0
            ? data.charges.map((c, i) => (
              <div key={i} className="receipt-line">
                <span>{c.label}</span>
                <span>{formatCurrency(c.amount, currencySymbol)}</span>
              </div>
            ))
            : Number(data.service_charge) > 0 && (
              <div className="receipt-line">
                <span>Service Charge</span>
                <span>{formatCurrency(data.service_charge, currencySymbol)}</span>
              </div>
            )}
          {Number(data.taxable_amount ?? 0) > 0 &&
            (Number(data.discount_amount) > 0 || Number(data.service_charge) > 0) && (
              <div className="receipt-line">
                <span>Taxable Amount</span>
                <span>{formatCurrency(data.taxable_amount ?? 0, currencySymbol)}</span>
              </div>
            )}
          {(data.tax_breakdown?.length ?? 0) > 0 &&
            (data.tax_breakdown ?? []).map((tax, i) => (
              <div key={i} className="receipt-line">
                <span>
                  {tax.name} ({tax.rate}%){data.prices_include_tax ? " incl." : ""}
                </span>
                <span>{formatCurrency(tax.amount, currencySymbol)}</span>
              </div>
            ))}
          <hr className="receipt-divider-thick my-2" />
          <div className="receipt-total-row">
            <span>TOTAL</span>
            <span>{formatCurrency(data.total_amount, currencySymbol)}</span>
          </div>
        </div>

        {/* ── Payments (receipt only) ── */}
        {data.type === "receipt" && data.payments.length > 0 && (
          <>
            <hr className="receipt-divider my-2" />
            <div className="space-y-0.5 text-[13px]">
              <p className="receipt-bold text-[15px]">Payment</p>
              {data.payments.map((p, i) => (
                <div key={i} className="receipt-line">
                  <span>{paymentMethodLabel(p.method)}</span>
                  <span>{formatCurrency(p.amount, currencySymbol)}</span>
                </div>
              ))}
              <div className="receipt-line">
                <span>Paid</span>
                <span>{formatCurrency(data.total_paid, currencySymbol)}</span>
              </div>
              {Number(data.change) > 0 && (
                <div className="receipt-line receipt-bold">
                  <span>Change</span>
                  <span>{formatCurrency(data.change, currencySymbol)}</span>
                </div>
              )}
              <div className="receipt-line">
                <span>Payment Status</span>
                <span className="receipt-bold uppercase">{data.payment_status}</span>
              </div>
            </div>
          </>
        )}

        {/* ── Footer ── */}
        <hr className="receipt-divider my-2" />
        <div className="receipt-footer text-xs">
          {data.payment_status !== "paid" && data.payment_status !== "fulfilled" ? (
            <p className="receipt-bold">** AWAITING PAYMENT **</p>
          ) : (
            <p className="receipt-bold">.</p>
          )}
          {data.is_offline_receipt && data.sync_status !== "synced" && (
            <span className="receipt-offline-badge">OFFLINE - Pending Sync</span>
          )}
          {customFooterText ? (
            <p className="receipt-custom-text mt-1 whitespace-pre-wrap text-center">
              {customFooterText}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
