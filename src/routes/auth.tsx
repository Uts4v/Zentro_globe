// routes/auth.tsx - Customer auth selector page
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { AuthScreen, authLink } from "@/components/auth/AuthScreen";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign In · Zentro" }] }),
  component: Auth,
});

function Auth() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (pathname !== "/auth") {
    return <Outlet />;
  }

  return (
    <AuthScreen
      context="Zentro accounts"
      title="Choose your account"
      description="Use a customer account for rewards, or a merchant account to manage your store."
    >
      <div className="grid gap-5">
        <section aria-labelledby="account-customer">
          <h2 id="account-customer" className="font-editorial text-3xl leading-tight text-primary">
            Customer
          </h2>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <Button asChild className="min-h-[46px] rounded-lg shadow-none">
              <Link to="/auth/login" search={{ redirect: undefined }}>
                Customer sign in
              </Link>
            </Button>
            <Link to="/auth/signup" search={{ redirect: undefined }} className={authLink}>
              Create an account
            </Link>
          </div>
        </section>
        <section aria-labelledby="account-merchant" className="border-t border-border pt-4">
          <h2 id="account-merchant" className="font-editorial text-3xl leading-tight text-primary">
            Merchant
          </h2>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <Button
              asChild
              variant="outline"
              className="min-h-[46px] rounded-lg bg-surface shadow-none"
            >
              <Link to="/auth/merchant/login" search={{ redirect: undefined }}>
                Merchant sign in
              </Link>
            </Button>
            <Link to="/auth/merchant/signup" search={{ redirect: undefined }} className={authLink}>
              Register your business
            </Link>
          </div>
        </section>
      </div>
    </AuthScreen>
  );
}
