import { Link } from "@tanstack/react-router";
import { ArrowLeft, Eye, EyeOff, Loader2 } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { appRoutes } from "@/shared/lib/routes";
import { CafeIllustration } from "./CafeIllustration";
import { GoogleAuthButton } from "./GoogleAuthButton";

export const authLink =
  "inline-flex min-h-[40px] items-center gap-1.5 rounded-sm font-semibold text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

export const authLabel = "text-xs font-semibold tracking-wide text-foreground/85";

export function AuthScreen({
  context,
  title,
  description,
  tabs,
  children,
  footer,
}: {
  context: string;
  title: string;
  description: string;
  tabs?: "login" | "signup";
  children: ReactNode;
  footer?: ReactNode;
}) {
  const titleId = useId();

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 sm:px-8 md:py-4 lg:px-12">
          <Link to="/" aria-label="Zentro home" className="inline-flex min-h-[40px] items-center transition-opacity hover:opacity-80">
            <ZentroLogo className="h-7 w-auto" title="" />
          </Link>
          <Link
            to="/"
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft size={15} aria-hidden="true" /> Back to home
          </Link>
        </div>
      </header>
      <main
        aria-labelledby={titleId}
        className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-8 pb-12 sm:px-8 sm:pt-12 lg:grid-cols-[minmax(0,.92fr)_minmax(0,1.08fr)] lg:gap-16 lg:px-12"
      >
        <div
          aria-hidden="true"
          className="hidden min-h-[540px] overflow-hidden rounded-t-[7rem] rounded-b-3xl bg-gradient-to-b from-spruce to-[#0e4425] px-8 py-10 text-ticket shadow-[0_32px_70px_-34px_rgba(14,68,37,0.55)] ring-1 ring-inset ring-white/10 lg:flex lg:flex-col lg:items-center lg:justify-center"
        >
          <CafeIllustration className="w-full max-w-[360px]" />
          <ZentroLogo className="mt-2 h-7 w-auto text-ticket" title="" />
          <p className="mt-3 text-[10px] font-semibold tracking-[0.24em] text-ticket/65 uppercase">
            POS · Kitchen · Loyalty
          </p>
        </div>
        <div className="mx-auto w-full max-w-[430px]">
          {tabs && <MerchantAuthTabs active={tabs} />}
          <div className={`mb-6 border-b border-border/75 pb-5 ${tabs ? "mt-6" : ""}`}>
            <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] text-muted-foreground uppercase">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-(--brass,var(--gold))" />
              {context}
            </p>
            <h1
              id={titleId}
              className="mt-2 font-editorial text-[clamp(2.45rem,5vw,3.45rem)] leading-[.99] font-normal tracking-tight text-primary"
            >
              {title}
            </h1>
            <p className="mt-2.5 max-w-[42ch] text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
          {children}
          {footer && (
            <div className="mt-6 border-t border-border/75 pt-4 text-xs text-muted-foreground">
              {footer}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function MerchantAuthTabs({ active }: { active: "login" | "signup" }) {
  return (
    <div
      className="inline-grid w-full grid-cols-2 rounded-xl border border-border/80 bg-mist/60 p-1 text-xs font-semibold"
      role="tablist"
      aria-label="Merchant access"
    >
      <Link
        to={appRoutes.merchantLogin}
        search={{ redirect: undefined }}
        role="tab"
        aria-selected={active === "login"}
        className={`rounded-lg py-2 text-center transition-all ${
          active === "login"
            ? "bg-background text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        Sign in
      </Link>
      <Link
        to={appRoutes.merchantSignup}
        search={{ redirect: undefined }}
        role="tab"
        aria-selected={active === "signup"}
        className={`rounded-lg py-2 text-center transition-all ${
          active === "signup"
            ? "bg-background text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        Register store
      </Link>
    </div>
  );
}

export function AuthField({
  label,
  labelAction,
  type,
  onChange,
  ...inputProps
}: Omit<ComponentProps<typeof Input>, "onChange" | "id"> & {
  label: string;
  labelAction?: ReactNode;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";
  const resolvedType = isPassword ? (revealed ? "text" : "password") : type;

  return (
    <div className="grid min-w-0 gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className={authLabel}>
          {label}
        </label>
        {labelAction}
      </div>
      <div className="relative">
        <Input
          {...inputProps}
          id={id}
          type={resolvedType}
          required
          onChange={(event) => onChange(event.target.value)}
          className={`h-12 rounded-xl border-border bg-surface px-3.5 text-[15px] shadow-none transition-colors hover:border-foreground/25 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15 focus-visible:ring-offset-0 md:text-[15px] ${
            isPassword ? "pr-11" : ""
          }`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((v) => !v)}
            aria-label={revealed ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-mist hover:text-foreground"
          >
            {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
}

export function AuthSubmit({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <Button
      type="submit"
      disabled={busy}
      aria-busy={busy}
      className="mt-1.5 h-12 w-full cursor-pointer rounded-xl font-semibold shadow-none transition-all active:scale-[0.99]"
    >
      {busy && <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />}
      {children}
    </Button>
  );
}

export function AuthError({ message }: { message: string | null }) {
  return message ? (
    <p
      role="alert"
      className="mb-4 rounded-xl border border-destructive/30 bg-destructive/8 px-3.5 py-2.5 text-sm text-destructive"
    >
      {message}
    </p>
  ) : null;
}

export function AuthSuccess({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-4 py-3 text-sm">
      <div role="status" className="wrap-break-word">
        <p className="font-bold text-foreground">{title}</p>
        <p className="mt-1 text-muted-foreground">{children}</p>
      </div>
      <Link to="/auth" className={authLink}>
        Back to sign in
      </Link>
    </div>
  );
}

export function AuthGoogle(props: Omit<ComponentProps<typeof GoogleAuthButton>, "className">) {
  return (
    <div className="mt-5">
      <div className="mb-4 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border/80" />
        <span>or</span>
        <span className="h-px flex-1 bg-border/80" />
      </div>
      <GoogleAuthButton {...props} />
    </div>
  );
}
