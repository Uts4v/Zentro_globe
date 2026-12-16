import { MapPin, Clock, Loader2, Save } from "lucide-react";
import { useState, type Dispatch, type SetStateAction } from "react";
import { MerchantModal } from "@/shared/components/MerchantModal";
import { Button } from "@/shared/components/ui/button";
import { type MerchantProfile } from "@/shared/types/api.types";
import { LocationPicker } from "@/features/store-locator/components/LocationPicker";
import { DISCOVERY_RADIUS_KM, type LatLng } from "@/features/store-locator/lib/geo";
import { Field } from "./StoreConfigField";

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
  };
  updateField: (field: string, value: string | boolean) => void;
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
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-ink text-sm font-medium text-primary-foreground disabled:opacity-50"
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
