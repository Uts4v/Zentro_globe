import { useEffect, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import {
  ArrowUpDown,
  Building2,
  Check,
  ChevronDown,
  Clock,
  List,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Search,
  SlidersHorizontal,
  Tag,
  X,
} from "lucide-react";
import type { StoresSearch } from "@/router/routes/stores";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/shared/components/ui/dialog";
import { cn } from "@/shared/lib/utils";
import { useOfferCategories } from "@/features/offers/hooks/useOffers";
import { categoryIcon } from "@/features/offers/lib/categories";
import type { OfferCategory } from "@/features/offers/api/offers";
import type { useUserLocation } from "../hooks/useUserLocation";
import { DISCOVERY_RADIUS_KM, DISCOVERY_WIDE_RADIUS_KM, formatAccuracy } from "../lib/geo";

type Update = (patch: Partial<StoresSearch>, replace?: boolean) => void;
type ControlsProps = {
  search: StoresSearch;
  update: Update;
  located: boolean;
};

const STORE_SORTS = [
  ["distance", "Nearest"],
  ["recommended", "Recommended"],
  ["featured", "Featured"],
  ["offers", "Most offers"],
  ["name", "A–Z"],
] as const;
const FILTERS = [
  { key: "open", label: "Open now", icon: Clock },
  { key: "offers", label: "Has offers", icon: Tag },
  { key: "branches", label: "Brand branches", icon: Building2 },
] as const;
const RADII = [5, 10, DISCOVERY_RADIUS_KM, 50, DISCOVERY_WIDE_RADIUS_KM];
const choiceClass =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-border bg-card px-3.5 text-[13px] font-semibold text-foreground transition-colors hover:border-primary/60 aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground";
const fieldClass =
  "min-h-11 w-full rounded-[12px] border border-border bg-card px-3 text-[15px] font-medium text-foreground";

function SearchField({ query, update }: { query: string; update: Update }) {
  const [value, setValue] = useState(query);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => setValue(query), [query]);

  useEffect(() => {
    const q = value.trim();
    if (q === query) return;
    const timer = window.setTimeout(() => update({ q: q || undefined }, true), 280);
    return () => window.clearTimeout(timer);
  }, [value, query, update]);

  return (
    <form
      role="search"
      className="flex min-w-0 flex-1 items-center gap-2.5 pl-3.5 text-muted-foreground"
      onSubmit={(event) => {
        event.preventDefault();
        const q = value.trim();
        if (q !== query) update({ q: q || undefined }, true);
        input.current?.blur();
      }}
    >
      <Search className="size-5 shrink-0" aria-hidden="true" />
      <input
        ref={input}
        type="text"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search stores or offers"
        title="Search by store, brand, area or offer"
        aria-label="Search Discover"
        maxLength={80}
        enterKeyHint="search"
        className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-none placeholder:text-[14px] placeholder:text-muted-foreground focus-visible:outline-none"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-mist hover:text-foreground"
          onClick={() => {
            setValue("");
            if (query) update({ q: undefined }, true);
            input.current?.focus();
          }}
        >
          <X className="size-4" />
        </button>
      )}
    </form>
  );
}

type LocationProps = {
  position: ReturnType<typeof useUserLocation>;
  onRefresh: () => void;
  onMap: () => void;
  radius: number;
};

function LocationMenu({ position, onRefresh, onMap, radius }: LocationProps) {
  const { status, location, coarse, manual, refreshing } = position;
  const busy = refreshing || status === "locating";
  const label = manual ? "Pinned" : coarse ? "Approx." : "Near you";
  const description = busy ? "Locating…" : location ? `${label} · ${radius} km` : "Set location";
  const unavailable = status === "insecure" || status === "unsupported";
  return (
    <Popover.Root>
      <Popover.Trigger
        className="group -ml-1.5 flex min-h-10 max-w-full items-center gap-1.5 rounded-xl px-1.5 text-[13px] font-bold text-[#155538] hover:bg-white/40 dark:text-[#bdedd2] dark:hover:bg-black/20"
        aria-label={`Location options, ${description}`}
      >
        {busy ? (
          <Loader2 className="size-4 motion-safe:animate-spin" />
        ) : (
          <MapPin className="size-4" />
        )}
        <span className="truncate">{description}</span>
        <ChevronDown className="size-3.5 shrink-0 motion-safe:transition-transform group-data-[state=open]:rotate-180" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={5}
          collisionPadding={12}
          aria-label="Location options"
          className="z-50 w-[min(19rem,calc(100vw-24px))] rounded-[18px] border border-border bg-popover p-4 text-popover-foreground shadow-elevated motion-safe:animate-in motion-safe:fade-in"
        >
          <p className="font-bold">Your location</p>
          <p className="my-2 text-sm text-muted-foreground">
            {location
              ? manual
                ? "Using your saved map pin on this device."
                : `Using your device location (accuracy ${formatAccuracy(location.accuracy)}).`
              : status === "denied"
                ? "Allow location in your browser settings or pin a spot on the map."
                : unavailable
                  ? "Live location isn’t available here. You can pin a spot on the map."
                  : "Use your location to find stores by distance, or choose a spot on the map."}
          </p>
          {!unavailable && (
            <Popover.Close
              onClick={onRefresh}
              disabled={busy}
              className="flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-sm font-semibold hover:bg-mist disabled:opacity-60"
            >
              <LocateFixed className="size-4 text-primary" />{" "}
              {manual || !location ? "Use my location" : "Refresh location"}
            </Popover.Close>
          )}
          <Popover.Close
            onClick={onMap}
            className="flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-sm font-semibold hover:bg-mist"
          >
            <MapIcon className="size-4 text-primary" />{" "}
            {manual ? "Move pin on map" : "Choose on map"}
          </Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function SortSelect({
  search,
  update,
  located,
  compact = false,
}: ControlsProps & { compact?: boolean }) {
  const fallback = located ? "distance" : "featured";
  const current = !located && search.sort === "distance" ? fallback : (search.sort ?? fallback);
  return (
    <label
      className={
        compact
          ? "inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 hover:border-primary/60 focus-within:ring-2 focus-within:ring-ring"
          : "block space-y-2 text-sm font-bold"
      }
    >
      {compact ? (
        <ArrowUpDown className="size-4 text-muted-foreground" />
      ) : (
        <span>Sort stores</span>
      )}
      <select
        aria-label="Sort stores"
        value={current}
        onChange={(event) =>
          update({
            sort:
              event.target.value === fallback
                ? undefined
                : (event.target.value as StoresSearch["sort"]),
          })
        }
        className={
          compact
            ? "cursor-pointer bg-card text-[13px] font-semibold text-foreground outline-none"
            : fieldClass
        }
      >
        {STORE_SORTS.map(([value, label]) =>
          value === "distance" && !located ? null : (
            <option key={value} value={value}>
              {label}
            </option>
          ),
        )}
      </select>
    </label>
  );
}

function FiltersDialog({
  search,
  update,
  located,
  categories,
}: ControlsProps & { categories: OfferCategory[] }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(search);
  const radius = Math.min(draft.radius ?? DISCOVERY_RADIUS_KM, DISCOVERY_WIDE_RADIUS_KM);
  const count = [
    search.sort,
    located && search.radius && search.radius !== DISCOVERY_RADIUS_KM,
    search.category,
    ...FILTERS.map(({ key }) => search[key]),
  ].filter(Boolean).length;
  function change(patch: Partial<StoresSearch>) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(search);
        setOpen(next);
      }}
    >
      <DialogTrigger
        aria-label={count ? `Filters, ${count} active` : "Filters"}
        className="relative inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-[13px] bg-[#165c39] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#0e462b] md:px-4 dark:bg-[#b3edc7] dark:text-[#103421]"
      >
        <SlidersHorizontal className="size-[18px]" />
        <span className="hidden md:inline">Filters</span>
        {count > 0 && (
          <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-[#fbd58f] text-[11px] font-bold text-[#3f321c] md:static">
            {count}
          </span>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] gap-5 overflow-y-auto rounded-[22px] p-5 sm:rounded-[22px] sm:p-6 motion-reduce:animate-none [&>button]:top-2 [&>button]:right-2 [&>button]:p-3">
        <div>
          <DialogTitle className="text-2xl font-bold tracking-tight">Filters</DialogTitle>
          <DialogDescription>Choose how to browse stores.</DialogDescription>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SortSelect search={draft} update={change} located={located} />
          {categories.length > 0 && (
            <label className="block min-w-0 space-y-2 text-sm font-bold">
              <span>Category</span>
              <select
                className={fieldClass}
                value={draft.category ?? ""}
                onChange={(event) => change({ category: event.target.value || undefined })}
              >
                <option value="">All categories</option>
                {categories.map((category) => (
                  <optgroup key={category.slug} label={category.name}>
                    <option value={category.slug}>{category.name}</option>
                    {category.children?.map((child) => (
                      <option key={child.slug} value={child.slug}>
                        {child.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          )}
        </div>
        {located && (
          <fieldset>
            <legend className="mb-2 text-sm font-bold">Search radius</legend>
            <div className="flex flex-wrap gap-1 rounded-[16px] bg-mist p-1">
              {(RADII.includes(radius) ? RADII : [...RADII, radius].sort((a, b) => a - b)).map(
                (km) => (
                  <button
                    key={km}
                    type="button"
                    className="h-11 flex-1 whitespace-nowrap rounded-[13px] px-1 text-xs font-bold text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-[#165c39] aria-pressed:text-white sm:text-sm"
                    aria-pressed={km === radius}
                    onClick={() => change({ radius: km === DISCOVERY_RADIUS_KM ? undefined : km })}
                  >
                    {km} km
                  </button>
                ),
              )}
            </div>
          </fieldset>
        )}
        <div className="divide-y divide-border">
          {FILTERS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              className="flex min-h-13 w-full items-center gap-3 text-sm font-semibold"
              aria-pressed={!!draft[key]}
              onClick={() => change({ [key]: draft[key] ? undefined : true })}
            >
              <Icon className="size-4 text-muted-foreground" /> {label}
              <span
                className={cn(
                  "ml-auto grid size-5 place-items-center rounded-[6px] border border-input",
                  draft[key] && "border-primary bg-primary text-primary-foreground",
                )}
              >
                {draft[key] && <Check className="size-3.5" strokeWidth={3} />}
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setDraft({ view: search.view })}
            className="min-h-12 px-2 text-sm font-bold underline underline-offset-4"
          >
            Reset
          </button>
          <button
            type="button"
            className="min-h-12 rounded-full bg-[#165c39] px-6 text-sm font-bold text-white hover:bg-[#0e462b]"
            onClick={() => {
              const { sort, category, radius, open, offers, branches } = draft;
              update({ sort, category, radius, open, offers, branches });
              setOpen(false);
            }}
          >
            Apply filters
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DiscoverHeader({
  position,
  search,
  update,
  located,
  onRefresh,
  onMap,
  radius,
}: ControlsProps & LocationProps) {
  const categories = useOfferCategories();
  const options = categories.data ?? [];
  const activeCategory = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const chip = activeCategory.current;
    const row = chip?.parentElement;
    if (!chip || !row || row.scrollWidth <= row.clientWidth) return;
    const offset = chip.getBoundingClientRect().left - row.getBoundingClientRect().left;
    if (offset < 0 || offset + chip.offsetWidth > row.clientWidth) {
      row.scrollBy({
        left: offset - (row.clientWidth - chip.offsetWidth) / 2,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
    }
  }, [search.category, categories.data]);
  const subcategory =
    search.category && !options.some((item) => item.slug === search.category)
      ? options.flatMap((item) => item.children ?? []).find((item) => item.slug === search.category)
      : null;
  const items = [{ slug: "", name: "All" }, ...options];
  if (subcategory) items.splice(1, 0, subcategory);

  return (
    <>
      <header className="relative isolate overflow-hidden rounded-[24px] bg-linear-to-r from-[#e4f4e9] to-[#ceeadf] p-4 md:p-7 xl:px-9 dark:from-[#193e32] dark:to-[#285b4d]">
        <img
          alt=""
          src="/discover-neighborhood.svg"
          className="pointer-events-none absolute -right-[11%] bottom-[60px] -z-10 w-[84%] max-w-[332px] select-none [mask-image:linear-gradient(to_right,transparent_20%,black_40%)] md:right-0 md:bottom-0 md:w-[58%] md:max-w-none md:[mask-image:none] dark:brightness-[.8]"
        />
        <div className="w-[64%] md:w-auto">
          <h1 className="text-[clamp(30px,9.3vw,38px)] leading-[1.08] font-bold tracking-[-0.045em] text-[#103e2b] md:text-[48px] xl:text-[54px] dark:text-[#effff3]">
            Discover
          </h1>
          <LocationMenu position={position} onMap={onMap} onRefresh={onRefresh} radius={radius} />
        </div>
        <div className="mt-2 flex h-[54px] w-full gap-1 rounded-[18px] bg-card p-[5px] shadow-[0_4px_16px_rgba(22,76,51,0.09)] ring-1 ring-black/5 transition-shadow focus-within:ring-2 focus-within:ring-primary md:mt-3 md:w-[57%] md:max-w-[550px]">
          <SearchField query={search.q ?? ""} update={update} />
          <FiltersDialog search={search} update={update} located={located} categories={options} />
        </div>
      </header>
      {categories.isPending ? (
        <div className="mt-4 flex gap-2 overflow-hidden" aria-hidden="true">
          {[76, 150, 174, 102, 155, 98].map((width) => (
            <span
              className="h-11 shrink-0 rounded-full bg-mist motion-safe:animate-pulse"
              key={width}
              style={{ width }}
            />
          ))}
        </div>
      ) : (
        options.length > 0 && (
          <div
            role="group"
            aria-label="Categories"
            className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:px-0"
          >
            {items.map(({ slug, name }) => {
              const Icon = categoryIcon(slug || "all");
              return (
                <button
                  key={slug}
                  ref={(search.category ?? "") === slug ? activeCategory : null}
                  type="button"
                  aria-pressed={(search.category ?? "") === slug}
                  onClick={() => update({ category: slug || undefined })}
                  className={cn(
                    choiceClass,
                    "h-11 px-4 md:max-xl:px-2.5 md:max-xl:gap-1.5 aria-pressed:border-[#165c39] aria-pressed:bg-[#165c39] aria-pressed:text-white dark:aria-pressed:border-primary dark:aria-pressed:bg-accent dark:aria-pressed:text-accent-foreground",
                  )}
                >
                  <Icon className="size-[17px]" /> {name}
                </button>
              );
            })}
          </div>
        )
      )}
    </>
  );
}

export function ResultsToolbar({
  search,
  update,
  located,
  count,
  busy,
  heading,
}: ControlsProps & { count?: number; busy: boolean; heading: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2" role="status">
        <h2 className="text-xl leading-tight font-bold tracking-tight max-[360px]:text-[16px] md:text-2xl">
          {heading}
        </h2>
        {busy ? (
          <Loader2
            className="size-4 shrink-0 text-muted-foreground motion-safe:animate-spin"
            aria-label="Updating stores"
          />
        ) : (
          count != null && (
            <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground tabular-nums">
              {count}
            </span>
          )
        )}
      </div>
      <div className="hidden items-center gap-2 md:ml-auto md:flex">
        {FILTERS.slice(0, 2).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={!!search[key]}
            onClick={() => update({ [key]: search[key] ? undefined : true })}
            className={cn(choiceClass, "hidden h-10", count != null && "xl:inline-flex")}
          >
            <Icon className="size-4" /> {label}
          </button>
        ))}
        <SortSelect compact search={search} update={update} located={located} />
      </div>
      <div
        role="group"
        aria-label="Store view"
        className="relative isolate grid shrink-0 grid-cols-2 rounded-full border border-border bg-card p-1"
      >
        <div
          aria-hidden="true"
          className={cn(
            "absolute inset-y-1 left-1 -z-10 w-[calc(50%-0.25rem)] rounded-full bg-[#165c39] motion-safe:transition-transform motion-safe:duration-200",
            search.view === "map" && "translate-x-full",
          )}
        />
        {(["list", "map"] as const).map((view) => {
          const Icon = view === "list" ? List : MapIcon;
          return (
            <button
              key={view}
              type="button"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-2.5 text-[13px] font-bold text-muted-foreground transition-colors hover:text-foreground aria-pressed:text-white max-[360px]:px-1.5 md:px-4"
              aria-pressed={search.view === view}
              onClick={() => update({ view })}
            >
              <Icon className="size-4" /> {view === "list" ? "List" : "Map"}
            </button>
          );
        })}
      </div>
    </div>
  );
}
