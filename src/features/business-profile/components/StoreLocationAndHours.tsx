import { MapPin, Clock, Loader2, Save } from "lucide-react";
import { useState, type Dispatch, type SetStateAction } from "react";
import { MerchantModal } from "@/shared/components/MerchantModal";
import { Button } from "@/shared/components/ui/button";
import { type MerchantProfile, type OpeningHour } from "@/shared/types/api.types";
import { LocationPicker } from "@/features/store-locator/components/LocationPicker";
import { DISCOVERY_RADIUS_KM, type LatLng } from "@/features/store-locator/lib/geo";
import { Field } from "./StoreConfigField";

const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;
const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const DEFAULT_WEEK: OpeningHour[] = DAY_NAMES.map((_, day) => ({
  day,
  closed: day === 6,
  open: day === 5 ? "10:00" : "09:00",
  close: day === 5 ? "16:00" : "18:00",
}));

type StoreLocationAndHoursProps = {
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
    opening_hours: OpeningHour[];
  };
  updateField: (field: string, value: string | boolean | OpeningHour[]) => void;
  locationDirty: boolean;
  savedPin: LatLng | null;
  pin: LatLng | null;
  setPin: (point: LatLng) => void;
  saveLocation: (point: LatLng | null) => Promise<void>;
  savingLocation: boolean;
  setForm: Dispatch<
    SetStateAction<{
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
      opening_hours: OpeningHour[];
    }>
  >;
  profile: MerchantProfile | null;
};

export function StoreLocationAndHours({
  form,
  updateField,
  locationDirty,
  savedPin,
  pin,
  setPin,
  saveLocation,
  savingLocation,
  setForm,
  profile,
}: StoreLocationAndHoursProps) {
  const [confirmRemovePin, setConfirmRemovePin] = useState(false);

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
          <Field
            label="Phone"
            value={form.phone}
            onChange={(v) => updateField("phone", v)}
            placeholder="+977 98-0000-0000"
          />

          {/* ── Map location — places the café in customers' Discover ── */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                Map location
              </span>
              {locationDirty ? (
                <span className="text-[11px] text-amber-600">Not saved yet</span>
              ) : (
                savedPin && <span className="text-[11px] text-emerald-600">Saved ✓</span>
              )}
            </div>

            <div className="mt-2">
              <LocationPicker value={pin} onChange={setPin} />
            </div>

            {locationDirty && pin && (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => saveLocation(pin)}
                  disabled={savingLocation}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-ink-contrast text-sm font-medium text-primary-foreground disabled:opacity-50"
                >
                  {savingLocation ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save location
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      latitude: profile?.latitude ?? "",
                      longitude: profile?.longitude ?? "",
                    }))
                  }
                  disabled={savingLocation}
                  className="h-10 rounded-full border border-border px-4 text-sm text-muted-foreground hover:text-foreground"
                >
                  Undo
                </button>
              </div>
            )}

            {!savedPin && !locationDirty && (
              <p className="mt-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                Customers can't find you in Discover until you set a map location. Stand at your
                store and tap the button above, or paste your coordinates.
              </p>
            )}
            {savedPin && !locationDirty && (
              <p className="mt-2 text-xs text-muted-foreground">
                {profile?.is_approved
                  ? `Customers within ${DISCOVERY_RADIUS_KM} km see you in Discover, ranked by distance.`
                  : "You'll appear in Discover once your store is approved."}{" "}
                <button
                  type="button"
                  onClick={() => setConfirmRemovePin(true)}
                  disabled={savingLocation}
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  Remove pin
                </button>
              </p>
            )}
          </div>
        </div>
      </section>
      <section className="glass-strong rounded-3xl p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
            <Clock className="h-3.5 w-3.5" /> Opening hours
          </div>
          {form.opening_hours.length > 0 && (
            <button
              type="button"
              onClick={() => updateField("opening_hours", [])}
              className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              Clear hours
            </button>
          )}
        </div>

        {form.opening_hours.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-border bg-mist/40 p-5 text-center">
            <p className="text-sm text-muted-foreground">
              Add your weekly hours so customers know when you're open and can see an accurate “Open
              now” status in Discover.
            </p>
            <button
              type="button"
              onClick={() => updateField("opening_hours", DEFAULT_WEEK)}
              className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-ink-contrast px-5 text-sm font-medium text-primary-foreground"
            >
              <Clock className="h-4 w-4" /> Set weekly hours
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {DAY_NAMES.map((dayName, day) => {
              const entry = form.opening_hours.find((h) => h.day === day) ?? {
                day,
                closed: true,
                open: "09:00",
                close: "18:00",
              };
              const updateDay = (patch: Partial<OpeningHour>) => {
                const current = DAY_NAMES.map((_, d) => {
                  const found = form.opening_hours.find((h) => h.day === d);
                  return found ?? { day: d, closed: true, open: "09:00", close: "18:00" };
                });
                const next = current.map((h) => (h.day === day ? { ...h, ...patch, day } : h));
                updateField("opening_hours", next);
              };
              return (
                <div
                  key={day}
                  className="flex flex-wrap items-center gap-2 rounded-2xl bg-mist/60 px-3 py-2"
                >
                  <span className="w-10 text-sm font-medium text-ink">{DAY_SHORT[day]}</span>
                  <button
                    type="button"
                    aria-pressed={entry.closed}
                    onClick={() => updateDay({ closed: !entry.closed })}
                    className={`inline-flex h-8 items-center rounded-full px-3 text-xs font-medium transition-colors ${
                      entry.closed
                        ? "bg-muted text-muted-foreground"
                        : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                    }`}
                  >
                    {entry.closed ? "Closed" : "Open"}
                  </button>
                  {!entry.closed && (
                    <div className="ml-auto flex items-center gap-1.5">
                      <input
                        type="time"
                        value={entry.open}
                        onChange={(e) => updateDay({ open: e.target.value })}
                        aria-label={`${dayName} opening time`}
                        className="h-8 rounded-lg border border-border bg-card px-2 text-xs text-ink outline-none focus:ring-2 focus:ring-ember/30"
                      />
                      <span className="text-xs text-muted-foreground">–</span>
                      <input
                        type="time"
                        value={entry.close}
                        onChange={(e) => updateDay({ close: e.target.value })}
                        aria-label={`${dayName} closing time`}
                        className="h-8 rounded-lg border border-border bg-card px-2 text-xs text-ink outline-none focus:ring-2 focus:ring-ember/30"
                      />
                    </div>
                  )}
                </div>
              );
            })}
            <p className="text-[11px] text-muted-foreground">
              Customers see “Open now” based on these hours. Your Open/Closed switch above still
              overrides them.
            </p>
          </div>
        )}
      </section>
      <MerchantModal
        isOpen={confirmRemovePin}
        title="Remove your map pin?"
        description="You won't appear in Discover until you set it again."
        size="max-w-sm"
        onClose={() => setConfirmRemovePin(false)}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setConfirmRemovePin(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={savingLocation}
            onClick={() => {
              setConfirmRemovePin(false);
              void saveLocation(null);
            }}
          >
            Remove pin
          </Button>
        </div>
      </MerchantModal>
    </div>
  );
}
