import { Link } from "@tanstack/react-router";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { ZentroLogo } from "@/components/brand/ZentroLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CafeIllustration } from "./CafeIllustration";
import { GoogleAuthButton } from "./GoogleAuthButton";

export const authLink =
  "inline-flex min-h-[44px] items-center gap-2 rounded-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

export const authLabel = "text-sm font-semibold text-foreground";

export function AuthScreen({
  context,
  title,
  description,
  children,
  footer,
}: {
  context: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const titleId = useId();

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-[1260px] items-center justify-between px-5 py-2.5 sm:px-8 md:py-4 lg:px-12">
          <Link to="/" aria-label="Zentro home" className={authLink}>
            <ZentroLogo className="h-8 w-auto" title="" />
          </Link>
          <Link to="/" className={`${authLink} text-sm`}>
            <ArrowLeft size={16} aria-hidden="true" /> Back to home
          </Link>
        </div>
      </header>
      <main
        aria-labelledby={titleId}
        className="mx-auto grid max-w-[1080px] items-start gap-10 px-5 pt-8 pb-10 sm:px-8 sm:pt-11 lg:grid-cols-[minmax(0,.95fr)_minmax(0,1.05fr)] lg:gap-14 lg:px-12"
      >
        <div
          aria-hidden="true"
          className="hidden min-h-[520px] overflow-hidden rounded-t-[7rem] rounded-b-2xl bg-[var(--brand-primary)] px-6 py-9 text-ticket lg:flex lg:flex-col lg:items-center lg:justify-center"
        >
          <CafeIllustration className="w-full" />
          <ZentroLogo className="h-8 w-auto" title="" />
        </div>
        <div className="mx-auto w-full max-w-[28rem]">
          <div className="mb-6 border-b border-border pb-5">
            <p className="flex items-center gap-2.5 text-[11px] font-bold tracking-[0.18em] text-muted-foreground uppercase">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-[var(--brass,var(--gold))]"
              />
              {context}
            </p>
            <h1
              id={titleId}
              className="mt-2 font-editorial text-[clamp(2.75rem,6vw,4rem)] leading-[.98] font-normal tracking-[-.025em] text-primary"
            >
              {title}
            </h1>
            <p className="mt-3 max-w-[45ch] text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
          {children}
          {footer && (
            <div className="mt-5 border-t border-border pt-2 text-sm text-muted-foreground">
              {footer}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export function AuthField({
  label,
  onChange,
  ...inputProps
}: Omit<ComponentProps<typeof Input>, "onChange" | "id"> & {
  label: string;
  onChange: (value: string) => void;
}) {
  const id = useId();

  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className={authLabel}>
        {label}
      </label>
      <Input
        {...inputProps}
        id={id}
        required
        onChange={(event) => onChange(event.target.value)}
        className="h-[46px] rounded-lg bg-surface px-3 text-[16px] shadow-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-offset-background md:text-[16px]"
      />
    </div>
  );
}

export function AuthSubmit({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <Button
      type="submit"
      disabled={busy}
      aria-busy={busy}
      className="mt-1 h-[46px] w-full rounded-lg shadow-none"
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
      className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-foreground"
    >
      {message}
    </p>
  ) : null;
}

export function AuthSuccess({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-surface px-4 py-3 text-sm">
      <div role="status" className="break-words">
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
    <div className="mt-4">
      <div className="mb-3 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <GoogleAuthButton {...props} />
    </div>
  );
}
