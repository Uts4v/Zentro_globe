import { type OfferCategory } from "@/features/offers/api/offers";
import { Field } from "./MerchantStoreField";

type MerchantStoreDetailsProps = {
  form: {
    business_name: string;
    description: string;
    business_type: string;
    primary_category: string;
    city: string;
    area: string;
    address: string;
    phone: string;
    logo_url: string;
    banner_url: string;
    is_open: boolean;
    store_theme_color: string;
    card_text_color: string;
    card_background_image: string;
  };
  updateField: (field: string, value: string | boolean) => void;
  categoryOptions: OfferCategory[];
};

export function MerchantStoreDetails({
  form,
  updateField,
  categoryOptions,
}: MerchantStoreDetailsProps) {
  return (
    <section className="glass-strong rounded-3xl p-6">
      <h2 className="font-display text-2xl text-ink">Details</h2>
      <div className="mt-5 space-y-4">
        <Field
          label="Business name"
          value={form.business_name}
          onChange={(v) => updateField("business_name", v)}
        />
        <Field
          label="Tagline / Description"
          value={form.description}
          onChange={(v) => updateField("description", v)}
          multiline
        />
        <Field
          label="Category"
          value={form.business_type}
          onChange={(v) => updateField("business_type", v)}
          placeholder="e.g. Café · Bakery"
        />
        <label className="block">
          <span className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Offers category (how customers find you)
          </span>
          <select
            value={form.primary_category}
            onChange={(e) => updateField("primary_category", e.target.value)}
            className="mt-1.5 h-12 w-full rounded-2xl bg-mist px-4 text-sm text-ink outline-none transition-all focus:ring-2 focus:ring-ember/40"
          >
            <option value="">Not set</option>
            {categoryOptions.map((group) => (
              <optgroup key={group.slug} label={`${group.icon} ${group.name}`}>
                {group.children.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}
