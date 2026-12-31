import type { MerchantProfile, PaymentQrEntry } from "@/shared/lib/auth";
import { Loader2, Trash2, AlertTriangle, QrCode, Upload } from "lucide-react";
import { useRef, type Dispatch, type SetStateAction, type RefObject } from "react";
import { MAX_PAYMENT_QRS, paymentQrsOf } from "../hooks/useMerchantSettings";

type PaymentQrSettingsProps = {
  profile: MerchantProfile;
  setProfile: Dispatch<SetStateAction<MerchantProfile | null>>;
  qrInputRef: RefObject<HTMLInputElement | null>;
  uploadPaymentQr: (file: File, replaceId?: string) => Promise<void>;
  setQrDragOver: Dispatch<SetStateAction<boolean>>;
  handleQrDrop: (e: React.DragEvent<HTMLButtonElement>) => void;
  qrUploading: boolean;
  qrDragOver: boolean;
  removePaymentQr: (qrId: string) => void;
  setQrError: Dispatch<SetStateAction<string>>;
  setError: Dispatch<SetStateAction<string>>;
  qrError: string;
};

export function PaymentQrSettings({
  profile,
  setProfile,
  qrInputRef,
  uploadPaymentQr,
  setQrDragOver,
  handleQrDrop,
  qrUploading,
  qrDragOver,
  removePaymentQr,
  setQrError,
  setError,
  qrError,
}: PaymentQrSettingsProps) {
  const replaceTargetRef = useRef<string | null>(null);
  const qrs = paymentQrsOf(profile);
  const atLimit = qrs.length >= MAX_PAYMENT_QRS;

  function updateQr(
    id: string,
    patch: Partial<Pick<PaymentQrEntry, "name" | "account_name" | "instructions">>,
  ) {
    setProfile((p) =>
      p
        ? {
            ...p,
            payment_qrs: paymentQrsOf(p).map((qr) => (qr.id === id ? { ...qr, ...patch } : qr)),
          }
        : p,
    );
  }

  function openPicker(replaceId?: string) {
    if (!replaceId && atLimit) {
      const message = `You can add up to ${MAX_PAYMENT_QRS} payment QRs.`;
      setQrError(message);
      setError(message);
      return;
    }
    replaceTargetRef.current = replaceId ?? null;
    qrInputRef.current?.click();
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <div className="mb-1 flex items-center gap-2">
        <QrCode className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">Payment QRs</h2>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        Add each payment app's QR, such as eSewa, Khalti or Fonepay. Staff choose which QR to show
        the customer in the POS payment sheet. Drop a file on the button or click to browse. PNG,
        JPEG, WEBP and SVG all work - vector files are converted to a sharp PNG on the server, and
        each image is kept at full size so it stays scannable.
      </p>

      <input
        ref={qrInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const replaceId = replaceTargetRef.current ?? undefined;
          replaceTargetRef.current = null;
          if (file) uploadPaymentQr(file, replaceId);
        }}
      />

      {qrs.length === 0 ? (
        <div className="flex items-center gap-4 rounded-2xl border border-dashed border-border px-4 py-5 text-muted-foreground">
          <QrCode className="h-8 w-8 shrink-0 opacity-40" />
          <p className="text-xs">
            No payment QR added yet. Add one to offer QR payments at the POS.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {qrs.map((qr) => (
            <div key={qr.id} className="rounded-2xl border border-border p-3">
              <div className="flex items-start gap-3">
                <div className="shrink-0">
                  <img
                    src={qr.url}
                    alt={`${qr.name || "Payment"} QR code`}
                    className="h-24 w-24 rounded-xl border border-border bg-white object-contain p-1"
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-muted-foreground">
                      Label
                    </span>
                    <input
                      value={qr.name}
                      onChange={(e) => updateQr(qr.id, { name: e.target.value })}
                      placeholder="e.g. eSewa, Khalti, Fonepay"
                      maxLength={80}
                      className="w-full rounded-xl border border-border bg-mist/50 px-3 py-1.5 text-sm focus:border-ink focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-muted-foreground">
                      Account name
                    </span>
                    <input
                      value={qr.account_name}
                      onChange={(e) => updateQr(qr.id, { account_name: e.target.value })}
                      placeholder="e.g. Zentro Cafe Sdn Bhd"
                      maxLength={120}
                      className="w-full rounded-xl border border-border bg-mist/50 px-3 py-1.5 text-sm focus:border-ink focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-muted-foreground">
                      Instructions for the customer
                    </span>
                    <textarea
                      value={qr.instructions}
                      onChange={(e) => updateQr(qr.id, { instructions: e.target.value })}
                      rows={2}
                      maxLength={255}
                      placeholder="Scan with the app, then show us the confirmation."
                      className="w-full resize-none rounded-xl border border-border bg-mist/50 px-3 py-1.5 text-sm focus:border-ink focus:outline-none"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openPicker(qr.id)}
                      disabled={qrUploading}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-mist disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Replace image
                    </button>
                    <button
                      type="button"
                      onClick={() => removePaymentQr(qr.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => openPicker()}
          onDragOver={(e) => {
            e.preventDefault();
            setQrDragOver(true);
          }}
          onDragLeave={() => setQrDragOver(false)}
          onDrop={handleQrDrop}
          disabled={qrUploading || atLimit}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium text-foreground transition-colors disabled:opacity-50 ${
            qrDragOver ? "border-ember bg-ember/10" : "border-border hover:bg-mist"
          }`}
        >
          {qrUploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {qrUploading
            ? "Uploading…"
            : qrDragOver
              ? "Drop to upload"
              : qrs.length === 0
                ? "Upload QR"
                : "Add another QR"}
        </button>
        {qrs.length > 0 && (
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs text-foreground">
            <input
              type="checkbox"
              checked={!!profile.payment_qr_enabled}
              onChange={(e) => {
                const on = e.target.checked;
                if (on && paymentQrsOf(profile).length === 0) {
                  const message = "Upload a payment QR image before enabling QR payment.";
                  setQrError(message);
                  setError(message);
                  return;
                }
                setQrError("");
                setProfile((p) => (p ? { ...p, payment_qr_enabled: on } : p));
              }}
              className="h-4 w-4 rounded border-border accent-ink"
            />
            Show QR payments to customers
          </label>
        )}
      </div>
      {atLimit && !qrUploading && (
        <p className="mt-2 text-[11px] text-muted-foreground">
          You have added the maximum of {MAX_PAYMENT_QRS} payment QRs.
        </p>
      )}
      {qrUploading && (
        <p className="mt-2 text-[11px] text-muted-foreground">
          Uploading… the image is kept at full size so it stays scannable.
        </p>
      )}
      {qrError && !qrUploading && (
        <p className="mt-2 flex items-start gap-1.5 text-[11px] text-rose-600">
          <AlertTriangle className="mt-px h-3 w-3 shrink-0" />
          <span>{qrError}</span>
        </p>
      )}
    </section>
  );
}
