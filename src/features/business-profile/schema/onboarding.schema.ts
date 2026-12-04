import { z } from "zod";

export const onboardingSchema = z.object({
  business_name: z.string().min(3, "Name must be at least 3 characters"),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .regex(/^[a-z0-9-]+$/, "Only lowercase letters, numbers, and hyphens")
    .optional()
    .or(z.literal("")),
  address: z.string().min(10, "Please provide a more detailed address"),
  phone: z.string().min(7, "Please provide a valid phone number"),
  description: z.string().optional(),
});

export type OnboardingFormValues = z.infer<typeof onboardingSchema>;
