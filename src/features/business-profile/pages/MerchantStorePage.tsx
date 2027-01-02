// business-profile/MerchantStore.tsx
import { useState, useEffect, useCallback } from "react";
import { offersApi, type OfferCategory } from "@/features/offers/api/offers";
import { Loader2, Save, Check } from "lucide-react";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import { type MerchantProfile } from "@/shared/types/api.types";
import { useAuth } from "@/shared/lib/auth";




import { QRSection } from "../components/MerchantStoreQrSection";


import { MerchantStoreImages } from "../components/MerchantStoreImages";
import { MerchantStoreTheme } from "../components/MerchantStoreTheme";
import { MerchantStorePreview } from "../components/MerchantStorePreview";
import { MerchantStoreDetails } from "../components/MerchantStoreDetails";
import { MerchantStoreLocationAndHours } from "../components/MerchantStoreLocationAndHours";

// ── Main page ─────────────────────────────────────────────────────────────────
export function MerchantStorePage() {
  const { merchantProfile: authMerchant } = useAuth();
  const [profile, setProfile] = useState<MerchantProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [categoryOptions, setCategoryOptions] = useState<OfferCategory[]>([]);
  useEffect(() => {
    offersApi
      .categories()
      .then(setCategoryOptions)
      .catch(() => setCategoryOptions([]));
  }, []);

  const [form, setForm] = useState({
    business_name: "",
    description: "",
    business_type: "",
    primary_category: "",
    city: "",
    area: "",
    address: "",
    phone: "",
    logo_url: "",
    banner_url: "",
    is_open: true,
    store_theme_color: "",
    card_text_color: "",
    card_background_image: "",
  });

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await merchantApi.me();
      setProfile(data);
      setForm({
        business_name: data.business_name || "",
        description: data.description || "",
        business_type: data.business_type || "",
        primary_category: data.primary_category ? String(data.primary_category) : "",
        city: data.city || "",
        area: data.area || "",
        address: data.address || "",
        phone: data.phone || "",
        logo_url: data.logo_url || "",
        banner_url: data.banner_url || "",
        is_open: data.is_open ?? true,
        store_theme_color: data.store_theme_color || "",
        card_text_color: data.card_text_color || "",
        card_background_image: data.card_background_image || "",
      });
    } catch (err) {
      setError("Could not load your store profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSave = async () => {
    try {
      setSaving(true);
      setSaved(false);
      setError(null);
      const updated = await merchantApi.update({
        ...form,
        primary_category: form.primary_category ? Number(form.primary_category) : null,
      });
      setProfile(updated);
      setForm({
        business_name: updated.business_name || "",
        description: updated.description || "",
        business_type: updated.business_type || "",
        primary_category: updated.primary_category ? String(updated.primary_category) : "",
        city: updated.city || "",
        area: updated.area || "",
        address: updated.address || "",
        phone: updated.phone || "",
        logo_url: updated.logo_url || "",
        banner_url: updated.banner_url || "",
        is_open: updated.is_open ?? true,
        store_theme_color: updated.store_theme_color || "",
        card_text_color: updated.card_text_color || "",
        card_background_image: updated.card_background_image || "",
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError("Failed to save changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const updateField = (field: string, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <p className="text-sm text-destructive">{error}</p>
        <button
          onClick={fetchProfile}
          className="h-10 rounded-full bg-ink-contrast px-5 text-sm font-medium text-primary-foreground"
        >
          Retry
        </button>
      </div>
    );
  }

  const merchantId = String(profile?.id ?? "");

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Storefront</p>
        <h1 className="font-display mt-1 text-5xl text-ink">Your store</h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          How customers see you in the app. Keep it personal.
        </p>
      </div>

      {/* Open / closed + approval badge */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => updateField("is_open", !form.is_open)}
          className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-xs font-medium transition-all ${
            form.is_open ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${form.is_open ? "bg-emerald-500" : "bg-red-500"}`}
          />
          {form.is_open ? "Open" : "Closed"}
        </button>
        {profile && !profile.is_approved && (
          <span className="inline-flex h-9 items-center gap-2 rounded-full bg-amber-100 px-4 text-xs font-medium text-amber-700">
            Pending approval
          </span>
        )}
      </div>

      {/* ── QR Code & Store Link ── */}
      <QRSection profile={profile} onRegenerate={fetchProfile} />

      {/* ── Banner + Logo images ── */}
      <MerchantStoreImages merchantId={merchantId} form={form} updateField={updateField} />

      {/* ── Card Theme ── */}
      <MerchantStoreTheme updateField={updateField} form={form} merchantId={merchantId} />

      {/* ── Live preview card ── */}
      {(form.logo_url || form.banner_url || form.business_name) && (
        <MerchantStorePreview form={form} />
      )}

      {/* ── Details ── */}
      <MerchantStoreDetails form={form} updateField={updateField} categoryOptions={categoryOptions} />

      {/* ── Location + Hours ── */}
      <MerchantStoreLocationAndHours form={form} updateField={updateField} />

      {error && <p className="text-sm text-destructive">{error}</p>}

      {/* Save button */}
      <div className="flex items-center justify-end gap-3">
        {saved && (
          <span className="inline-flex items-center gap-1.5 text-sm text-emerald-600">
            <Check className="h-4 w-4" /> Saved!
          </span>
        )}
        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex h-12 items-center gap-2 rounded-full bg-ink-contrast px-7 text-sm font-medium text-primary-foreground shadow-ember transition-all disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </div>
  );
}
