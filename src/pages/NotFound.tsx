import { appRoutes } from "@/shared/lib/routes";
import { Link } from "@tanstack/react-router";

export function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="glass max-w-md rounded-3xl p-10 text-center">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">404</p>
        <h1 className="font-display mt-3 text-5xl text-ink">Lost in the steam</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          This page wandered off. Let's head back to the counter.
        </p>
        <Link
          to={appRoutes.home}
          className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-ink-contrast px-6 text-sm font-medium text-primary-foreground"
        >
          Back home
        </Link>
      </div>
    </div>
  );
}
