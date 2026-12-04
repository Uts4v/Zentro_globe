import type { UseFormReturn } from "react-hook-form";
import { Button } from "@/shared/components/ui/button";
import { LocationPicker } from "@/features/store-locator/components/LocationPicker";
import { type LatLng } from "@/features/store-locator/lib/geo";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/ui/form";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { ChevronDown } from "lucide-react";
import { COUNTRY_CODES } from "@/shared/lib/country-codes";
import { type OnboardingFormValues } from "../schema/onboarding.schema";
import type { Dispatch, SetStateAction } from "react";

type MerchantOnboardingFieldsProps = {
  form: UseFormReturn<OnboardingFormValues>;
  onSubmit: (values: OnboardingFormValues) => void;
  coords: LatLng | null;
  setCoords: Dispatch<SetStateAction<LatLng | null>>;
  dialCode: string;
  setDialCode: Dispatch<SetStateAction<string>>;
  saving: boolean;
};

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
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
      <FormField
        control={form.control}
        name="business_name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Business Name</FormLabel>
            <FormControl>
              <Input placeholder="e.g., The Cozy Corner Cafe" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="slug"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Your branded URL</FormLabel>
            <FormControl>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">/m/</span>
                <Input placeholder="cafe-name" {...field} />
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="address"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Address</FormLabel>
            <FormControl>
              <Textarea placeholder="123 Main Street, Anytown" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="space-y-2">
        <p className="text-sm font-medium">Map location</p>
        <LocationPicker value={coords} onChange={setCoords} />
        <p className="text-xs text-muted-foreground">
          This pin is how nearby customers find you in Discover and see how far away you are. You
          can change it later in Store settings.
        </p>
      </div>

      <FormField
        control={form.control}
        name="phone"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Public Phone Number</FormLabel>
            <FormControl>
              <div className="flex items-center gap-2">
                <div className="relative shrink-0">
                  <select
                    value={dialCode}
                    onChange={(e) => setDialCode(e.target.value)}
                    aria-label="Country code"
                    className="h-9 cursor-pointer appearance-none rounded-md border border-input bg-transparent pl-3 pr-7 text-base text-foreground outline-none transition-colors focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.dial}>
                        {c.flag} {c.name} ({c.dial})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                </div>
                <Input placeholder="Your business contact number" {...field} />
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Description (optional)</FormLabel>
            <FormControl>
              <Textarea placeholder="Tell customers what makes your place special..." {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <Button type="submit" className="w-full" disabled={saving}>
        {saving ? "Saving..." : "Continue to Dashboard"}
      </Button>
    </form>
  );
}
