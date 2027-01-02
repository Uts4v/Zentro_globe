// Merchant → Accounts: one place to see money in, money out and what is owed.
//   Overview · Cash · Online payments · Bank · Suppliers · Salaries · Expenses
// Sales come from the POS payment records; this page only adds what the POS
// does not know (expenses, supplier and salary payments, bank transfers).
import { useState } from "react";

import { Settings2 } from "lucide-react";

import { Button } from "@/shared/components/ui/button";

import { ErrorBlock, Field, FilterChips, ListSkeleton, ScreenHeader, errorMessage, inputCls } from "@/features/inventory/components/bits";
import { type EntryKind, type Period } from "@/features/accounts/api/finance";
import { SalariesTab, SuppliersTab } from "../components/People";
import { EntryDialog, PRESETS, fmtDay, presetPeriod, todayIso, type EntryPreset, type PresetKey } from "../components/shared";
import { useFinanceSettings, useFinanceSummary } from "../hooks/useFinanceQueries";
import { Overview } from "../components/AccountOverview";
import { BookTab, OnlineTab, ExpensesTab } from "../components/AccountActivityTabs";
import { OpeningDialog } from "../components/OpeningBalancesDialog";

type Tab = "overview" | "cash" | "online" | "bank" | "suppliers" | "salaries" | "expenses";

const TABS: { value: Tab; label: string }[] = [
  { value: "overview", label: "Overview" },
  { value: "cash", label: "Cash" },
  { value: "online", label: "Online payments" },
  { value: "bank", label: "Bank" },
  { value: "suppliers", label: "Suppliers" },
  { value: "salaries", label: "Salaries" },
  { value: "expenses", label: "Expenses" },
];

export function AccountsPage() {
  const [tab, setTab] = useState<Tab>("overview");
  const [preset, setPreset] = useState<PresetKey>("month");
  const [custom, setCustom] = useState<Period>(() => presetPeriod("month"));
  const period = preset === "custom" ? custom : presetPeriod(preset);
  const settings = useFinanceSettings();
  const summary = useFinanceSummary(period);
  const symbol = summary.data?.currency_symbol ?? "Rs";
  const canManage = settings.data?.can_manage ?? false;
  const [entry, setEntry] = useState<EntryPreset | null>(null);
  const [showOpening, setShowOpening] = useState(false);
  const usesPeriod = tab !== "suppliers" && tab !== "salaries";
  const record = (kind: EntryKind) => setEntry({ kind });

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <ScreenHeader
        title="Accounts"
        subtitle="Money in, money out and what you still owe."
        action={
          canManage && (
            <Button variant="outline" className="h-11" onClick={() => setShowOpening(true)}>
              <Settings2 className="mr-1.5 h-4 w-4" /> Opening balances
            </Button>
          )
        }
      />

      <FilterChips label="Section" value={tab} options={TABS} onChange={setTab} />

      {usesPeriod && (
        <div className="space-y-3 rounded-2xl border border-border bg-card p-3">
          <FilterChips label="Period" value={preset} options={PRESETS} onChange={setPreset} />
          {preset === "custom" && (
            <div className="flex flex-wrap gap-3">
              <Field label="From" htmlFor="acc-from" className="w-44">
                <input
                  id="acc-from"
                  type="date"
                  max={custom.to}
                  value={custom.from}
                  onChange={(e) => e.target.value && setCustom((p) => ({ ...p, from: e.target.value }))}
                  className={inputCls}
                />
              </Field>
              <Field label="To" htmlFor="acc-to" className="w-44">
                <input
                  id="acc-to"
                  type="date"
                  min={custom.from}
                  max={todayIso()}
                  value={custom.to}
                  onChange={(e) => e.target.value && setCustom((p) => ({ ...p, to: e.target.value }))}
                  className={inputCls}
                />
              </Field>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Showing {fmtDay(period.from)} to {fmtDay(period.to)}
          </p>
        </div>
      )}

      {tab === "overview" &&
        (summary.isLoading ? (
          <ListSkeleton rows={5} />
        ) : summary.isError || !summary.data ? (
          <ErrorBlock
            message={errorMessage(summary.error, "Could not load the accounts.")}
            onRetry={() => summary.refetch()}
          />
        ) : (
          <Overview data={summary.data} symbol={symbol} canManage={canManage} onRecord={record} />
        ))}
      {tab === "cash" && (
        <BookTab account="cash" period={period} symbol={symbol} canManage={canManage} onRecord={record} />
      )}
      {tab === "bank" && (
        <BookTab account="bank" period={period} symbol={symbol} canManage={canManage} onRecord={record} />
      )}
      {tab === "online" && <OnlineTab period={period} symbol={symbol} />}
      {tab === "suppliers" && (
        <SuppliersTab symbol={symbol} settings={settings.data} canManage={canManage} />
      )}
      {tab === "salaries" && (
        <SalariesTab symbol={symbol} settings={settings.data} canManage={canManage} />
      )}
      {tab === "expenses" && (
        <ExpensesTab period={period} symbol={symbol} canManage={canManage} onRecord={record} />
      )}

      {entry && (
        <EntryDialog preset={entry} settings={settings.data} symbol={symbol} onClose={() => setEntry(null)} />
      )}
      {showOpening && settings.data && (
        <OpeningDialog settings={settings.data} symbol={symbol} onClose={() => setShowOpening(false)} />
      )}
    </div>
  );
}
