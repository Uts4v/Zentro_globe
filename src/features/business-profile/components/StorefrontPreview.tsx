type StorefrontPreviewProps = {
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
};

export function StorefrontPreview({ form }: StorefrontPreviewProps) {
  return (
    <section className="glass-strong overflow-hidden rounded-3xl">
      <p className="px-5 pt-4 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
        Preview
      </p>
      <div
        className="relative h-28 bg-linear-to-br from-ember/40 via-ember-soft to-mist"
        style={
          form.banner_url
            ? {
                backgroundImage: `url(${form.banner_url})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }
            : undefined
        }
      />
      <div className="relative px-5 pb-5">
        <div className="-mt-8 flex items-end gap-3">
          <div
            className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-3xl text-primary-foreground shadow-soft"
            style={{
              backgroundColor: form.store_theme_color || undefined,
              backgroundImage: !form.store_theme_color && form.logo_url ? undefined : undefined,
              ...(form.logo_url
                ? {
                    backgroundImage: `url(${form.logo_url})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }
                : {}),
              ...(form.store_theme_color && !form.logo_url
                ? { backgroundColor: form.store_theme_color }
                : {}),
            }}
          >
            {!form.logo_url && "☕"}
          </div>
          <div className="pb-1">
            <p className="font-display text-lg text-ink">
              {form.business_name || "Your store name"}
            </p>
            <p className="text-xs text-muted-foreground">{form.business_type || "Café"}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
