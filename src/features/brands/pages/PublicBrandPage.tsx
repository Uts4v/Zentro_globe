import { getRouteApi, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Store,
} from "lucide-react";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";
import { brandApi } from "@/features/brands/api/brands";
import type { BrandBranch } from "@/shared/types/api.types";
import { BrandImageWithFallback } from "@/features/brands/components/BrandImage";

const routeApi = getRouteApi("/b/$brandSlug");

function branchCategory(branch: BrandBranch): string {
  return (
    branch.primary_category_detail?.name || branch.business_type?.replace(/_/g, " ") || "Storefront"
  );
}

function hoursLabel(branch: BrandBranch): string | null {
  const today = branch.today_hours;
  if (!today) return null;
  return today.closed ? "Closed today" : `${today.open} – ${today.close}`;
}

function BranchCard({ branch, accent }: { branch: BrandBranch; accent: string }) {
  const isOpen = branch.is_open_now ?? branch.is_open;
  const cover = branch.cover_url || branch.banner_url || branch.logo_url || "";
  const hours = hoursLabel(branch);
  const location = branch.address?.trim() || [branch.area, branch.city].filter(Boolean).join(", ");

  return (
    <Link
      to="/m/$slug"
      params={{ slug: branch.slug }}
      className="group flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft transition-all hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-lg motion-safe:active:scale-[0.99]"
    >
      <div className="relative h-44 overflow-hidden bg-mist">
        <BrandImageWithFallback
          src={cover}
          alt=""
          className="h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.03]"
          fallback={
            <div
              className="grid h-full w-full place-items-center"
              style={{
                background: `linear-gradient(135deg, ${accent} 0%, #1c1917 100%)`,
              }}
            >
              <Store className="h-9 w-9 text-white/70" aria-hidden="true" />
            </div>
          }
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
        <span
          className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm backdrop-blur ${
            isOpen ? "bg-emerald-50/95 text-emerald-700" : "bg-white/90 text-muted-foreground"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${isOpen ? "bg-emerald-500" : "bg-muted-foreground"}`}
          />
          {isOpen ? "Open now" : "Closed now"}
        </span>
        <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 p-4">
          <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/60 bg-white/15 text-base font-bold text-white backdrop-blur-sm">
            <BrandImageWithFallback
              src={branch.logo_url}
              alt=""
              className="h-full w-full object-cover"
              fallback={branch.business_name.charAt(0)}
            />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">
              {branchCategory(branch)}
            </p>
            <h3 className="truncate font-display text-2xl leading-tight text-white">
              {branch.business_name}
            </h3>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="space-y-1.5 text-sm text-muted-foreground">
          {location && (
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{location}</span>
            </p>
          )}
          {hours && (
            <p className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{hours}</span>
            </p>
          )}
          {branch.phone && (
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{branch.phone}</span>
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-sm font-semibold">
          <span style={{ color: accent }}>Visit storefront</span>
          <span className="grid h-8 w-8 place-items-center rounded-full bg-mist text-foreground transition-transform motion-safe:group-hover:translate-x-0.5">
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function PublicBrandPage() {
  const { brandSlug } = routeApi.useParams();
  const brandQuery = useQuery({
    queryKey: ["brand", "public", brandSlug],
    queryFn: () => brandApi.publicBySlug(brandSlug),
    retry: false,
  });

  const accent = brandQuery.data?.theme_color || "var(--ink)";
  const brand = brandQuery.data;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border/70 bg-background/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3.5">
          <Link to="/" className="inline-flex items-center" aria-label="Zentro home">
            <ZentroLogo className="h-6 w-auto" title="" />
          </Link>
          <Link
            to="/stores"
            search={{ view: "list" }}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-ink/30 hover:text-foreground"
          >
            Discover stores <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {brandQuery.isLoading ? (
        <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading brand…</p>
        </div>
      ) : !brand ? (
        <div className="mx-auto flex min-h-[60dvh] max-w-lg flex-col items-center justify-center gap-4 px-5 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-3xl bg-mist text-muted-foreground">
            <Building2 className="h-7 w-7" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display text-3xl text-foreground">Brand not found</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              We couldn't find that brand. Check the link and try again.
            </p>
          </div>
          <Link
            to="/"
            className="inline-flex h-11 items-center justify-center rounded-full bg-ink-contrast px-5 text-sm font-semibold text-primary-foreground"
          >
            Back to home
          </Link>
        </div>
      ) : (
        <main className="mx-auto max-w-5xl px-5 pb-16 pt-5 sm:pt-8">
          <section className="overflow-hidden rounded-[2rem] border border-border bg-card shadow-soft">
            <div className="relative h-48 sm:h-72">
              <BrandImageWithFallback
                src={brand.banner_url}
                alt=""
                className="h-full w-full object-cover"
                fallback={
                  <div
                    className="relative h-full w-full overflow-hidden"
                    style={{
                      background: `linear-gradient(120deg, ${brand.theme_color || "#1e293b"} 0%, #14110f 100%)`,
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute -bottom-24 left-1/4 h-60 w-60 rounded-full bg-white/10 blur-3xl"
                    />
                    <div className="absolute inset-0 grid place-items-center">
                      <Building2 className="h-16 w-16 text-white/20" aria-hidden="true" />
                    </div>
                  </div>
                }
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />
            </div>

            <div className="relative px-5 pb-6 sm:px-8 sm:pb-8">
              <div className="flex items-start gap-4">
                <div
                  className="-mt-10 grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-3xl border-4 border-card text-2xl font-bold text-white shadow-soft sm:-mt-12 sm:h-24 sm:w-24 sm:text-3xl"
                  style={{ backgroundColor: brand.theme_color || "var(--ink)" }}
                >
                  <BrandImageWithFallback
                    src={brand.logo_url}
                    alt={`${brand.name} logo`}
                    className="h-full w-full object-cover"
                    fallback={brand.name.charAt(0)}
                  />
                </div>
                <div className="min-w-0 flex-1 pt-1 sm:pt-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em]"
                    style={{
                      backgroundColor: `${brand.theme_color || "#1e293b"}14`,
                      color: brand.theme_color || "var(--ink)",
                    }}
                  >
                    <Building2 className="h-3 w-3" aria-hidden="true" />
                    Brand
                  </span>
                  <h1 className="mt-2 break-words font-display text-4xl leading-[1.05] text-foreground sm:text-5xl">
                    {brand.name}
                  </h1>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {brand.branches.length} {brand.branches.length === 1 ? "location" : "locations"}
                    {brand.branches.length > 0
                      ? ` · ${brand.branches.filter((branch) => branch.is_open_now ?? branch.is_open).length} open now`
                      : ""}
                  </p>
                </div>
              </div>

              {brand.description && (
                <p className="mt-5 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                  {brand.description}
                </p>
              )}
            </div>
          </section>

          <section className="mt-9" aria-labelledby="brand-locations-heading">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                  Locations
                </p>
                <h2
                  id="brand-locations-heading"
                  className="mt-1 font-display text-3xl text-foreground"
                >
                  Visit a branch
                </h2>
              </div>
              <span className="hidden rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground sm:inline-flex">
                {brand.branches.length} approved {brand.branches.length === 1 ? "store" : "stores"}
              </span>
            </div>

            {brand.branches.length === 0 ? (
              <div className="mt-4 rounded-3xl border border-dashed border-border bg-card p-10 text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-mist text-muted-foreground">
                  <Store className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-2xl text-foreground">
                  Locations coming soon
                </h3>
                <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
                  This brand doesn't have any approved branches listed right now. Check back soon.
                </p>
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {brand.branches.map((branch) => (
                  <BranchCard key={branch.id} branch={branch} accent={accent} />
                ))}
              </div>
            )}
          </section>

          <footer className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground sm:flex-row">
            <p>Browse menus, loyalty and orders at each branch.</p>
            <Link
              to="/stores"
              search={{ view: "list" }}
              className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
            >
              Discover more stores <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </footer>
        </main>
      )}
    </div>
  );
}
