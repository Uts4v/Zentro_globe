import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";
import { appRoutes } from "@/shared/lib/routes";
import { GoogleAuthButton } from "./GoogleAuthButton";

export const customerAuthLabel =
  "text-xs font-semibold tracking-wide text-foreground/80";

function MinimalLoyaltyCardPreview() {
  return (
    <div className="w-full max-w-[300px]">
      <div className="rounded-3xl bg-[#103829] p-6 text-[#f8f3e8] shadow-[0_28px_60px_-24px_rgba(16,56,41,0.45)] ring-1 ring-inset ring-white/10">
        <div className="flex items-center justify-between">
          <ZentroLogo className="h-5 w-auto text-[#f8f3e8]" title="" />
          <span className="rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#e6d7b9]">
            Member pass
          </span>
        </div>

        <div className="mt-7 grid grid-cols-5 gap-2.5">
          {[true, true, true, true, false].map((filled, idx) => (
            <span
              key={idx}
              className={`grid aspect-square place-items-center rounded-full border text-xs font-bold transition-colors ${
                filled
                  ? "border-[#d8f36a] bg-[#d8f36a] text-[#103829]"
                  : "border-dashed border-white/30 bg-white/5 text-white/40"
              }`}
            >
              {filled ? "✓" : "★"}
            </span>
          ))}
        </div>

        <div className="mt-6 flex items-end justify-between border-t border-white/12 pt-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-white/55">Progress</p>
            <p className="mt-0.5 text-sm font-semibold">4 of 5 visits</p>
          </div>
          <span className="text-[11px] font-medium text-[#d8f36a]">1 away from free</span>
        </div>
      </div>

      <p className="mt-7 text-center text-xs leading-relaxed text-[#4b5650]">
        Order from your table, collect stamps automatically, and redeem rewards in one tap.
      </p>
    </div>
  );
}

export function CustomerAuthScreen({
  children,
  showShowcase = true,
}: {
  children: ReactNode;
  showShowcase?: boolean;
}) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 sm:px-8 md:py-4 lg:px-12">
          <Link
            to={appRoutes.home}
            className="inline-flex min-h-[40px] items-center text-ink transition-opacity hover:opacity-80"
            aria-label="Zentro home"
          >
            <ZentroLogo className="h-7 w-auto" title="" />
          </Link>
          <Link
            to={appRoutes.home}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to home</span>
          </Link>
        </div>
      </header>

      <main
        className={
          showShowcase
            ? "mx-auto grid max-w-6xl items-center gap-10 px-5 pt-8 pb-12 sm:px-8 sm:pt-12 lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] lg:gap-16 lg:px-12"
            : "mx-auto flex max-w-md flex-col px-5 pt-10 pb-12 sm:px-6"
        }
      >
        {showShowcase && (
          <aside
            aria-hidden="true"
            className="hidden min-h-[520px] flex-col items-center justify-center rounded-t-[7rem] rounded-b-3xl border border-border/60 bg-[#f4efe4] px-8 py-12 lg:flex"
          >
            <MinimalLoyaltyCardPreview />
          </aside>
        )}

        <div className="mx-auto flex w-full max-w-[420px] flex-col">{children}</div>
      </main>
    </div>
  );
}

export function CustomerAuthTabs({ active }: { active: "login" | "signup" }) {
  return (
    <div
      className="inline-grid w-full grid-cols-2 rounded-xl border border-border/80 bg-mist/60 p-1 text-xs font-semibold"
      role="tablist"
      aria-label="Account access"
    >
      <Link
        to={appRoutes.customerLogin}
        search={{ redirect: undefined }}
        role="tab"
        aria-selected={active === "login"}
        className={`rounded-lg py-2 text-center transition-all ${
          active === "login"
            ? "bg-background text-ink shadow-xs"
            : "text-muted-foreground hover:text-ink"
        }`}
      >
        Sign in
      </Link>
      <Link
        to={appRoutes.customerSignup}
        search={{ redirect: undefined }}
        role="tab"
        aria-selected={active === "signup"}
        className={`rounded-lg py-2 text-center transition-all ${
          active === "signup"
            ? "bg-background text-ink shadow-xs"
            : "text-muted-foreground hover:text-ink"
        }`}
      >
        Create account
      </Link>
    </div>
  );
}

export function CustomerAuthField({
  label,
  labelAction,
  icon,
  type,
  onChange,
  ...inputProps
}: Omit<ComponentProps<"input">, "onChange"> & {
  label: string;
  labelAction?: ReactNode;
  icon: ReactNode;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";
  const resolvedType = isPassword ? (revealed ? "text" : "password") : type;

  return (
    <div className="block">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className={customerAuthLabel}>
          {label}
        </label>
        {labelAction}
      </div>
      <div className="relative mt-1.5">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground/80"
        >
          {icon}
        </span>
        <input
          {...inputProps}
          id={id}
          type={resolvedType}
          required
          onChange={(event) => onChange(event.target.value)}
          className={`h-12 w-full rounded-xl border border-border bg-surface pl-10 text-sm text-ink outline-none transition-all placeholder:text-muted-foreground/55 hover:border-foreground/25 focus:border-primary focus:ring-2 focus:ring-primary/15 ${
            isPassword ? "pr-11" : "pr-3.5"
          }`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((v) => !v)}
            aria-label={revealed ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            className="absolute right-2.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-mist hover:text-ink"
          >
            {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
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
      className="mt-5 grid h-12 w-full cursor-pointer place-items-center rounded-xl bg-ink-contrast text-sm font-semibold text-primary-foreground transition-all hover:opacity-92 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
    >
      {busy ? (
        <Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />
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
      className="mt-5 rounded-xl border border-destructive/25 bg-destructive/8 px-3.5 py-2.5 text-sm text-destructive"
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
    <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-5 py-6 text-center">
      <div role="status" className="wrap-break-word">
        <p className="text-sm font-semibold text-emerald-800">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-emerald-700">{children}</p>
      </div>
      <Link
        to={appRoutes.auth}
        className="mt-4 inline-flex h-10 items-center justify-center rounded-full bg-ink-contrast px-5 text-xs font-semibold text-primary-foreground"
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
      <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border/80" />
        <span>or</span>
        <span className="h-px flex-1 bg-border/80" />
      </div>
      <GoogleAuthButton {...props} appearance="customer" />
    </>
  );
}
