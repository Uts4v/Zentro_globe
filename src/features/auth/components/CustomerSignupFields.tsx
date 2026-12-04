import { AuthField, AuthSubmit, authLabel } from "@/features/auth/components/AuthScreen";
import { COUNTRY_CODES } from "@/shared/lib/country-codes";
import { ChevronDown } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

type CustomerSignupFieldsProps = {
  handleSubmit: (e: React.FormEvent) => Promise<void>;
  name: string;
  setName: Dispatch<SetStateAction<string>>;
  email: string;
  setEmail: Dispatch<SetStateAction<string>>;
  dialCode: string;
  setDialCode: Dispatch<SetStateAction<string>>;
  localNumber: string;
  handlePhoneChange: (raw: string) => void;
  password: string;
  setPassword: Dispatch<SetStateAction<string>>;
  confirmPassword: string;
  setConfirmPassword: Dispatch<SetStateAction<string>>;
  busy: boolean;
};

export function CustomerSignupFields({
  handleSubmit,
  name,
  setName,
  email,
  setEmail,
  dialCode,
  setDialCode,
  localNumber,
  handlePhoneChange,
  password,
  setPassword,
  confirmPassword,
  setConfirmPassword,
  busy,
}: CustomerSignupFieldsProps) {
  return (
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
  );
}
