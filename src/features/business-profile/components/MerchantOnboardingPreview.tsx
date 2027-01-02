import type { ReactNode } from "react";
import { Check, Link2, MapPin, Navigation, Phone } from "lucide-react";
import { cn } from "@/shared/lib/utils";

export type MerchantOnboardingPreviewProps = {
  businessName: string;
  slug: string;
  description: string;
  address: string;
  phone: string;
  dialCode: string;
  hasPin: boolean;
  isOpen: boolean;
  logoUrl?: string | null;
  themeColor?: string | null;
  category?: string | null;
};

function PreviewInfoRow({
  icon,
  label,
  value,
  placeholder,
  filled,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  placeholder: string;
  filled: boolean;
}) {
  return (
    <div className="flex items-start gap-2.5 py-1.5">
      <span
        className={cn(
          "mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg",
          filled ? "bg-secondary text-primary" : "bg-muted text-muted-foreground",
        )}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          {label}
        </dt>
        <dd
          className={cn(
            "mt-0.5 text-xs leading-relaxed break-words",
            filled ? "text-foreground" : "text-muted-foreground/70",
          )}
        >
          {filled ? value : placeholder}
        </dd>
      </div>
    </div>
  );
}

export function MerchantOnboardingPreview({
  businessName,
  slug,
  description,
  address,
  phone,
  dialCode,
  hasPin,
  isOpen,
  logoUrl,
  themeColor,
  category,
}: MerchantOnboardingPreviewProps) {
  const trimmedName = businessName.trim();
  const trimmedSlug = slug.trim().toLowerCase();
  const trimmedDescription = description.trim();
  const trimmedAddress = address.trim();
  const trimmedPhone = phone.trim();

  const displayName = trimmedName || "Your store name";
  const displaySlug = trimmedSlug.replace(/\s+/g, "-") || "your-store";
  const displayPhone = trimmedPhone ? `${dialCode} ${trimmedPhone}` : "";
  const initial = Array.from(displayName)[0]?.toUpperCase() || "Z";
  const categoryLabel = category?.trim() || "Your storefront";
  const coverColor =
    themeColor && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(themeColor)
      ? themeColor
      : "var(--primary)";

  const readiness = [
    { label: "Name", done: trimmedName.length >= 3 },
    { label: "Address", done: trimmedAddress.length >= 10 },
    { label: "Map pin", done: hasPin },
    { label: "Phone", done: trimmedPhone.length >= 7 },
  ];
  const readyCount = readiness.filter((item) => item.done).length;
  const allReady = readyCount === readiness.length;
  const progress = Math.round((readyCount / readiness.length) * 100);

  return (
    <>
      <div className="overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-elevated">
        <div
          className="relative h-36 overflow-hidden sm:h-40"
          style={{ backgroundColor: coverColor }}
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-br from-black/5 via-black/15 to-black/70"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-25"
            style={{
              backgroundImage: "radial-gradient(rgba(255,255,255,0.9) 1px, transparent 1px)",
              backgroundSize: "14px 14px",
            }}
          />
          <div
            aria-hidden="true"
            className="absolute -top-12 -right-10 size-36 rounded-full border border-white/20"
          />
          <div
            aria-hidden="true"
            className="absolute -top-6 -right-4 size-24 rounded-full bg-white/10"
          />

          <span
            className={cn(
              "absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold shadow-sm",
              isOpen
                ? "bg-white/95 text-emerald-800"
                : "bg-black/35 text-white/90 ring-1 ring-white/25",
            )}
          >
            <span
              aria-hidden="true"
              className={cn("size-1.5 rounded-full", isOpen ? "bg-emerald-500" : "bg-white/60")}
            />
            {isOpen ? "Open now" : "Closed"}
          </span>

          <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 bg-linear-to-t from-black/35 to-transparent p-4 pt-12">
            <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-white/85 bg-white text-base font-bold text-primary shadow-lg sm:size-14 sm:text-lg">
              {logoUrl ? (
                <img src={logoUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                initial
              )}
            </div>
            <div className="min-w-0 flex-1 pb-0.5">
              <p className="truncate text-[10px] font-bold tracking-[0.16em] text-white/75 uppercase">
                {categoryLabel}
              </p>
              <h3 className="mt-0.5 line-clamp-2 font-display text-[1.35rem] leading-[1.12] break-words text-white sm:text-2xl">
                {displayName}
              </h3>
            </div>
          </div>
        </div>

        <div className="bg-card p-4">
          <p
            className={cn(
              "text-[13px] leading-relaxed",
              trimmedDescription
                ? "line-clamp-3 text-muted-foreground"
                : "text-muted-foreground/70",
            )}
          >
            {trimmedDescription ||
              "Your story starts here — add a short description to tell customers what makes your place special."}
          </p>

          <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-border bg-background px-3 py-2.5">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
              <Link2 className="size-3.5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">
              /m/{displaySlug}
            </span>
            <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-secondary-foreground">
              Your link
            </span>
          </div>

          <dl className="mt-3 space-y-0.5">
            <PreviewInfoRow
              icon={<MapPin className="size-3.5" aria-hidden="true" />}
              label="Address"
              value={trimmedAddress}
              placeholder="Add your street address"
              filled={Boolean(trimmedAddress)}
            />
            <PreviewInfoRow
              icon={<Phone className="size-3.5" aria-hidden="true" />}
              label="Phone"
              value={displayPhone}
              placeholder="Add a contact number"
              filled={Boolean(trimmedPhone)}
            />
            <PreviewInfoRow
              icon={<Navigation className="size-3.5" aria-hidden="true" />}
              label="Discover map"
              value="Visible on the map"
              placeholder="Pin your store to appear in Discover"
              filled={hasPin}
            />
          </dl>
        </div>
      </div>

      <section
        aria-label="Storefront readiness"
        className="mt-3 rounded-2xl border border-border bg-card p-4 shadow-soft"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-foreground">Storefront readiness</p>
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[10px] font-semibold",
              allReady
                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "bg-secondary text-secondary-foreground",
            )}
          >
            {allReady ? "Ready" : `${readyCount} of ${readiness.length}`}
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Storefront readiness"
          aria-valuemin={0}
          aria-valuemax={readiness.length}
          aria-valuenow={readyCount}
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>

        <ul className="mt-3.5 grid grid-cols-2 gap-x-3 gap-y-2">
          {readiness.map((item) => (
            <li key={item.label} className="flex items-center gap-2 text-xs">
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-4 shrink-0 place-items-center rounded-full transition-colors",
                  item.done
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-background text-transparent",
                )}
              >
                <Check className="size-2.5" strokeWidth={3} />
              </span>
              <span className={item.done ? "font-medium text-foreground" : "text-muted-foreground"}>
                <span className="sr-only">{item.done ? "Complete: " : "Incomplete: "}</span>
                {item.label}
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
          {allReady
            ? "Everything looks good — your storefront is ready to publish."
            : "Complete the remaining essentials to finish your storefront."}
        </p>
      </section>

      <p className="mt-3 px-1 text-xs leading-relaxed text-muted-foreground">
        This preview updates as you type. Customers see this storefront in Discover and when they
        open your branded link.
      </p>
    </>
  );
}
