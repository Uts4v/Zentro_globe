import { useState, useRef } from "react";
import { paymentConfigOf, useMerchantSettings } from "../hooks/useMerchantSettings";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import { CURRENCIES } from "@/shared/lib/currency";
import { apiUrl } from "@/shared/lib/django-api-base";
import { uploadPaymentQr as uploadPaymentQrFile } from "@/shared/lib/image-upload";
import { toast } from "sonner";
import { Save, Loader2, Check, AlertTriangle, KeyRound, FileText } from "lucide-react";
import { ChangePasswordDialog } from "@/features/auth/components/ChangePasswordDialog";
import { FreeItemsSettings } from "../components/FreeItemsSettings";
import { ClearCacheRow } from "@/shared/components/ClearCacheControl";
import { CurrencySettings } from "../components/CurrencySettings";
import { TaxSettings } from "../components/TaxSettings";
import { ServiceChargeSettings } from "../components/ServiceChargeSettings";
import { NotificationSoundSettings } from "../components/NotificationSoundSettings";
import { PaymentMethodSettings } from "../components/PaymentMethodSettings";
import { PaymentQrSettings } from "../components/PaymentQrSettings";
import { MerchantSettingsSummary } from "../components/MerchantSettingsSummary";

export function MerchantSettingsPage() {
  const { profile, setProfile, saving, saved, error, setError, handleSave } = useMerchantSettings();
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [qrUploading, setQrUploading] = useState(false);
  const [qrDragOver, setQrDragOver] = useState(false);
  // Keep QR upload errors next to the upload controls, separate from save errors.
  const [qrError, setQrError] = useState("");
  const qrInputRef = useRef<HTMLInputElement>(null);

  if (!profile) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const taxComponents = profile.tax_components || [];
  const totalTaxRate = taxComponents.reduce((sum, c) => sum + (Number(c.rate) || 0), 0);

  function addTaxComponent() {
    setProfile((p) =>
      p
        ? {
            ...p,
            tax_components: [...(p.tax_components || []), { name: "", rate: 0 }],
          }
        : p,
    );
  }

  function removeTaxComponent(index: number) {
    setProfile((p) =>
      p
        ? {
            ...p,
            tax_components: (p.tax_components || []).filter((_, i) => i !== index),
          }
        : p,
    );
  }

  function updateTaxComponent(index: number, field: "name" | "rate", value: string) {
    setProfile((p) =>
      p
        ? {
            ...p,
            tax_components: (p.tax_components || []).map((c, i) =>
              i === index
                ? {
                    ...c,
                    [field]: field === "rate" ? Number.parseFloat(value) || 0 : value,
                  }
                : c,
            ),
          }
        : p,
    );
  }

  function applyPreset(preset: Array<{ name: string; rate: number }>) {
    setProfile((p) => (p ? { ...p, tax_components: preset } : p));
  }

  function handleCurrencyChange(code: string) {
    const currency = CURRENCIES.find((c) => c.code === code);
    if (!currency) return;
    setProfile((p) =>
      p
        ? {
            ...p,
            currency_code: currency.code,
            currency_symbol: currency.symbol,
          }
        : p,
    );
  }

  function acceptedMethods(): string[] {
    return profile?.accepted_payment_methods ?? [];
  }

  function togglePaymentMethod(key: string) {
    setError("");
    setProfile((p) => {
      if (!p) return p;
      const current = p.accepted_payment_methods || [];
      const on = current.includes(key);
      if (on && current.length === 1) {
        setError("Keep at least one payment method enabled.");
        return p;
      }
      // The backend refuses QR without an image; catch it here so the merchant
      // gets a useful message instead of a 400 after the fact.
      if (!on && key === "bank_qr" && !p.payment_qr_url) {
        setError("Upload a payment QR image before enabling QR payment.");
        return p;
      }
      return {
        ...p,
        accepted_payment_methods: on ? current.filter((k) => k !== key) : [...current, key],
        payment_qr_enabled: key === "bank_qr" ? !on : p.payment_qr_enabled,
      };
    });
  }

  function setPaymentLabel(key: string, value: string) {
    setProfile((p) => {
      if (!p) return p;
      const labels = { ...(p.payment_method_labels || {}) };
      if (value.trim()) labels[key] = value.trim();
      else delete labels[key];
      return { ...p, payment_method_labels: labels };
    });
  }

  async function uploadPaymentQr(file: File) {
    setQrUploading(true);
    setQrError("");
    try {
      const url = await uploadPaymentQrFile(file);
      setProfile((p) =>
        p
          ? {
              ...p,
              payment_qr_url: absoluteMediaUrl(url),
              payment_qr_name: p.payment_qr_name || "Bank QR",
            }
          : p,
      );
      toast.success("Payment QR uploaded. Remember to press Save to publish it.");
    } catch (e: any) {
      // The banner at the top of a long settings page is off-screen by the time
      // a merchant reaches the QR section, so surface the reason here too.
      const message = e?.message || "Could not upload the QR image.";
      setQrError(message);
      setError(message);
      toast.error(message);
    } finally {
      setQrUploading(false);
      if (qrInputRef.current) qrInputRef.current.value = "";
    }
  }

  function handleQrDrop(e: React.DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    setQrDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) uploadPaymentQr(file);
  }

  function absoluteMediaUrl(url: string): string {
    if (url.startsWith("http://") || url.startsWith("https://")) return url;
    return url.startsWith("/") ? apiUrl(url.replace(/^\/api\//, "")) : url;
  }

  async function removePaymentQr() {
    setError("");
    try {
      // Clearing the URL also disables QR, otherwise the merchant would be left
      // with a tender that has nothing to show the customer.
      const updated = await merchantApi.update({
        payment_qr_url: "",
        payment_qr_enabled: false,
        accepted_payment_methods: (profile?.accepted_payment_methods || []).filter(
          (k: string) => k !== "bank_qr",
        ),
      } as any);
      setProfile((p) => (p ? { ...p, ...paymentConfigOf(updated) } : p));
    } catch (e: any) {
      setError(e?.message || "Could not remove the QR image.");
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="workspace-heading">
        <div>
          <p className="workspace-kicker">Store administration</p>
          <h1 className="workspace-title">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage pricing, payments, and how this store operates.
          </p>
        </div>
      </div>

      <nav
        aria-label="Settings sections"
        className="flex flex-wrap gap-1 rounded-xl border border-border bg-card p-2"
      >
        {(
          [
            ["settings-currency", "Currency"],
            ["settings-tax", "Tax"],
            ["settings-receipts", "Receipts"],
            ["settings-payments", "Payments"],
            ["settings-account", "Account"],
            ["settings-browser", "This browser"],
          ] as const
        ).map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold text-primary hover:bg-accent"
          >
            {label}
          </a>
        ))}
      </nav>

      {/* ── Currency ──────────────────────────────────────────────────────── */}
      <CurrencySettings profile={profile} handleCurrencyChange={handleCurrencyChange} />

      {/* ── Tax Configuration ──────────────────────────────────────────────── */}
      <TaxSettings
        totalTaxRate={totalTaxRate}
        setProfile={setProfile}
        profile={profile}
        applyPreset={applyPreset}
        taxComponents={taxComponents}
        updateTaxComponent={updateTaxComponent}
        removeTaxComponent={removeTaxComponent}
        addTaxComponent={addTaxComponent}
      />

      {/* ── GST / Tax Identification ────────────────────────────────────────── */}
      <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-2">
          <FileText className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">
            GST / Tax Identification
          </h2>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          Enter your Goods and Services Tax (GST) or Tax Identification Number. It will
          automatically be displayed directly below your company name on every printed or downloaded
          bill, receipt, and invoice.
        </p>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">GST Number</label>
          <input
            type="text"
            placeholder="e.g. 27ABCDE1234F1Z5"
            value={profile.gst_number ?? ""}
            onChange={(e) => setProfile((p) => (p ? { ...p, gst_number: e.target.value } : p))}
            maxLength={50}
            className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
          />
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Leave blank if you do not have a GST number. When empty, the GST line will be hidden on
            all bills and receipts.
          </p>
        </div>
      </section>

      {/* ── Bill / Receipt ──────────────────────────────────────────────────── */}
      <section
        id="settings-receipts"
        className="scroll-mt-24 rounded-xl border border-border bg-card p-4 sm:p-6"
      >
        <div className="flex items-center gap-2 mb-2">
          <FileText className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">
            Bill / Receipt
          </h2>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          Control what customers see on printed and on-screen bills. Your store tagline (from Store
          details) is printed directly under your store name on every bill.
        </p>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Custom message on bill
          </label>
          <textarea
            rows={3}
            placeholder="e.g. Thank you for dining with us! No refunds on prepared food."
            value={profile.receipt_footer_text ?? ""}
            onChange={(e) =>
              setProfile((p) => (p ? { ...p, receipt_footer_text: e.target.value } : p))
            }
            maxLength={255}
            className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink resize-y"
          />
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Printed at the bottom center of every bill and receipt. Leave blank to hide it — no
            empty section is shown.
          </p>
        </div>
      </section>

      {/* ── Service charge ─────────────────────────────────────────────────── */}
      <ServiceChargeSettings profile={profile} setProfile={setProfile} />

      {/* ── Free items ─────────────────────────────────────────────────────── */}
      <FreeItemsSettings
        enabled={Boolean(profile.free_items_enabled)}
        pinSet={Boolean(profile.free_item_pin_set)}
        onChange={(next) => setProfile((p) => (p ? { ...p, ...next } : p))}
      />

      {/* ── Notification sounds ───────────────────────────────────────────── */}
      <NotificationSoundSettings profile={profile} setProfile={setProfile} />

      {/* ── Payment methods ────────────────────────────────────────────────── */}
      <PaymentMethodSettings
        acceptedMethods={acceptedMethods}
        profile={profile}
        togglePaymentMethod={togglePaymentMethod}
        setPaymentLabel={setPaymentLabel}
      />

      {/* ── Payment QR ─────────────────────────────────────────────────────── */}
      <PaymentQrSettings
        profile={profile}
        setProfile={setProfile}
        qrInputRef={qrInputRef}
        uploadPaymentQr={uploadPaymentQr}
        setQrDragOver={setQrDragOver}
        handleQrDrop={handleQrDrop}
        qrUploading={qrUploading}
        qrDragOver={qrDragOver}
        removePaymentQr={removePaymentQr}
        setQrError={setQrError}
        setError={setError}
        qrError={qrError}
      />

      {/* ── Summary ──────────────────────────────────────────────────────── */}
      <MerchantSettingsSummary profile={profile} taxComponents={taxComponents} acceptedMethods={acceptedMethods} />

      {/* ── Account security ────────────────────────────────────────────── */}
      <section
        id="settings-account"
        className="scroll-mt-24 rounded-xl border border-border bg-card p-4 sm:p-6"
      >
        <h2 className="mb-4 text-sm font-bold text-foreground uppercase tracking-wider">
          Account Security
        </h2>
        <button
          onClick={() => setChangePasswordOpen(true)}
          className="flex w-full items-center gap-3 rounded-2xl bg-mist px-4 py-3 text-left transition-opacity hover:opacity-80"
        >
          <KeyRound className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="flex-1">
            <span className="block text-sm font-medium text-foreground">Change password</span>
            <span className="block text-xs text-muted-foreground">
              Update the password you use to sign in to Zentro
            </span>
          </span>
        </button>
      </section>

      {/* ── This browser ───────────────────────────────────────────────── */}
      <section
        id="settings-browser"
        className="scroll-mt-24 rounded-xl border border-border bg-card p-4 sm:p-6"
      >
        <h2 className="mb-4 text-sm font-bold text-foreground uppercase tracking-wider">
          This Browser
        </h2>
        <p className="mb-4 text-xs text-muted-foreground">
          A POS terminal keeps a copy of your menu, tables and staff so it can keep selling when the
          internet goes. If a terminal is showing an old menu, or was left signed in by someone
          else, clear what this browser has saved.
        </p>
        <ClearCacheRow />
      </section>

      {/* ── Save ──────────────────────────────────────────────────────── */}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-sm sm:px-4">
        {error ? (
          <p role="alert" className="flex min-w-0 items-center gap-2 text-sm text-destructive">
            <AlertTriangle className="size-4 shrink-0" /> {error}
          </p>
        ) : (
          <p role="status" className="text-sm text-muted-foreground">
            {saved ? "Settings saved." : "Changes apply across the store."}
          </p>
        )}
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : saved ? (
            <Check className="h-4 w-4" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saving ? "Saving…" : saved ? "Saved" : "Save settings"}
        </button>
      </div>

      <ChangePasswordDialog
        merchant
        open={changePasswordOpen}
        onOpenChange={setChangePasswordOpen}
      />
    </div>
  );
}
