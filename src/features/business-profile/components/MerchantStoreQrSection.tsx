import { Loader2, QrCode, ExternalLink, RefreshCw } from "lucide-react";
import { type MerchantProfile } from "@/shared/types/api.types";
import { useAuth } from "@/shared/lib/auth";
import { useRegenerateStoreQr } from "../hooks/useBusinessProfileMutations";
import { toast } from "sonner";

export function QRSection({
  profile,
  onRegenerate,
}: {
  profile: MerchantProfile | null;
  onRegenerate: () => void;
}) {
  const { refreshMerchantProfile } = useAuth();
  const storeUrl = `${window.location.origin}/customer/merchant/${profile?.slug ?? ""}`;

  const generateQR = useRegenerateStoreQr({
    onSuccess: async () => {
      await refreshMerchantProfile();
      onRegenerate();
      toast.success("QR code generated!");
    },
    onError: () => {
      toast.error("Failed to generate QR code.");
    },
  });

  return (
    <section className="glass-strong rounded-3xl p-6">
      <div className="flex items-center gap-2">
        <QrCode className="h-4 w-4 text-muted-foreground" />
        <h2 className="font-display text-2xl text-ink">QR Code &amp; Store Link</h2>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Customers scan this to open your loyalty page. Print it and place it at your counter.
      </p>

      <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row sm:items-start">
        {/* Left column — QR image + buttons */}
        <div className="flex shrink-0 flex-col items-center gap-3">
          {profile?.qr_code ? (
            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
              <img
                src={profile.qr_code}
                alt={`QR code for ${profile.business_name}`}
                className="h-48 w-48"
              />
            </div>
          ) : (
            <div className="flex h-48 w-48 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-mist">
              <QrCode className="h-12 w-12 text-muted-foreground/30" />
              <p className="text-center text-xs text-muted-foreground">No QR yet</p>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex gap-2">
            {profile?.qr_code && (
              <a
                href={profile.qr_code}
                download={`${profile.slug}-qr.png`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs text-muted-foreground transition-colors hover:border-ink hover:text-ink"
              >
                Download
              </a>
            )}
            <button
              onClick={() => generateQR.mutate()}
              disabled={generateQR.isPending}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs text-muted-foreground transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
            >
              {generateQR.isPending ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
              {profile?.qr_code ? "Regenerate" : "Generate QR"}
            </button>
          </div>
        </div>
        {/* End left column */}

        {/* Right column — store link + slug info */}
        <div className="flex flex-1 flex-col gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Your store link
            </p>
            <div className="mt-2 flex items-center gap-2 rounded-2xl bg-mist px-4 py-3">
              <span className="flex-1 truncate text-sm text-ink">{storeUrl}</span>
              <a
                href={`/customer/merchant/${profile?.slug}`}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 text-muted-foreground hover:text-ink"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Your slug
            </p>
            <p className="mt-1 text-sm text-ink">
              <span className="text-muted-foreground">/customer/merchant/</span>
              <span className="font-medium">{profile?.slug ?? "—"}</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              To change your slug, contact support.
            </p>
          </div>

          <div className="rounded-2xl bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-700">
            The QR code points to your public customer page. It contains no private tokens — safe to
            print and share anywhere.
          </div>
        </div>
        {/* End right column */}
      </div>
    </section>
  );
}
