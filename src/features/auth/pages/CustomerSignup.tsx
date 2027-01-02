import { appRoutes } from "@/shared/lib/routes";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/shared/lib/auth";
import { DEFAULT_DIAL_CODE } from "@/shared/lib/country-codes";

import {
  CustomerAuthError,
  CustomerAuthGoogle,
  CustomerAuthScreen,
  CustomerAuthTabs,
} from "../components/CustomerAuthScreen";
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
    <CustomerAuthScreen>
      <CustomerAuthTabs active="signup" />

      <div className="mt-7">
        <h1 className="font-editorial text-[clamp(2.3rem,4.8vw,3.15rem)] leading-[1.03] tracking-tight text-ink">
          Join the loyalty club.
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Earn points from your very first order. No card needed.
        </p>
      </div>

      <CustomerAuthError message={error} />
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

      <CustomerAuthGoogle
        label="Sign up with Google"
        onToken={handleGoogleToken}
        onError={setError}
      />

      <div className="mt-7 border-t border-border/70 pt-5 text-center text-xs text-muted-foreground">
        Running a café or restaurant?{" "}
        <Link
          to={appRoutes.merchantSignup}
          search={{ redirect: undefined }}
          className="font-semibold text-ink underline-offset-4 hover:underline"
        >
          Register your business →
        </Link>
      </div>
    </CustomerAuthScreen>
  );
}
