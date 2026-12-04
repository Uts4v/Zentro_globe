// routes/auth.merchant.tsx - Merchant auth selector page
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { AuthScreen, authLink } from "@/components/auth/AuthScreen";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/auth/merchant")({
  head: () => ({ meta: [{ title: "Merchant Auth · Zentro" }] }),
  component: MerchantAuth,
});

function MerchantAuth() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (pathname !== "/auth/merchant") {
    return <Outlet />;
  }

  return (
    <AuthScreen
      context="Merchant account"
      title="Your merchant account"
      description="Sign in to manage your store or register a new business."
      footer={
        <Link to="/auth/login" search={{ redirect: undefined }} className={authLink}>
          Customer sign in
        </Link>
      }
    >
      <div className="flex flex-wrap gap-3">
        <Button asChild className="min-h-[46px] rounded-lg shadow-none">
          <Link to="/auth/merchant/login" search={{ redirect: undefined }}>
            Merchant sign in
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="min-h-[46px] rounded-lg bg-surface shadow-none"
        >
          <Link to="/auth/merchant/signup" search={{ redirect: undefined }}>
            Register your business
          </Link>
        </Button>
      </div>
    </AuthScreen>
  );
}
