import { COUNTRY_CODES } from "@/shared/lib/country-codes";
import { ChevronDown, Lock, Mail, Phone, User } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { CustomerAuthField, CustomerAuthSubmit, customerAuthLabel } from "./CustomerAuthScreen";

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
    <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
      <CustomerAuthField
        label="Full name"
        name="name"
        autoComplete="name"
        placeholder="Maya Rivera"
        icon={<User className="h-4 w-4" />}
        value={name}
        onChange={setName}
      />
      <CustomerAuthField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        icon={<Mail className="h-4 w-4" />}
        value={email}
        onChange={setEmail}
      />
      <div>
        <label htmlFor="customer-phone" className={customerAuthLabel}>
          Mobile number <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <div className="mt-1.5 flex h-12 items-stretch overflow-hidden rounded-xl border border-border bg-surface transition-all hover:border-foreground/25 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
          <div className="relative shrink-0">
            <select
              name="country-code"
              value={dialCode}
              onChange={(event) => setDialCode(event.target.value)}
              aria-label="Country code"
              className="h-full cursor-pointer appearance-none bg-transparent pl-3.5 pr-7 text-sm font-medium text-ink outline-none"
            >
              {COUNTRY_CODES.map((country) => (
                <option key={country.code} value={country.dial}>
                  {country.flag} {country.dial}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
          </div>
          <span className="my-3 w-px shrink-0 bg-border" />
          <div className="relative flex min-w-0 flex-1 items-center">
            <Phone
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
            />
            <input
              id="customer-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="98765 43210"
              value={localNumber}
              onChange={(event) => handlePhoneChange(event.target.value)}
              className="h-full w-full bg-transparent pl-9 pr-3.5 text-sm text-ink outline-none placeholder:text-muted-foreground/55"
            />
          </div>
        </div>
      </div>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <CustomerAuthField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="Create password"
          icon={<Lock className="h-4 w-4" />}
          value={password}
          onChange={setPassword}
        />
        <CustomerAuthField
          label="Confirm"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          placeholder="Repeat password"
          icon={<Lock className="h-4 w-4" />}
          value={confirmPassword}
          onChange={setConfirmPassword}
        />
      </div>
      <CustomerAuthSubmit busy={busy} arrow>
        Create account
      </CustomerAuthSubmit>
    </form>
  );
}
