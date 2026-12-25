import { MapPin, Clock } from "lucide-react";
import { Field } from "./MerchantStoreField";

type MerchantStoreLocationAndHoursProps = {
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
};

export function MerchantStoreLocationAndHours({
  form,
  updateField,
}: MerchantStoreLocationAndHoursProps) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <section className="glass-strong rounded-3xl p-6">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          <MapPin className="h-3.5 w-3.5" /> Location
        </div>
        <div className="mt-3 space-y-3">
          <Field
            label="Address"
            value={form.address}
            onChange={(v) => updateField("address", v)}
            placeholder="42 Thamel Street, Kathmandu"
          />
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="City"
              value={form.city}
              onChange={(v) => updateField("city", v)}
              placeholder="Kathmandu"
            />
            <Field
              label="Area"
              value={form.area}
              onChange={(v) => updateField("area", v)}
              placeholder="Thamel"
            />
          </div>
          <Field
            label="Phone"
            value={form.phone}
            onChange={(v) => updateField("phone", v)}
            placeholder="+977 98-0000-0000"
          />
        </div>
      </section>
      <section className="glass-strong rounded-3xl p-6">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          <Clock className="h-3.5 w-3.5" /> Hours
        </div>
        <ul className="mt-3 space-y-2 text-sm">
          {[
            ["Mon – Fri", "7:00 – 18:00"],
            ["Saturday", "8:00 – 19:00"],
            ["Sunday", "8:00 – 16:00"],
          ].map(([d, h]) => (
            <li key={d} className="flex items-center justify-between">
              <span className="text-muted-foreground">{d}</span>
              <span className="text-ink">{h}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] italic text-muted-foreground">Hours editing coming soon</p>
      </section>
    </div>
  );
}
