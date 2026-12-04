import { useMerchantReports } from "../hooks/useMerchantReports";
import { useState } from "react";
import { Loader2, Download, AlertTriangle, RefreshCw } from "lucide-react";
import {
  DateRangeSelector,
  getDefaultDateRange,
  type DateRange,
} from "@/shared/components/DateRangeSelector";
import {
  reportsApi,
} from "@/features/reports/api/reports";
import { useAuth } from "@/shared/lib/auth";



import { FiscalTab } from "../components/FiscalReportTab";
import { SalesReportOverview } from "../components/SalesReportOverview";
import { PaymentReportOverview } from "../components/PaymentReportOverview";
import { TaxReportOverview } from "../components/TaxReportOverview";
import { SoldItemsReport } from "../components/SoldItemsReport";

type Tab = "overview" | "payments" | "tax" | "items" | "fiscal";

export function MerchantReportsPage() {
  const { merchantProfile } = useAuth();
  const [dateRange, setDateRange] = useState<DateRange>(getDefaultDateRange());
  const [activeTab, setActiveTab] = useState<Tab>("overview");

  const { salesData, paymentData, loading, error, setError, refreshing, loadData } = useMerchantReports(dateRange);
  const [exporting, setExporting] = useState(false);

  const sym = merchantProfile?.currency_symbol || salesData?.currency_symbol || "Rs";
  const taxLabel = merchantProfile?.tax_components?.length
    ? merchantProfile.tax_components
        .filter((c) => (c.rate as number) > 0)
        .map((c) => c.name)
        .join(" + ")
    : salesData?.tax_label || "Tax";

  async function handleExport(type: "csv" | "pdf", reportType: string) {
    const params = {
      date_from: dateRange.dateFrom,
      date_to: dateRange.dateTo,
      type: reportType,
    };
    setExporting(true);
    try {
      if (type === "csv") await reportsApi.exportCsv(params);
      else await reportsApi.exportPdf(params);
    } catch (e: any) {
      setError(e?.message || "Export failed");
    } finally {
      setExporting(false);
    }
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "payments", label: "Payments" },
    { key: "tax", label: "Tax" },
    { key: "items", label: "Items" },
    { key: "fiscal", label: "Fiscal" },
  ];

  const ov = salesData?.overview;
  const cashOnline = salesData?.cash_online;
  const taxSum = salesData?.tax_summary;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="workspace-heading">
        <div>
          <p className="workspace-kicker">Business records</p>
          <h1 className="workspace-title">Sales & reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review and export sales, payments, and tax.
          </p>
        </div>
        <DateRangeSelector value={dateRange} onChange={setDateRange} />
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : !salesData ? null : (
        <>
          {/* Export / refresh actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                disabled={refreshing || loading}
                onClick={() => loadData(true)}
                className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 disabled:opacity-50 transition-colors"
                title="Refresh report data"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-ember" : ""}`}
                />
                Refresh
              </button>
              <button
                disabled={exporting}
                onClick={() => handleExport("csv", activeTab === "fiscal" ? "fiscal" : activeTab)}
                className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 disabled:opacity-50"
              >
                {exporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                CSV
              </button>
              <button
                disabled={exporting}
                onClick={() => handleExport("pdf", activeTab === "fiscal" ? "fiscal" : activeTab)}
                className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 disabled:opacity-50"
              >
                {exporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                PDF
              </button>
            </div>
          </div>

          {/* Tab bar */}
          <div className="flex gap-1 overflow-x-auto" role="tablist">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  activeTab === tab.key
                    ? "bg-primary text-primary-foreground"
                    : "bg-mist text-muted-foreground hover:bg-mist/80"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* ── OVERVIEW TAB ─────────────────────────────────────────────── */}
          {activeTab === "overview" && (
            <SalesReportOverview
              ov={ov}
              sym={sym}
              taxLabel={taxLabel}
              cashOnline={cashOnline}
              salesData={salesData}
            />
          )}

          {/* ── PAYMENTS TAB ────────────────────────────────────────────── */}
          {activeTab === "payments" && paymentData && (
            <PaymentReportOverview paymentData={paymentData} sym={sym} ov={ov} />
          )}

          {/* ── TAX TAB ──────────────────────────────────────────────────── */}
          {activeTab === "tax" && taxSum && (
            <TaxReportOverview
              taxLabel={taxLabel}
              taxSum={taxSum}
              sym={sym}
              ov={ov}
            />
          )}

          {/* ── ITEMS TAB ───────────────────────────────────────────────── */}
          {activeTab === "items" && salesData && (
            <SoldItemsReport salesData={salesData} sym={sym} />
          )}

          {/* ── FISCAL TAB ──────────────────────────────────────────────── */}
          {activeTab === "fiscal" && (
            <FiscalTab dateFrom={dateRange.dateFrom} dateTo={dateRange.dateTo} sym={sym} />
          )}
        </>
      )}
    </div>
  );
}
