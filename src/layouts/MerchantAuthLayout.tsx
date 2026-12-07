import { appRoutes } from "@/shared/lib/routes";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { AuthScreen, authLink } from "@/features/auth/components/AuthScreen";
import { Button } from "@/shared/components/ui/button";

export function MerchantAuthLayout() {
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
        <Link to={appRoutes.customerLogin} search={{ redirect: undefined }} className={authLink}>
          Customer sign in
        </Link>
      }
    >
      <div className="flex flex-wrap gap-3">
        <Button asChild className="min-h-[46px] rounded-lg shadow-none">
          <Link to={appRoutes.merchantLogin} search={{ redirect: undefined }}>
            Merchant sign in
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="min-h-[46px] rounded-lg bg-surface shadow-none"
        >
          <Link to={appRoutes.merchantSignup} search={{ redirect: undefined }}>
            Register your business
          </Link>
        </Button>
      </div>
    </AuthScreen>
  );
}
