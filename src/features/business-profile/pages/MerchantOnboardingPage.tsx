import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "@/shared/lib/auth";


import { toLatLng, type LatLng } from "@/features/store-locator/lib/geo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Form } from "@/shared/components/ui/form";


import { toast } from "sonner";
import { useUpdateBusinessProfile } from "../hooks/useBusinessProfileMutations";

import { COUNTRY_CODES, DEFAULT_DIAL_CODE } from "@/shared/lib/country-codes";
import { getOnboardingDefaults } from "../defaults/onboarding.defaults";
import { onboardingSchema, type OnboardingFormValues } from "../schema/onboarding.schema";
import { MerchantOnboardingFields } from "../components/MerchantOnboardingFields";

function splitPhone(phone?: string | null): { dial: string; local: string } {
  const normalized = (phone ?? "").trim();
  if (!normalized) return { dial: DEFAULT_DIAL_CODE, local: "" };
  const match = COUNTRY_CODES.find((c) => normalized.startsWith(`+${c.dial.replace("+", "")}`));
  if (!match) return { dial: DEFAULT_DIAL_CODE, local: normalized };
  return { dial: match.dial, local: normalized.slice(match.dial.length).replace(/^[\s-]+/, "") };
}

export function MerchantOnboardingPage() {
  const { merchantProfile, refreshMerchantProfile } = useAuth();
  const navigate = useNavigate();
  const initialPhone = splitPhone(merchantProfile?.phone);
  const [dialCode, setDialCode] = useState(initialPhone.dial);

  const form = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: getOnboardingDefaults(merchantProfile, initialPhone.local),
  });

  const [coords, setCoords] = useState<LatLng | null>(() =>
    toLatLng(merchantProfile?.latitude, merchantProfile?.longitude),
  );

  const updateProfileMutation = useUpdateBusinessProfile({
    onSuccess: async () => {
      toast.success("Profile saved! Welcome to your dashboard.");
      await refreshMerchantProfile();
      navigate({ to: "/merchant" as any, replace: true });
    },
    onError: (error: any) => {
      toast.error("Failed to save profile", {
        description: error?.response?.data?.detail ?? error.message,
      });
    },
  });

  const onSubmit = (values: OnboardingFormValues) => {
    updateProfileMutation.mutate({
      ...values,
      phone: `${dialCode}${values.phone}`,
      ...(coords ? { latitude: coords.lat.toFixed(6), longitude: coords.lng.toFixed(6) } : {}),
      onboarding_complete: true,
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle>Welcome to Zentro!</CardTitle>
          <CardDescription>
            Let's set up your business profile. You can change this later.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <MerchantOnboardingFields
              form={form}
              onSubmit={onSubmit}
              coords={coords}
              setCoords={setCoords}
              dialCode={dialCode}
              setDialCode={setDialCode}
              saving={updateProfileMutation.isPending}
            />
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
