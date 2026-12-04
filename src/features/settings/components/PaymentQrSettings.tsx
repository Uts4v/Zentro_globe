import type { MerchantProfile } from "@/shared/lib/auth";
import { Loader2, Trash2, AlertTriangle, QrCode, Upload } from "lucide-react";
import type { Dispatch, SetStateAction, RefObject } from "react";

type PaymentQrSettingsProps = {
  profile: MerchantProfile;
  setProfile: Dispatch<SetStateAction<MerchantProfile | null>>;
  qrInputRef: RefObject<HTMLInputElement | null>;
  uploadPaymentQr: (file: File) => Promise<void>;
  setQrDragOver: Dispatch<SetStateAction<boolean>>;
  handleQrDrop: (e: React.DragEvent<HTMLButtonElement>) => void;
  qrUploading: boolean;
  qrDragOver: boolean;
  removePaymentQr: () => Promise<void>;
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
  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <div className="mb-1 flex items-center gap-2">
        <QrCode className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">Payment QR</h2>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        Shown to the customer in the POS payment sheet. Drop a file on the button or click to
        browse. PNG, JPEG, WEBP and SVG all work - vector files are converted to a sharp PNG on the
        server, and the image is kept at full size so it stays scannable.
      </p>

      <div className="flex items-start gap-4">
        {profile.payment_qr_url ? (
          <div className="shrink-0">
            <img
              src={profile.payment_qr_url}
              alt="Payment QR code"
              className="h-32 w-32 rounded-xl border border-border bg-white object-contain p-1"
            />
          </div>
        ) : (
          <div className="grid h-32 w-32 shrink-0 place-items-center rounded-xl border border-dashed border-border text-muted-foreground">
            <QrCode className="h-8 w-8 opacity-40" />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Label shown with the QR
            </label>
            <input
              value={profile.payment_qr_name ?? ""}
              onChange={(e) =>
                setProfile((p) => (p ? { ...p, payment_qr_name: e.target.value } : p))
              }
              placeholder="e.g. Fonepay QR"
              maxLength={60}
              className="w-full rounded-xl border border-border bg-mist/50 px-3 py-2 text-sm focus:border-ink focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Account name
            </label>
            <input
              value={profile.payment_qr_account_name ?? ""}
              onChange={(e) =>
                setProfile((p) => (p ? { ...p, payment_qr_account_name: e.target.value } : p))
              }
              placeholder="e.g. Zentro Cafe Sdn Bhd"
              maxLength={80}
              className="w-full rounded-xl border border-border bg-mist/50 px-3 py-2 text-sm focus:border-ink focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Instructions for the customer
            </label>
            <textarea
              value={profile.payment_qr_instructions ?? ""}
              onChange={(e) =>
                setProfile((p) => (p ? { ...p, payment_qr_instructions: e.target.value } : p))
              }
              rows={2}
              maxLength={240}
              placeholder="Scan with your banking app, then show us the confirmation."
              className="w-full resize-none rounded-xl border border-border bg-mist/50 px-3 py-2 text-sm focus:border-ink focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          ref={qrInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) uploadPaymentQr(file);
          }}
        />
        <button
          type="button"
          onClick={() => qrInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setQrDragOver(true);
          }}
          onDragLeave={() => setQrDragOver(false)}
          onDrop={handleQrDrop}
          disabled={qrUploading}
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
              : profile.payment_qr_url
                ? "Replace QR"
                : "Upload QR"}
        </button>
        {profile.payment_qr_url && (
          <>
            <button
              type="button"
              onClick={removePaymentQr}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" />
              Remove
            </button>
            <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs text-foreground">
              <input
                type="checkbox"
                checked={!!profile.payment_qr_enabled}
                onChange={(e) => {
                  const on = e.target.checked;
                  if (on && !profile.payment_qr_url) {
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
              Show this QR to customers
            </label>
          </>
        )}
      </div>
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
