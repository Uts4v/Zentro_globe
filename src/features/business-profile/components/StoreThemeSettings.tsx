import { Palette } from "lucide-react";

type StoreThemeSettingsProps = {
  form: {
    business_name: string;
    description: string;
    business_type: string;
    address: string;
    phone: string;
    logo_url: string;
    banner_url: string;
    is_open: boolean;
    latitude: string;
    longitude: string;
    store_theme_color: string;
  };
  updateField: (field: string, value: string | boolean) => void;
};

export function StoreThemeSettings({ form, updateField }: StoreThemeSettingsProps) {
  return (
    <section className="glass-strong rounded-3xl p-6">
      <div className="flex items-center gap-2">
        <Palette className="h-4 w-4 text-muted-foreground" />
        <h2 className="font-display text-2xl text-ink">Store Theme</h2>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Choose a brand color for your store. Customers will see this color in the app.
      </p>
      <div className="mt-5 space-y-4">
        <div>
          <span className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Brand Color
          </span>
          <div className="mt-2 flex items-center gap-3">
            <input
              type="color"
              value={form.store_theme_color || "#1e293b"}
              onChange={(e) => updateField("store_theme_color", e.target.value)}
              className="h-12 w-12 shrink-0 cursor-pointer rounded-xl border border-border"
            />
            <input
              value={form.store_theme_color}
              onChange={(e) => updateField("store_theme_color", e.target.value)}
              placeholder="#1e293b"
              className="h-12 flex-1 rounded-2xl bg-mist px-4 text-sm text-ink font-mono outline-none transition-all focus:ring-2 focus:ring-ember/40"
            />
            {form.store_theme_color && (
              <button
                onClick={() => updateField("store_theme_color", "")}
                className="text-xs text-muted-foreground hover:text-ink"
              >
                Reset
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { label: "Slate", color: "#1e293b" },
            { label: "Emerald", color: "#059669" },
            { label: "Amber", color: "#d97706" },
            { label: "Rose", color: "#e11d48" },
            { label: "Indigo", color: "#4f46e5" },
            { label: "Teal", color: "#0d9488" },
            { label: "Violet", color: "#7c3aed" },
            { label: "Orange", color: "#ea580c" },
          ].map((preset) => (
            <button
              key={preset.color}
              onClick={() => updateField("store_theme_color", preset.color)}
              className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-xs transition-colors hover:border-ink"
            >
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: preset.color }} />
              {preset.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
