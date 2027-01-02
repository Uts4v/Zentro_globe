import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, ChevronRight, Clock, Eye, Store } from "lucide-react";
import { toast } from "sonner";
import { toLatLng, type LatLng } from "@/features/store-locator/lib/geo";
import { useAuth } from "@/shared/lib/auth";
import { COUNTRY_CODES, DEFAULT_DIAL_CODE } from "@/shared/lib/country-codes";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Form } from "@/shared/components/ui/form";
import { Sheet, SheetContent, SheetTitle } from "@/shared/components/ui/sheet";
import { useUpdateBusinessProfile } from "../hooks/useBusinessProfileMutations";
import { getOnboardingDefaults } from "../defaults/onboarding.defaults";
import { onboardingSchema, type OnboardingFormValues } from "../schema/onboarding.schema";
import { MerchantOnboardingFields } from "../components/MerchantOnboardingFields";
import { MerchantOnboardingPreview } from "../components/MerchantOnboardingPreview";

function splitPhone(phone?: string | null): { dial: string; local: string } {
  const normalized = (phone ?? "").trim();
  if (!normalized) return { dial: DEFAULT_DIAL_CODE, local: "" };
  const match = COUNTRY_CODES.find((c) => normalized.startsWith(`+${c.dial.replace("+", "")}`));
  if (!match) return { dial: DEFAULT_DIAL_CODE, local: normalized };
  return { dial: match.dial, local: normalized.slice(match.dial.length).replace(/^[\s-]+/, "") };
}

function LiveBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[10px] font-semibold text-secondary-foreground">
      <span className="relative flex size-1.5" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full rounded-full bg-primary opacity-60 motion-safe:animate-ping" />
        <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
      </span>
      Live
    </span>
  );
}

export function MerchantOnboardingPage() {
  const { merchantProfile, refreshMerchantProfile } = useAuth();
  const navigate = useNavigate();
  const initialPhone = splitPhone(merchantProfile?.phone);
  const [dialCode, setDialCode] = useState(initialPhone.dial);
  const [previewOpen, setPreviewOpen] = useState(false);

  const form = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: getOnboardingDefaults(merchantProfile, initialPhone.local),
  });

  const [coords, setCoords] = useState<LatLng | null>(() =>
    toLatLng(merchantProfile?.latitude, merchantProfile?.longitude),
  );

  const hydratedProfileIdRef = useRef<number | null>(null);
  useEffect(() => {
    if (!merchantProfile || hydratedProfileIdRef.current === merchantProfile.id) return;
    hydratedProfileIdRef.current = merchantProfile.id;
    const phone = splitPhone(merchantProfile.phone);
    setDialCode(phone.dial);
    form.reset(getOnboardingDefaults(merchantProfile, phone.local));
    setCoords(toLatLng(merchantProfile.latitude, merchantProfile.longitude));
  }, [merchantProfile, form]);

  const updateProfileMutation = useUpdateBusinessProfile({
    onSuccess: async () => {
      toast.success("Profile saved! Welcome to your dashboard.");
      await refreshMerchantProfile();
      navigate({ to: "/merchant", replace: true });
    },
    onError: (error) => {
      const detail = (error as Error & { response?: { data?: { detail?: string } } }).response?.data
        ?.detail;
      toast.error("Failed to save profile", {
        description: detail ?? error.message,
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

  const rawCategory = merchantProfile?.business_type ?? "";
  const previewCategory = rawCategory
    ? rawCategory.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase())
    : null;

  const previewProps = {
    businessName: form.watch("business_name") ?? "",
    slug: form.watch("slug") ?? "",
    description: form.watch("description") ?? "",
    address: form.watch("address") ?? "",
    phone: form.watch("phone") ?? "",
    dialCode,
    hasPin: coords !== null,
    isOpen: merchantProfile?.is_open ?? true,
    logoUrl: merchantProfile?.logo_url,
    category: previewCategory,
  };

  return (
    <div className="mx-auto w-full max-w-6xl pb-8 sm:pb-10">
      <header className="relative isolate overflow-hidden rounded-3xl border border-border bg-linear-to-br from-secondary via-card to-card shadow-soft">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-primary/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-1/4 size-56 rounded-full bg-emerald-300/10 blur-3xl"
        />

        <div className="relative p-5 sm:p-7 lg:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ol
              aria-label="Setup progress"
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-bold tracking-[0.13em] uppercase sm:text-[11px]"
            >
              <li className="inline-flex items-center gap-1.5 text-primary">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                Account created
              </li>
              <li aria-hidden="true">
                <ChevronRight className="size-3 text-muted-foreground/60" />
              </li>
              <li className="inline-flex items-center gap-1.5 text-foreground">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-primary ring-4 ring-primary/15"
                />
                Storefront setup
              </li>
            </ol>
          </div>

          <div className="mt-6 flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-soft sm:size-14">
              <Store className="size-5 sm:size-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-[1.75rem] leading-[1.08] text-foreground sm:text-4xl">
                Set up your storefront
              </h1>
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                Add your store link, address, map pin, and phone number so customers can find and
                contact you. You can change everything later.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5 text-primary" aria-hidden="true" />
                About 2 minutes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-primary" aria-hidden="true" />
                Editable anytime
              </span>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPreviewOpen(true)}
              className="h-10 w-full rounded-full bg-card px-4 text-xs shadow-none sm:w-auto lg:hidden"
            >
              <Eye aria-hidden="true" />
              Preview storefront
            </Button>
          </div>
        </div>
      </header>

      <div className="mt-4 grid items-start gap-4 sm:mt-5 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="min-w-0 overflow-hidden rounded-3xl border-border bg-card shadow-soft">
          <CardContent className="p-4 sm:p-6">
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

        <aside
          aria-label="Storefront preview"
          className="hidden min-w-0 lg:sticky lg:top-24 lg:block"
        >
          <div className="mb-3 flex items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                <Eye className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-foreground">Storefront preview</h2>
                <p className="text-[11px] text-muted-foreground">Updates as you type</p>
              </div>
            </div>
            <LiveBadge />
          </div>

          <MerchantOnboardingPreview {...previewProps} />
        </aside>
      </div>

      <Sheet open={previewOpen} onOpenChange={setPreviewOpen}>
        <SheetContent
          side="bottom"
          aria-describedby={undefined}
          className="max-h-[90dvh] gap-0 overflow-y-auto rounded-t-3xl border-border bg-background p-0 [&>button]:z-20"
        >
          <div className="sticky top-0 z-10 border-b border-border bg-background px-5 py-4 pr-12">
            <div className="flex items-center gap-2">
              <SheetTitle className="text-base">Storefront preview</SheetTitle>
              <LiveBadge />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Updates as you type</p>
          </div>

          <div className="px-4 pt-4 pb-8 sm:px-5">
            <div className="mx-auto max-w-sm">
              <MerchantOnboardingPreview {...previewProps} />
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
