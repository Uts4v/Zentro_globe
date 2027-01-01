import { Link } from "@tanstack/react-router";
import { ArrowRight, Loader2 } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";
import { appRoutes } from "@/shared/lib/routes";
import { GoogleAuthButton } from "./GoogleAuthButton";

export const customerAuthLabel = "text-[11px] uppercase tracking-[0.18em] text-muted-foreground";

export function CustomerAuthScreen({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pb-10 pt-10">
      <Link
        to={appRoutes.home}
        className="inline-flex self-start items-center text-ink"
        aria-label="Zentro home"
      >
        <ZentroLogo className="h-7 w-auto" title="" />
      </Link>
      {children}
    </main>
  );
}

export function CustomerAuthField({
  label,
  icon,
  onChange,
  ...inputProps
}: Omit<ComponentProps<"input">, "onChange"> & {
  label: string;
  icon: ReactNode;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className={customerAuthLabel}>{label}</span>
      <div className="relative mt-1.5">
        <span
          aria-hidden="true"
          className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
        >
          {icon}
        </span>
        <input
          {...inputProps}
          required
          onChange={(event) => onChange(event.target.value)}
          className="h-14 w-full rounded-2xl bg-mist pl-11 pr-4 text-sm text-ink outline-none transition-all placeholder:text-muted-foreground/60 focus:ring-2 focus:ring-ember/40"
        />
      </div>
    </label>
  );
}

export function CustomerAuthSubmit({
  busy,
  children,
  arrow = false,
}: {
  busy: boolean;
  children: string;
  arrow?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={busy}
      aria-busy={busy}
      aria-label={children}
      className="mt-6 grid h-14 w-full place-items-center rounded-2xl bg-ink-contrast text-sm font-medium text-primary-foreground shadow-ember transition-all hover:opacity-90 disabled:opacity-50"
    >
      {busy ? (
        <Loader2 aria-hidden="true" className="h-5 w-5 motion-safe:animate-spin" />
      ) : arrow ? (
        <span className="flex items-center gap-2">
          {children} <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </span>
      ) : (
        children
      )}
    </button>
  );
}

export function CustomerAuthError({ message }: { message: string | null }) {
  return message ? (
    <div
      role="alert"
      className="mt-6 rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
    >
      {message}
    </div>
  ) : null;
}

export function CustomerAuthSuccess({
  title,
  children,
  linkLabel,
}: {
  title: string;
  children: ReactNode;
  linkLabel: string;
}) {
  return (
    <div className="mt-10 rounded-2xl bg-emerald-50 px-5 py-6 text-center">
      <div role="status" className="wrap-break-word">
        <p className="text-sm font-medium text-emerald-700">{title}</p>
        <p className="mt-1 text-xs text-emerald-600">{children}</p>
      </div>
      <Link
        to={appRoutes.auth}
        className="mt-4 inline-flex h-10 items-center justify-center rounded-full bg-ink-contrast px-5 text-xs font-medium text-primary-foreground"
      >
        {linkLabel}
      </Link>
    </div>
  );
}

export function CustomerAuthGoogle(
  props: Pick<ComponentProps<typeof GoogleAuthButton>, "onToken" | "onError" | "label">,
) {
  return (
    <>
      <div className="mt-5 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className="mt-5">
        <GoogleAuthButton {...props} appearance="customer" />
      </div>
    </>
  );
}
