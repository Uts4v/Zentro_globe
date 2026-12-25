import { Building2, Loader2, Save } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { ImageUploader } from "@/shared/components/image-uploader";
import type { BrandFormValues } from "@/features/brands/lib/brandForm";

const THEME_PRESETS = [
  { label: "Slate", color: "#1e293b" },
  { label: "Emerald", color: "#059669" },
  { label: "Amber", color: "#d97706" },
  { label: "Rose", color: "#e11d48" },
  { label: "Indigo", color: "#4f46e5" },
  { label: "Teal", color: "#0d9488" },
  { label: "Violet", color: "#7c3aed" },
  { label: "Orange", color: "#ea580c" },
];

export function BrandDetailsForm({
  mode,
  value,
  onChange,
  onSubmit,
  saving,
  merchantId,
  businessName,
}: {
  mode: "create" | "edit";
  value: BrandFormValues;
  onChange: (next: BrandFormValues) => void;
  onSubmit: () => void;
  saving: boolean;
  merchantId: string;
  businessName?: string | null;
}) {
  const set = <K extends keyof BrandFormValues>(key: K, next: BrandFormValues[K]) =>
    onChange({ ...value, [key]: next });

  const isCreate = mode === "create";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="rounded-3xl border border-border bg-card p-5 shadow-soft sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
          <Building2 className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-2xl text-foreground">
            {isCreate ? "Create your brand" : "Brand profile"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isCreate
              ? "Give your group of stores one public identity. Your current storefront becomes the home branch."
              : "Update how your brand appears on its public page and across branch storefronts."}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <div className="mx-auto w-32 sm:mx-0">
          <ImageUploader
            preset="logo"
            bucket="merchant-images"
            storagePath={`brand-${merchantId}/logo`}
            currentUrl={value.logo_url}
            onUpload={(url) => set("logo_url", url)}
            onClear={() => set("logo_url", "")}
            label="Brand logo"
            hint="Square works best"
            shape="circle"
            aspectClass="aspect-square"
            disabled={saving}
          />
        </div>
        <ImageUploader
          preset="banner"
          bucket="banner-images"
          storagePath={`brand-${merchantId}/banner`}
          currentUrl={value.banner_url}
          onUpload={(url) => set("banner_url", url)}
          onClear={() => set("banner_url", "")}
          label="Cover image"
          hint="Recommended: 1200 × 500 px"
          aspectClass="aspect-[12/5]"
          disabled={saving}
        />
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Brand name
          </span>
          <Input
            className="mt-1.5"
            value={value.name}
            onChange={(event) => set("name", event.target.value)}
            placeholder="e.g. Himalayan Brew"
            maxLength={120}
            required
            disabled={saving}
          />
        </label>

        <label className="block">
          <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Public link
          </span>
          <div className="mt-1.5 flex items-center overflow-hidden rounded-lg border border-input bg-card focus-within:border-ring focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ring">
            <span className="shrink-0 border-r border-border bg-mist px-3 py-2.5 text-sm text-muted-foreground">
              /b/
            </span>
            <input
              value={value.slug}
              onChange={(event) => set("slug", event.target.value)}
              placeholder="auto from name"
              maxLength={140}
              disabled={saving}
              aria-label="Brand public link slug"
              className="h-[42px] min-w-0 flex-1 bg-transparent px-3 text-[16px] text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50 md:text-sm"
            />
          </div>
          <span className="mt-1 block text-[11px] text-muted-foreground">
            Lowercase letters, numbers and hyphens. Leave blank to generate one.
          </span>
        </label>

        <label className="block sm:col-span-2">
          <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Description
          </span>
          <Textarea
            className="mt-1.5 min-h-[88px]"
            value={value.description}
            onChange={(event) => set("description", event.target.value)}
            placeholder="Tell customers what connects your branches."
            maxLength={600}
            disabled={saving}
          />
        </label>

        <div className="sm:col-span-2">
          <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Accent color
          </span>
          <div className="mt-1.5 flex items-center gap-3">
            <input
              type="color"
              value={value.theme_color || "#1e293b"}
              onChange={(event) => set("theme_color", event.target.value)}
              disabled={saving}
              aria-label="Brand accent color picker"
              className="h-11 w-12 shrink-0 cursor-pointer rounded-xl border border-border bg-card p-1 disabled:opacity-50"
            />
            <Input
              value={value.theme_color}
              onChange={(event) => set("theme_color", event.target.value)}
              placeholder="#1e293b"
              disabled={saving}
              className="font-mono"
              aria-label="Brand accent color hex value"
            />
            {value.theme_color && (
              <button
                type="button"
                onClick={() => set("theme_color", "")}
                disabled={saving}
                className="shrink-0 text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
              >
                Reset
              </button>
            )}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {THEME_PRESETS.map((preset) => (
              <button
                key={preset.color}
                type="button"
                onClick={() => set("theme_color", preset.color)}
                disabled={saving}
                className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors disabled:opacity-50 ${
                  value.theme_color.toLowerCase() === preset.color
                    ? "border-ink bg-mist font-semibold text-foreground"
                    : "border-border text-muted-foreground hover:border-ink/40 hover:text-foreground"
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: preset.color }}
                  aria-hidden="true"
                />
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {isCreate
            ? `${businessName || "Your storefront"} will be linked as the home branch. You can invite more branches after creating.`
            : `Public page: /b/${value.slug || "your-brand"}`}
        </p>
        <Button type="submit" disabled={saving || !value.name.trim()} className="shrink-0">
          {saving ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Save aria-hidden="true" />
          )}
          {isCreate ? "Create brand" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
