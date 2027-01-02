import type { Dispatch, ReactNode, SetStateAction } from "react";
import type { UseFormReturn } from "react-hook-form";
import { ArrowRight, ChevronDown, Loader2, MapPin, Store } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/ui/form";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { LocationPicker } from "@/features/store-locator/components/LocationPicker";
import { type LatLng } from "@/features/store-locator/lib/geo";
import { COUNTRY_CODES } from "@/shared/lib/country-codes";
import { type OnboardingFormValues } from "../schema/onboarding.schema";

type MerchantOnboardingFieldsProps = {
  form: UseFormReturn<OnboardingFormValues>;
  onSubmit: (values: OnboardingFormValues) => void;
  coords: LatLng | null;
  setCoords: Dispatch<SetStateAction<LatLng | null>>;
  dialCode: string;
  setDialCode: Dispatch<SetStateAction<string>>;
  saving: boolean;
};

function FormSectionHeading({
  step,
  icon,
  title,
  description,
}: {
  step: number;
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3 border-b border-border pb-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold tracking-[0.16em] text-primary uppercase">
          Step {step}
        </p>
        <h2 className="mt-0.5 font-display text-lg text-foreground">{title}</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
          {description}
        </p>
      </div>
    </div>
  );
}

export function MerchantOnboardingFields({
  form,
  onSubmit,
  coords,
  setCoords,
  dialCode,
  setDialCode,
  saving,
}: MerchantOnboardingFieldsProps) {
  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-7 sm:space-y-8">
      <section aria-label="Store details" className="space-y-5">
        <FormSectionHeading
          step={1}
          icon={<Store className="size-4" aria-hidden="true" />}
          title="Store details"
          description="The name, link, and short intro customers will see when they find you."
        />

        <FormField
          control={form.control}
          name="business_name"
          render={({ field }) => (
            <FormItem className="space-y-1.5">
              <FormLabel className="font-semibold text-foreground">Business name</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g., The Cozy Corner Cafe"
                  autoComplete="organization"
                  className="h-11 rounded-xl bg-card px-3.5 text-base md:text-sm"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Shown on your storefront, receipts, and customer updates.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="slug"
          render={({ field }) => (
            <FormItem className="space-y-1.5">
              <FormLabel className="font-semibold text-foreground">
                Your branded URL{" "}
                <span className="font-normal text-muted-foreground">(optional)</span>
              </FormLabel>
              <div className="flex min-w-0 items-center overflow-hidden rounded-xl border border-input bg-card transition-colors focus-within:border-ring focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ring">
                <span
                  aria-hidden="true"
                  className="flex h-11 shrink-0 items-center border-r border-border bg-muted/60 px-3 text-sm font-medium text-muted-foreground"
                >
                  /m/
                </span>
                <FormControl>
                  <Input
                    placeholder="cafe-name"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="h-11 min-w-0 flex-1 rounded-none border-0 bg-transparent px-3.5 text-base shadow-none focus-visible:outline-none md:text-sm"
                    {...field}
                    onChange={(event) =>
                      field.onChange(
                        event.target.value
                          .toLowerCase()
                          .replace(/\s+/g, "-")
                          .replace(/[^a-z0-9-]/g, ""),
                      )
                    }
                  />
                </FormControl>
              </div>
              <FormDescription>
                {field.value?.trim() ? (
                  <>
                    Your storefront link will be{" "}
                    <span className="font-semibold break-all text-foreground">
                      /m/{field.value.trim()}
                    </span>
                    .
                  </>
                ) : (
                  "Optional — add a short custom link using lowercase letters, numbers, and hyphens."
                )}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem className="space-y-1.5">
              <FormLabel className="font-semibold text-foreground">
                Description <span className="font-normal text-muted-foreground">(optional)</span>
              </FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Tell customers what makes your place special..."
                  rows={3}
                  className="min-h-[96px] resize-y rounded-xl bg-card px-3.5 py-2.5 text-base md:text-sm"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                A sentence or two about your store, products, or atmosphere.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </section>

      <section aria-label="Location and contact" className="space-y-5">
        <FormSectionHeading
          step={2}
          icon={<MapPin className="size-4" aria-hidden="true" />}
          title="Location & contact"
          description="Help nearby customers find you and get in touch."
        />

        <FormField
          control={form.control}
          name="address"
          render={({ field }) => (
            <FormItem className="space-y-1.5">
              <FormLabel className="font-semibold text-foreground">Address</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="123 Main Street, Anytown"
                  autoComplete="street-address"
                  rows={2}
                  className="min-h-[80px] resize-y rounded-xl bg-card px-3.5 py-2.5 text-base md:text-sm"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Include street, area, and city so customers recognize it.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-foreground">Map location</p>
            <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">
              Used in Discover
            </span>
          </div>
          <LocationPicker value={coords} onChange={setCoords} />
          <p className="text-xs leading-relaxed text-muted-foreground">
            This pin is how nearby customers find you in Discover and see how far away you are. You
            can change it later in Store settings.
          </p>
        </div>

        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem className="space-y-1.5">
              <FormLabel className="font-semibold text-foreground">Public phone number</FormLabel>
              <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
                <div className="relative min-w-0">
                  <select
                    value={dialCode}
                    onChange={(e) => setDialCode(e.target.value)}
                    aria-label="Country code"
                    autoComplete="tel-country-code"
                    className="h-11 w-full min-w-0 cursor-pointer appearance-none truncate rounded-xl border border-input bg-card pr-9 pl-3 text-base text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring md:text-sm"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.dial}>
                        {c.flag} {c.name} ({c.dial})
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                </div>
                <FormControl>
                  <Input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder="Your business contact number"
                    className="h-11 min-w-0 rounded-xl bg-card px-3.5 text-base md:text-sm"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormDescription>Shown on your storefront so customers can call you.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </section>

      <div className="border-t border-border pt-5 sm:pt-6">
        <Button
          type="submit"
          size="lg"
          className="h-12 w-full rounded-xl text-[15px]"
          disabled={saving}
          aria-busy={saving}
        >
          {saving ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Saving your store…
            </>
          ) : (
            <>
              Continue to Dashboard
              <ArrowRight aria-hidden="true" />
            </>
          )}
        </Button>
        <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
          You can update these details anytime from Store settings.
        </p>
      </div>
    </form>
  );
}
