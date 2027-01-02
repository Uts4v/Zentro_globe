import { Loader2, Save, Send } from "lucide-react";
import { type MembershipCardDesign } from "@/shared/types/api.types";
import { InlineImageUploader } from "./StoreConfigImageUploader";
import type { Dispatch, SetStateAction } from "react";

type MembershipCardDesignFieldsProps = {
  cardDesign: Partial<MembershipCardDesign>;
  setCardDesign: Dispatch<SetStateAction<Partial<MembershipCardDesign>>>;
  merchantId: string;
  handleSaveCardDesign: (publish?: boolean) => Promise<void>;
  cardDesignSaving: boolean;
};

export function MembershipCardDesignFields({
  cardDesign,
  setCardDesign,
  merchantId,
  handleSaveCardDesign,
  cardDesignSaving,
}: MembershipCardDesignFieldsProps) {
  return (
    <div className="space-y-6 min-w-0">
      {/* Card Title & Subtitle */}
      <div className="rounded-2xl bg-mist/50 p-5 space-y-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Card Text
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Card Title
            </span>
            <input
              value={cardDesign.card_title ?? ""}
              onChange={(e) => setCardDesign((p) => ({ ...p, card_title: e.target.value }))}
              placeholder="Membership"
              className="mt-1.5 h-12 w-full rounded-2xl bg-card px-4 text-sm text-ink outline-none transition-all focus:ring-2 focus:ring-ember/40"
            />
          </label>
          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Card Subtitle
            </span>
            <input
              value={cardDesign.card_subtitle ?? ""}
              onChange={(e) => setCardDesign((p) => ({ ...p, card_subtitle: e.target.value }))}
              placeholder="Optional subtitle"
              className="mt-1.5 h-12 w-full rounded-2xl bg-card px-4 text-sm text-ink outline-none transition-all focus:ring-2 focus:ring-ember/40"
            />
          </label>
        </div>
      </div>

      {/* Colors */}
      <div className="rounded-2xl bg-mist/50 p-5 space-y-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Colors
        </p>
        {(
          [
            { key: "primary_color", label: "Primary Color" },
            { key: "secondary_color", label: "Secondary Color" },
            { key: "accent_color", label: "Accent Color" },
          ] as const
        ).map(({ key, label }) => (
          <div key={key}>
            <span className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              {label}
            </span>
            <div className="mt-1.5 flex items-center gap-3">
              <input
                type="color"
                value={(cardDesign[key] as string) || "#000000"}
                onChange={(e) => setCardDesign((p) => ({ ...p, [key]: e.target.value }))}
                className="h-12 w-12 shrink-0 cursor-pointer rounded-xl border border-border"
              />
              <input
                value={(cardDesign[key] as string) ?? ""}
                onChange={(e) => setCardDesign((p) => ({ ...p, [key]: e.target.value }))}
                placeholder="#000000"
                className="h-12 flex-1 rounded-2xl bg-card px-4 text-sm text-ink font-mono outline-none transition-all focus:ring-2 focus:ring-ember/40"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Text Mode */}
      <div className="rounded-2xl bg-mist/50 p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Text Mode
        </p>
        <div className="mt-2 flex gap-2">
          {(["light", "dark"] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setCardDesign((p) => ({ ...p, text_mode: mode }))}
              className={`flex h-10 items-center gap-2 rounded-full px-5 text-xs font-medium transition-all ${
                cardDesign.text_mode === mode
                  ? "bg-ink-contrast text-primary-foreground"
                  : "border border-border text-muted-foreground hover:border-ink hover:text-ink"
              }`}
            >
              {mode === "light" ? "Light Text" : "Dark Text"}
            </button>
          ))}
        </div>
      </div>

      {/* Background Image */}
      {merchantId && (
        <div className="rounded-2xl bg-mist/50 p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground mb-3">
            Background Image
          </p>
          <InlineImageUploader
            label=""
            hint="Recommended 800 × 500 px"
            currentUrl={cardDesign.background_image}
            onUpload={(url) =>
              setCardDesign((p) => ({
                ...p,
                background_image: url,
                background_type: "image",
              }))
            }
            onClear={() =>
              setCardDesign((p) => ({ ...p, background_image: "", background_type: "solid" }))
            }
            aspectClass="aspect-[16/10]"
            shape="square"
            merchantId={merchantId}
            bucket="card-images"
            storagePath={`${merchantId}/card-bg.webp`}
            preset="banner"
          />

          {/* Gradient overlay toggle — only when image is set */}
          {cardDesign.background_image && cardDesign.background_image.trim() && (
            <div className="mt-4 flex items-center justify-between">
              <div>
                <span className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  Gradient Overlay
                </span>
                <p className="mt-0.5 text-[11px] text-muted-foreground/60">
                  Blend gradient on top of the image
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setCardDesign((p) => ({ ...p, show_color_overlay: !p.show_color_overlay }))
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                  cardDesign.show_color_overlay ? "bg-ink" : "bg-border"
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${
                    cardDesign.show_color_overlay ? "translate-x-[22px]" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Background Pattern */}
      <div className="rounded-2xl bg-mist/50 p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Background Pattern
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["none", "dots", "geometric", "diamonds"] as const).map((pat) => (
            <button
              key={pat}
              onClick={() => setCardDesign((p) => ({ ...p, background_pattern: pat }))}
              className={`flex h-9 items-center rounded-full px-4 text-xs font-medium capitalize transition-all ${
                cardDesign.background_pattern === pat
                  ? "bg-ink-contrast text-primary-foreground"
                  : "border border-border text-muted-foreground hover:border-ink hover:text-ink"
              }`}
            >
              {pat}
            </button>
          ))}
        </div>
      </div>

      {/* Toggle Options */}
      <div className="rounded-2xl bg-mist/50 p-5 space-y-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Display Options
        </p>
        {[
          { key: "show_lifetime_points" as const, label: "Show Lifetime Points" },
          { key: "show_joined_date" as const, label: "Show Joined Date" },
          { key: "show_qr_shortcut" as const, label: "Show QR Shortcut" },
        ].map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between">
            <span className="text-sm text-ink">{label}</span>
            <button
              type="button"
              onClick={() => setCardDesign((p) => ({ ...p, [key]: !p[key] }))}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                cardDesign[key] ? "bg-ink" : "bg-border"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${
                  cardDesign[key] ? "translate-x-[22px]" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>
        ))}
      </div>

      {/* Save Actions */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          onClick={() => handleSaveCardDesign(false)}
          disabled={cardDesignSaving}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-border px-5 text-xs font-medium text-muted-foreground transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
        >
          {cardDesignSaving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          {cardDesignSaving ? "Saving…" : "Save Draft"}
        </button>
        <button
          onClick={() => handleSaveCardDesign(true)}
          disabled={cardDesignSaving}
          className="inline-flex h-12 items-center gap-2 rounded-full bg-ink-contrast px-7 text-sm font-medium text-primary-foreground shadow-ember transition-all disabled:opacity-50"
        >
          {cardDesignSaving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          {cardDesignSaving ? "Publishing…" : "Publish"}
        </button>
      </div>
    </div>
  );
}
