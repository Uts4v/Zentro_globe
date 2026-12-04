// routes/auth.signup.tsx — Customer sign-up only
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import {
  AuthError,
  AuthField,
  AuthGoogle,
  AuthScreen,
  AuthSubmit,
  authLabel,
  authLink,
} from "@/components/auth/AuthScreen";
import { COUNTRY_CODES, DEFAULT_DIAL_CODE } from "@/lib/country-codes";
import { ChevronDown } from "lucide-react";

export const Route = createFileRoute("/auth/signup")({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: (search.redirect as string) || undefined,
  }),
  head: () => ({ meta: [{ title: "Customer Sign Up · Zentro" }] }),
  component: CustomerSignup,
});

function CustomerSignup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [dialCode, setDialCode] = useState(DEFAULT_DIAL_CODE);
  const [localNumber, setLocalNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { signUp, googleAuth } = useAuth();
  const navigate = useNavigate();
  const { redirect } = useSearch({ from: "/auth/signup" });

  const phone = `${dialCode}${localNumber}`;
  // Optional: only send a number the person actually typed. A bare country
  // code is not a phone number and used to block the whole sign-up.
  const typedPhone = localNumber.replace(/\D/g, "").length > 0 ? phone : "";

  const handlePhoneChange = (raw: string) => {
    // Keep the country code visible only in the selector, including on international paste.
    setLocalNumber(raw.startsWith(dialCode) ? raw.slice(dialCode.length) : raw);
  };

  const handleGoogleToken = async (idToken: string) => {
    setError(null);
    const { error: err } = await googleAuth(idToken, {
      role: "customer",
      phone: typedPhone,
    });
    if (err) {
      setError(err);
      return;
    }
    navigate({ to: redirect || "/", replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      const { error: err } = await signUp(email, password, name, {
        role: "customer",
        confirmPassword,
        phone: typedPhone,
      });
      if (err) {
        setError(err);
        return;
      }
      navigate({ to: redirect || "/", replace: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen
      context="Customer account"
      title="Create your customer account"
      description="Join café loyalty programs and keep your rewards in one place."
      footer={
        <>
          <p className="flex flex-wrap items-center gap-x-2">
            Already have an account?
            <Link to="/auth/login" search={{ redirect: undefined }} className={authLink}>
              Sign in
            </Link>
          </p>
          <Link to="/auth/merchant/signup" search={{ redirect: undefined }} className={authLink}>
            Register your business
          </Link>
        </>
      }
    >
      <AuthError message={error} />
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <AuthField
          label="Your name"
          name="name"
          autoComplete="name"
          value={name}
          onChange={setName}
        />
        <AuthField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
        />
        <div className="grid gap-1.5">
          <label htmlFor="customer-phone" className={authLabel}>
            Mobile number <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <div className="flex h-[46px] min-w-0 rounded-lg border border-input bg-surface focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1 focus-within:ring-offset-background">
            <div className="relative shrink-0 border-r border-input">
              <select
                name="country-code"
                value={dialCode}
                onChange={(event) => setDialCode(event.target.value)}
                aria-label="Country code"
                className="h-full cursor-pointer appearance-none rounded-l-lg bg-transparent pr-7 pl-3 text-[16px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                {COUNTRY_CODES.map((country) => (
                  <option key={country.code} value={country.dial}>
                    {country.flag} {country.dial}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
            </div>
            <input
              id="customer-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              value={localNumber}
              onChange={(event) => handlePhoneChange(event.target.value)}
              className="min-w-0 flex-1 rounded-r-lg bg-transparent px-3 text-[16px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            />
          </div>
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <AuthField
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
          />
          <AuthField
            label="Confirm password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={setConfirmPassword}
          />
        </div>
        <AuthSubmit busy={busy}>Create account</AuthSubmit>
      </form>
      <AuthGoogle label="Sign up with Google" onToken={handleGoogleToken} onError={setError} />
    </AuthScreen>
  );
}
