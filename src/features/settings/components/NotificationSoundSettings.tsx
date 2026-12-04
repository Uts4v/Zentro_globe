import type { MerchantProfile } from "@/shared/lib/auth";
import { Bell } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

type NotificationSoundSettingsProps = {
  profile: MerchantProfile;
  setProfile: Dispatch<SetStateAction<MerchantProfile | null>>;
};

export function NotificationSoundSettings({ profile, setProfile }: NotificationSoundSettingsProps) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <div className="mb-1 flex items-center gap-2">
        <Bell className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">
          Notification Sounds
        </h2>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        The master switch for alert sounds across your whole store. When off, no notification sounds
        play on any POS terminal, preparation screen, or merchant device.
      </p>
      <div className="flex items-center justify-between gap-4 rounded-2xl bg-mist px-4 py-3">
        <div>
          <p className="text-sm font-medium text-foreground">Notification sounds</p>
          <p className="mt-1 text-xs text-muted-foreground">
            When this is on, staff can still mute notification sounds from each POS terminal.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={profile.notification_sound_enabled ?? true}
          aria-label="Notification sounds"
          onClick={() =>
            setProfile((p) =>
              p
                ? {
                    ...p,
                    notification_sound_enabled: !(p.notification_sound_enabled ?? true),
                  }
                : p,
            )
          }
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            (profile.notification_sound_enabled ?? true) ? "bg-ink" : "bg-border"
          }`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] ${
              (profile.notification_sound_enabled ?? true) ? "left-[22px]" : "left-0.5"
            }`}
          />
        </button>
      </div>
    </section>
  );
}
