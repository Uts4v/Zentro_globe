import { appRoutes } from "@/shared/lib/routes";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/shared/lib/auth";
import { AuthError, AuthGoogle, AuthScreen, authLink } from "@/features/auth/components/AuthScreen";
import { DEFAULT_DIAL_CODE } from "@/shared/lib/country-codes";

import { CustomerSignupFields } from "../components/CustomerSignupFields";

export function CustomerSignup() {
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
            <Link to={appRoutes.customerLogin} search={{ redirect: undefined }} className={authLink}>
              Sign in
            </Link>
          </p>
          <Link to={appRoutes.merchantSignup} search={{ redirect: undefined }} className={authLink}>
            Register your business
          </Link>
        </>
      }
    >
      <AuthError message={error} />
      <CustomerSignupFields
        handleSubmit={handleSubmit}
        name={name}
        setName={setName}
        email={email}
        setEmail={setEmail}
        dialCode={dialCode}
        setDialCode={setDialCode}
        localNumber={localNumber}
        handlePhoneChange={handlePhoneChange}
        password={password}
        setPassword={setPassword}
        confirmPassword={confirmPassword}
        setConfirmPassword={setConfirmPassword}
        busy={busy}
      />
      <AuthGoogle label="Sign up with Google" onToken={handleGoogleToken} onError={setError} />
    </AuthScreen>
  );
}
