import { useState, useEffect, useCallback } from "react";
import { Loader2, Save, Check, CreditCard } from "lucide-react";

import { merchantApi } from "@/features/merchant-management/api/merchants";
import {
  type MerchantProfile,
  type MembershipCardDesign,
  type OpeningHour,
} from "@/shared/types/api.types";
import { merchantCardDesignApi } from "@/features/cards/api/cards";
import { useAuth } from "@/shared/lib/auth";

import { sameLatLng, toLatLng, type LatLng } from "@/features/store-locator/lib/geo";

import { toast } from "sonner";
import { QRSection } from "../components/StoreConfigQrSection";

import { Field } from "../components/StoreConfigField";
import { StoreConfigImages } from "../components/StoreConfigImages";
import { MerchantGalleryManager } from "../components/MerchantGalleryManager";
import { StoreThemeSettings } from "../components/StoreThemeSettings";
import { StorefrontPreview } from "../components/StorefrontPreview";
import { MembershipCardDesktopPreview } from "../components/MembershipCardDesktopPreview";
import { MembershipCardMobilePreview } from "../components/MembershipCardMobilePreview";
import { MembershipCardDesignFields } from "../components/MembershipCardDesignFields";
import { StoreLocationAndHours } from "../components/StoreLocationAndHours";

// ── Main page ─────────────────────────────────────────────────────────────────
export function StoreConfigPage() {
  const { refreshMerchantProfile } = useAuth();
  const [profile, setProfile] = useState<MerchantProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);

  const [form, setForm] = useState({
    business_name: "",
    description: "",
    business_type: "",
    address: "",
    phone: "",
    logo_url: "",
    banner_url: "",
    is_open: true,
    latitude: "" as string,
    longitude: "" as string,
    store_theme_color: "",
    opening_hours: [] as OpeningHour[],
  });

  const [cardDesign, setCardDesign] = useState<Partial<MembershipCardDesign>>({
    card_title: "Membership",
    card_subtitle: "",
    primary_color: "#171717",
    secondary_color: "#382418",
    accent_color: "#D97941",
    text_mode: "light",
    background_type: "solid",
    background_pattern: "none",
    points_label: "POINTS",
    membership_label: "MEMBERSHIP",
    show_lifetime_points: true,
    show_joined_date: true,
    show_qr_shortcut: true,
    show_color_overlay: true,
    is_published: false,
  });
  const [cardDesignSaving, setCardDesignSaving] = useState(false);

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
        address: data.address || "",
        phone: data.phone || "",
        logo_url: data.logo_url || "",
        banner_url: data.banner_url || "",
        is_open: data.is_open ?? true,
        latitude: data.latitude ?? "",
        longitude: data.longitude ?? "",
        store_theme_color: data.store_theme_color || "",
        opening_hours: data.opening_hours ?? [],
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

  useEffect(() => {
    merchantCardDesignApi
      .get()
      .then((d) => {
        setCardDesign({
          ...d,
          background_pattern:
            REVERSE_PATTERN_MAP[d.background_pattern || ""] || d.background_pattern || "none",
        });
      })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    try {
      setSaving(true);
      setSaved(false);
      setError(null);
      const payload: Partial<MerchantProfile> = {
        business_name: form.business_name,
        description: form.description,
        business_type: form.business_type,
        address: form.address,
        phone: form.phone,
        logo_url: form.logo_url,
        banner_url: form.banner_url,
        is_open: form.is_open,
        store_theme_color: form.store_theme_color,
        opening_hours: form.opening_hours,
      };
      if (form.latitude !== "" && form.longitude !== "") {
        payload.latitude = form.latitude;
        payload.longitude = form.longitude;
      }
      const updated = await merchantApi.update(payload);
      setProfile(updated);
      setForm({
        business_name: updated.business_name || "",
        description: updated.description || "",
        business_type: updated.business_type || "",
        address: updated.address || "",
        phone: updated.phone || "",
        logo_url: updated.logo_url || "",
        banner_url: updated.banner_url || "",
        is_open: updated.is_open ?? true,
        latitude: updated.latitude ?? "",
        longitude: updated.longitude ?? "",
        store_theme_color: updated.store_theme_color || "",
        opening_hours: updated.opening_hours ?? [],
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError("Failed to save changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const updateField = (field: string, value: string | boolean | OpeningHour[]) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const PATTERN_MAP: Record<string, string> = {
    none: "",
    dots: "zentro_dots",
    geometric: "geometric",
    diamonds: "diamonds",
  };
  const REVERSE_PATTERN_MAP: Record<string, string> = {
    "": "none",
    zentro_dots: "dots",
    geometric: "geometric",
    diamonds: "diamonds",
  };

  async function handleSaveCardDesign(publish = false) {
    setCardDesignSaving(true);
    try {
      const raw: Record<string, unknown> = {
        ...cardDesign,
        background_pattern:
          PATTERN_MAP[cardDesign.background_pattern || ""] || cardDesign.background_pattern || "",
      };
      // URLFields on backend reject null — must be "" (blank=True)
      if (!raw.background_image) raw.background_image = "";
      if (!raw.logo) raw.logo = "";
      // Only send fields the backend serializer accepts
      const allowed = [
        "card_title",
        "card_subtitle",
        "primary_color",
        "secondary_color",
        "accent_color",
        "text_mode",
        "background_type",
        "background_image",
        "background_pattern",
        "logo",
        "tier_style",
        "points_label",
        "membership_label",
        "show_lifetime_points",
        "show_joined_date",
        "show_qr_shortcut",
        "show_color_overlay",
        "is_published",
      ];
      const payload: Record<string, unknown> = {};
      for (const k of allowed) {
        if (k in raw) payload[k] = raw[k];
      }
      const updated = await merchantCardDesignApi.update(payload as Partial<MembershipCardDesign>);
      if (publish) {
        await merchantCardDesignApi.publish();
        toast.success("Card design published!");
      } else {
        toast.success("Card design saved!");
      }
      setCardDesign({
        ...updated,
        background_pattern:
          REVERSE_PATTERN_MAP[updated.background_pattern || ""] ||
          updated.background_pattern ||
          "none",
      });
    } catch {
      toast.error("Failed to save card design");
    }
    setCardDesignSaving(false);
  }

  // The map pin saves on its own, straight away: it's what places the café in
  // customers' Discover, so it must not hinge on the page-wide Save button.
  async function saveLocation(point: LatLng | null) {
    setSavingLocation(true);
    try {
      const updated = await merchantApi.update({
        latitude: point ? point.lat.toFixed(6) : null,
        longitude: point ? point.lng.toFixed(6) : null,
      });
      setProfile(updated);
      setForm((prev) => ({
        ...prev,
        latitude: updated.latitude ?? "",
        longitude: updated.longitude ?? "",
      }));
      void refreshMerchantProfile();
      toast.success(point ? "Location saved" : "Map pin removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save your location");
    } finally {
      setSavingLocation(false);
    }
  }

  function setPin(point: LatLng) {
    setForm((prev) => ({
      ...prev,
      latitude: point.lat.toFixed(6),
      longitude: point.lng.toFixed(6),
    }));
  }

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
  const pin = toLatLng(form.latitude, form.longitude);
  const savedPin = toLatLng(profile?.latitude, profile?.longitude);
  const locationDirty = !sameLatLng(pin, savedPin);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Storefront</p>
        <h1 className="font-display mt-1 text-5xl text-ink">Your store</h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          How customers see you in the app. Keep it personal.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() => updateField("is_open", !form.is_open)}
          className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-xs font-medium transition-all ${
            form.is_open
              ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400"
              : "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-400"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${form.is_open ? "bg-emerald-500" : "bg-red-500"}`}
          />
          {form.is_open ? "Open" : "Closed"}
        </button>
        {profile && !profile.is_approved && (
          <span className="inline-flex h-9 items-center gap-2 rounded-full bg-amber-100 dark:bg-amber-900/40 px-4 text-xs font-medium text-amber-700 dark:text-amber-400">
            Pending approval
          </span>
        )}
      </div>

      <QRSection profile={profile} onRegenerate={fetchProfile} />

      <StoreConfigImages merchantId={merchantId} form={form} updateField={updateField} />

      <MerchantGalleryManager merchantId={merchantId} />

      {/* Theme section */}
      <StoreThemeSettings form={form} updateField={updateField} />

      {(form.logo_url || form.banner_url || form.business_name) && (
        <StorefrontPreview form={form} />
      )}

      {/* ── Membership Card Designer ────────────────────────────────────────── */}
      <section className="glass-strong rounded-3xl p-6 lg:p-8">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-display text-2xl text-ink">Membership Card Designer</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Customize how your loyalty card looks for customers. Changes update in real time.
        </p>

        {/* ── CSS Grid: 420px | 1fr ────────────────────────────────────── */}
        <div className="card-designer-grid mt-8">
          {/* ── LEFT: Sticky Preview ───────────────────────────────────── */}
          <MembershipCardDesktopPreview cardDesign={cardDesign} profile={profile} />

          {/* ── Mobile preview (visible below lg) ──────────────────────── */}
          <MembershipCardMobilePreview cardDesign={cardDesign} profile={profile} />

          {/* ── RIGHT: Form Controls ──────────────────────────────────── */}
          <MembershipCardDesignFields
            cardDesign={cardDesign}
            setCardDesign={setCardDesign}
            merchantId={merchantId}
            handleSaveCardDesign={handleSaveCardDesign}
            cardDesignSaving={cardDesignSaving}
          />
          {/* end right column */}
        </div>
        {/* end grid */}
      </section>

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
            hint="Shown directly under your store name on printed bills and receipts when set."
            multiline
          />
          <Field
            label="Category"
            value={form.business_type}
            onChange={(v) => updateField("business_type", v)}
            placeholder="e.g. Café · Bakery"
          />
        </div>
      </section>

      <StoreLocationAndHours
        form={form}
        updateField={updateField}
        locationDirty={locationDirty}
        savedPin={savedPin}
        pin={pin}
        setPin={setPin}
        saveLocation={saveLocation}
        savingLocation={savingLocation}
        setForm={setForm}
        profile={profile}
      />

      {error && <p className="text-sm text-destructive">{error}</p>}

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
