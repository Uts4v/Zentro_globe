export interface BrandFormValues {
  name: string;
  slug: string;
  description: string;
  logo_url: string;
  banner_url: string;
  theme_color: string;
}

export function emptyBrandForm(): BrandFormValues {
  return {
    name: "",
    slug: "",
    description: "",
    logo_url: "",
    banner_url: "",
    theme_color: "",
  };
}

export function brandFormFromOwned(brand: {
  name: string;
  slug: string;
  description: string;
  logo_url: string;
  banner_url: string;
  theme_color: string;
}): BrandFormValues {
  return {
    name: brand.name || "",
    slug: brand.slug || "",
    description: brand.description || "",
    logo_url: brand.logo_url || "",
    banner_url: brand.banner_url || "",
    theme_color: brand.theme_color || "",
  };
}
