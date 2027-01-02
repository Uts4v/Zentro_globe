import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { usePosStore } from "./store";
import { posGetSettings, posUpdateSettings, PosSettings } from "./api";
import { Info, Settings, Save, Loader2, Trash2, Wifi, WifiOff, Bell } from "lucide-react";
import { ClearCacheDialog } from "@/shared/components/ClearCacheControl";
import { useOnlineStatus } from "./offline/hooks";
import { PrinterSettingsSection } from "./printing/PrinterSettingsSection";
import { VoiceAnnouncementSettings } from "./voice/VoiceAnnouncementSettings";
import {
  getLocalNotificationSoundEnabled,
  setLocalNotificationSoundEnabled,
  setMerchantNotificationSoundEnabled,
} from "@/shared/lib/notification-sound";

const featureToggles = [
  ["pos_enabled", "POS Enabled"],
  ["offline_pos_enabled", "Offline Mode"],
  ["credit_accounts_enabled", "Credit Accounts"],
  ["debit_accounts_enabled", "Debit Accounts"],
  ["discounts_enabled", "Discounts"],
  ["shift_management_enabled", "Shift Management"],
  ["receipt_printing_enabled", "Receipt Printing"],
] as const;

const editableFields = [
  ...featureToggles.map(([key]) => key),
  "max_worker_discount_percent",
  "manager_approval_threshold",
  "offline_discounts_allowed",
  "offline_credit_allowed",
] as const satisfies readonly (keyof PosSettings)[];

export default function PosSettingsScreen() {
  const posSettings = usePosStore((s) => s.posSettings);
  const setPosSettings = usePosStore((s) => s.setPosSettings);
  const [settings, setSettings] = useState<PosSettings | null>(posSettings);
  const lastSavedSettings = useRef(posSettings);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [clearCacheOpen, setClearCacheOpen] = useState(false);
  const [notificationSoundsOn, setNotificationSoundsOn] = useState<boolean>(() =>
    getLocalNotificationSoundEnabled(),
  );
  const isOnline = useOnlineStatus();

  useEffect(() => {
    let cancelled = false;
    posGetSettings()
      .then((fresh) => {
        if (cancelled) return;
        lastSavedSettings.current = fresh;
        setSettings(fresh);
        setPosSettings(fresh);
        setMerchantNotificationSoundEnabled(fresh.notification_sound_enabled);
      })
      .catch(() => {
        // keep the cached value
      });
    return () => {
      cancelled = true;
    };
  }, [setPosSettings]);

  async function handleSave() {
    if (!settings) return;
    // Payment methods and QR settings are managed elsewhere, not by this form.
    const changes = Object.fromEntries(
      editableFields
        .filter((key) => settings[key] !== lastSavedSettings.current?.[key])
        .map((key) => [key, settings[key]]),
    );
    setSaving(true);
    setSaved(false);
    try {
      if (Object.keys(changes).length > 0) {
        const updated = await posUpdateSettings(changes);
        lastSavedSettings.current = updated;
        setSettings(updated);
        setPosSettings(updated);
        setMerchantNotificationSoundEnabled(updated.notification_sound_enabled);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Could not reach the server.";
      toast.error(`Could not save settings — ${detail}`);
    } finally {
      setSaving(false);
    }
  }

  if (!settings) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-3 pb-6 sm:px-5 lg:px-6">
      <header className="sticky top-0 z-20 mb-4 flex items-center justify-between gap-3 border-b border-border bg-background/95 py-3 backdrop-blur-sm sm:mb-6 sm:py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="hidden size-10 shrink-0 place-items-center rounded-xl border border-border bg-card text-primary sm:grid">
            <Settings className="size-5" aria-hidden="true" />
          </span>
          <h1 className="font-editorial text-2xl leading-none text-foreground sm:text-4xl">
            POS Settings
          </h1>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !isOnline}
          title={!isOnline ? "Needs an internet connection to save settings" : undefined}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground hover:bg-(--primary-hover) disabled:cursor-not-allowed disabled:opacity-50 sm:min-w-36 sm:px-4"
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          {saved ? "Saved!" : "Save Settings"}
        </button>
      </header>

      {!isOnline && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3">
          <Info className="h-4 w-4 shrink-0 text-amber-700" />
          <p className="text-xs leading-relaxed text-amber-800">
            <span className="font-semibold">You're offline.</span> Feature toggles, Discount Limits
            and Save Settings need an internet connection. Printers &amp; Routing works offline — it
            saves to this terminal and prints through the local agent.
          </p>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div className="min-w-0 space-y-4">
          <h2 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
            Store settings
          </h2>
          {/* Feature toggles */}
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-4 text-sm font-bold text-foreground">Features</h2>
            <div className="space-y-4">
              {featureToggles.map(([key, label]) => (
                <label key={key} className="flex items-center justify-between">
                  <span className="text-sm text-foreground">{label}</span>
                  <button
                    role="switch"
                    aria-checked={settings[key]}
                    aria-label={label}
                    onClick={() => setSettings((s) => (s ? { ...s, [key]: !s[key] } : s))}
                    className={`relative h-6 w-11 rounded-full transition-colors ${
                      settings[key] ? "bg-ink" : "bg-muted"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-card shadow transition-[left] ${
                        settings[key] ? "left-[22px]" : "left-0.5"
                      }`}
                    />
                  </button>
                </label>
              ))}
            </div>
          </section>

          {/* Discount Limits */}
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-4 text-sm font-bold text-foreground">Discount Limits</h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">
                  Max Worker Discount (%)
                </label>
                <input
                  type="number"
                  value={settings.max_worker_discount_percent}
                  onChange={(e) =>
                    setSettings((s) =>
                      s
                        ? {
                            ...s,
                            max_worker_discount_percent: e.target.value,
                          }
                        : s,
                    )
                  }
                  className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-sm focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">
                  Manager Approval Threshold ({settings.currency_symbol || "Rs"})
                </label>
                <input
                  type="number"
                  value={settings.manager_approval_threshold}
                  onChange={(e) =>
                    setSettings((s) =>
                      s
                        ? {
                            ...s,
                            manager_approval_threshold: e.target.value,
                          }
                        : s,
                    )
                  }
                  className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-sm focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
                />
              </div>
              <label className="flex items-center justify-between">
                <span className="text-sm text-foreground">Offline Discounts Allowed</span>
                <button
                  role="switch"
                  aria-checked={settings.offline_discounts_allowed}
                  aria-label="Offline Discounts Allowed"
                  onClick={() =>
                    setSettings((s) =>
                      s
                        ? {
                            ...s,
                            offline_discounts_allowed: !s.offline_discounts_allowed,
                          }
                        : s,
                    )
                  }
                  className={`relative h-6 w-11 rounded-full transition-colors ${
                    settings.offline_discounts_allowed ? "bg-ink" : "bg-muted"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-card shadow transition-[left] ${
                      settings.offline_discounts_allowed ? "left-[22px]" : "left-0.5"
                    }`}
                  />
                </button>
              </label>
              <label className="flex items-center justify-between">
                <span className="text-sm text-foreground">Offline Credit Allowed</span>
                <button
                  role="switch"
                  aria-checked={settings.offline_credit_allowed}
                  aria-label="Offline Credit Allowed"
                  onClick={() =>
                    setSettings((s) =>
                      s
                        ? {
                            ...s,
                            offline_credit_allowed: !s.offline_credit_allowed,
                          }
                        : s,
                    )
                  }
                  className={`relative h-6 w-11 rounded-full transition-colors ${
                    settings.offline_credit_allowed ? "bg-ink" : "bg-muted"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-card shadow transition-[left] ${
                      settings.offline_credit_allowed ? "left-[22px]" : "left-0.5"
                    }`}
                  />
                </button>
              </label>
            </div>
          </section>
        </div>

        <div className="min-w-0 space-y-4">
          <h2 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
            This terminal
          </h2>

          {/* Terminal preferences save immediately, independently of Save Settings. */}
          <PrinterSettingsSection />
          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <Bell className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-sm font-bold text-foreground">Notification Sounds</h2>
            </div>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm text-foreground">Sounds on this terminal</p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {settings.notification_sound_enabled === false
                    ? "Disabled by the merchant. Notification sounds are off across all store devices."
                    : "Mute order alerts, waiter calls and chimes on this device. This does not change the store-wide setting."}
                </p>
              </div>
              <button
                role="switch"
                aria-checked={
                  settings.notification_sound_enabled === false ? false : notificationSoundsOn
                }
                aria-label="Notification sounds on this terminal"
                disabled={settings.notification_sound_enabled === false}
                onClick={() => {
                  const next = !notificationSoundsOn;
                  setNotificationSoundsOn(next);
                  setLocalNotificationSoundEnabled(next);
                }}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  settings.notification_sound_enabled !== false && notificationSoundsOn
                    ? "bg-ink"
                    : "bg-muted"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-card shadow transition-[left] ${
                    settings.notification_sound_enabled !== false && notificationSoundsOn
                      ? "left-[22px]"
                      : "left-0.5"
                  }`}
                />
              </button>
            </div>
          </section>
          <VoiceAnnouncementSettings />

          {/* System */}
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-4 text-sm font-bold text-foreground">System</h2>
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 p-4">
                <div className="min-w-36 flex-1 space-y-1">
                  <p className="text-sm font-medium text-foreground">Clear app cache</p>
                  <p className="text-xs text-muted-foreground">
                    Clears saved POS menu, cached files and service worker while keeping your
                    session and any unsent offline orders safe.
                  </p>
                  <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                    {isOnline ? (
                      <>
                        <Wifi className="h-3.5 w-3.5 text-green-500" />
                        <span>Available while online</span>
                      </>
                    ) : (
                      <>
                        <WifiOff className="h-3.5 w-3.5 text-amber-500" />
                        <span className="text-amber-600">Needs internet connection</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setClearCacheOpen(true)}
                  disabled={!isOnline}
                  title={
                    !isOnline ? "Needs an internet connection to clear cache safely" : undefined
                  }
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground shadow-sm transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear cache
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
      <ClearCacheDialog open={clearCacheOpen} onOpenChange={setClearCacheOpen} />
    </div>
  );
}
