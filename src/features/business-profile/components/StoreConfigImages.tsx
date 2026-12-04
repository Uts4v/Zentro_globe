import { InlineImageUploader } from "./StoreConfigImageUploader";

type StoreConfigImagesProps = {
  merchantId: string;
  form: {
    business_name: string;
    description: string;
    business_type: string;
    address: string;
    phone: string;
    logo_url: string;
    banner_url: string;
    is_open: boolean;
    latitude: string;
    longitude: string;
    store_theme_color: string;
  };
  updateField: (field: string, value: string | boolean) => void;
};

export function StoreConfigImages({ merchantId, form, updateField }: StoreConfigImagesProps) {
  return (
    <section className="glass-strong rounded-3xl p-6 space-y-6">
      <h2 className="font-display text-2xl text-ink">Images</h2>
      {merchantId && (
        <InlineImageUploader
          label="Store banner"
          hint="Recommended 1200 × 500 px"
          currentUrl={form.banner_url}
          onUpload={(url) => updateField("banner_url", url)}
          onClear={() => updateField("banner_url", "")}
          aspectClass="aspect-[12/5]"
          shape="square"
          merchantId={merchantId}
          bucket="banner-images"
          storagePath={`${merchantId}/banner.webp`}
          preset="banner"
        />
      )}
      {merchantId && (
        <div className="flex items-start gap-5">
          <div className="w-28 shrink-0">
            <InlineImageUploader
              label="Store logo"
              hint="Square"
              currentUrl={form.logo_url}
              onUpload={(url) => updateField("logo_url", url)}
              onClear={() => updateField("logo_url", "")}
              aspectClass="aspect-square"
              shape="circle"
              merchantId={merchantId}
              bucket="merchant-images"
              storagePath={`${merchantId}/logo.webp`}
              preset="logo"
            />
          </div>
          <p className="pt-8 text-xs leading-relaxed text-muted-foreground">
            Shown on the store listing card and in the customer app.
            <br />
            Min 200 × 200 px recommended.
          </p>
        </div>
      )}
    </section>
  );
}
