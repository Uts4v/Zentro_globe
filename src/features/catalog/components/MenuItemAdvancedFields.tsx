import type { PreparationArea } from "@/features/preparation/types/preparation.types";
import { X, Check, ChevronDown, SlidersHorizontal } from "lucide-react";
import { Input } from "@/shared/components/ui/input";
import { type MerchantMenuFormValues } from "../defaults/merchant-menu.defaults";
import type { Dispatch, SetStateAction } from "react";

type MenuItemAdvancedFieldsProps = {
  form: {
    name: string;
    description: string;
    short_description: string;
    price: string;
    discount_type: "none" | "percentage" | "fixed";
    discount_value: string;
    discount_source: "manual" | "special";
    category: string;
    category_ref: string;
    dietary_tags: string;
    allergens: string;
    calories: string;
    tax_class: "standard" | "exempt" | "zero_rated";
    status: string;
    emoji: string;
    points_per_item: number;
    loyalty_reward: boolean;
    is_available: boolean;
    is_featured: boolean;
    image_url: string;
    preparation_area: string;
    requires_preparation: boolean;
  };
  setForm: Dispatch<
    SetStateAction<{
      name: string;
      description: string;
      short_description: string;
      price: string;
      discount_type: "none" | "percentage" | "fixed";
      discount_value: string;
      discount_source: "manual" | "special";
      category: string;
      category_ref: string;
      dietary_tags: string;
      allergens: string;
      calories: string;
      tax_class: "standard" | "exempt" | "zero_rated";
      status: string;
      emoji: string;
      points_per_item: number;
      loyalty_reward: boolean;
      is_available: boolean;
      is_featured: boolean;
      image_url: string;
      preparation_area: string;
      requires_preparation: boolean;
    }>
  >;
  currencySymbol: string;
  showPrepFields: boolean | undefined;
  prepAreas: NoInfer<PreparationArea[]>;
};

export function MenuItemAdvancedFields({
  form,
  setForm,
  currencySymbol,
  showPrepFields,
  prepAreas,
}: MenuItemAdvancedFieldsProps) {
  return (
    <details
      className="group rounded-xl border border-border"
      onInvalidCapture={(event) => {
        event.currentTarget.open = true;
      }}
    >
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 rounded-xl px-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" /> More settings
        <ChevronDown
          className="ml-auto size-4 text-muted-foreground group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="space-y-4 border-t border-border px-3 py-4">
        <p className="text-xs text-muted-foreground">
          Appearance, discounts, dietary information, tax and availability.
        </p>
        <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
          Emoji fallback
          <Input
            value={form.emoji}
            maxLength={2}
            onChange={(e) => setForm((f) => ({ ...f, emoji: e.target.value }))}
            className="w-16 text-center"
          />
        </label>
        {/* Short description (menu cards) */}
        <div>
          <label
            htmlFor="menu-item-short-description"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Menu card blurb (optional)
          </label>
          <textarea
            id="menu-item-short-description"
            value={form.short_description}
            onChange={(e) => setForm((f) => ({ ...f, short_description: e.target.value }))}
            placeholder="One line for the menu grid, e.g. “Double ristretto over silky milk.”"
            rows={1}
            maxLength={200}
            className="w-full resize-none rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
          />
        </div>

        {/* Discount */}
        <div>
          <label
            htmlFor="menu-item-discount-type"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Discount
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              id="menu-item-discount-type"
              value={form.discount_type}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  discount_type: e.target.value as MerchantMenuFormValues["discount_type"],
                  discount_value: e.target.value === "none" ? "" : f.discount_value,
                }))
              }
              className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
            >
              <option value="none">No discount</option>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed amount ({currencySymbol})</option>
            </select>
            <input
              id="menu-item-discount-value"
              type="number"
              min="0"
              step="0.01"
              disabled={form.discount_type === "none"}
              value={form.discount_value}
              onChange={(e) => setForm((f) => ({ ...f, discount_value: e.target.value }))}
              placeholder={form.discount_type === "percentage" ? "10" : "50.00"}
              aria-label="Discount value"
              className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ink/20 disabled:opacity-40"
            />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {form.discount_source === "special"
              ? "Managed by an active Today's Special — editing it will switch to a manual discount."
              : "Applies to the base price; variants keep their own price."}
          </p>
        </div>

        {/* Dietary + allergens */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="menu-item-dietary"
              className="mb-1.5 block text-sm font-medium text-foreground"
            >
              Dietary tags
            </label>
            <input
              id="menu-item-dietary"
              value={form.dietary_tags}
              onChange={(e) => setForm((f) => ({ ...f, dietary_tags: e.target.value }))}
              placeholder="Vegan, Gluten-free…"
              className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
            />
            <p className="mt-1 text-xs text-muted-foreground">Comma separated</p>
          </div>
          <div>
            <label
              htmlFor="menu-item-allergens"
              className="mb-1.5 block text-sm font-medium text-foreground"
            >
              Allergens
            </label>
            <input
              id="menu-item-allergens"
              value={form.allergens}
              onChange={(e) => setForm((f) => ({ ...f, allergens: e.target.value }))}
              placeholder="Milk, Nuts…"
              className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
            />
            <p className="mt-1 text-xs text-muted-foreground">Comma separated</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="w-40">
            <label
              htmlFor="menu-item-calories"
              className="mb-1.5 block text-sm font-medium text-foreground"
            >
              Calories (kCal)
            </label>
            <input
              id="menu-item-calories"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={form.calories}
              onChange={(e) => setForm((f) => ({ ...f, calories: e.target.value }))}
              placeholder="Optional"
              className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
            />
          </div>
          <div className="w-48">
            <label
              htmlFor="menu-item-tax-class"
              className="mb-1.5 block text-sm font-medium text-foreground"
            >
              Tax
            </label>
            <select
              id="menu-item-tax-class"
              value={form.tax_class}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  tax_class: e.target.value as MerchantMenuFormValues["tax_class"],
                }))
              }
              className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
            >
              <option value="standard">Taxed (standard)</option>
              <option value="exempt">Tax exempt</option>
              <option value="zero_rated">Zero-rated</option>
            </select>
          </div>
        </div>

        {/* Points */}
        <div className="flex flex-wrap gap-3">
          <div className="min-w-0 basis-40 flex-1">
            <label
              htmlFor="menu-item-points"
              className="mb-1.5 block text-sm font-medium text-foreground"
            >
              Points per item
            </label>
            <input
              id="menu-item-points"
              type="number"
              min="0"
              value={form.points_per_item}
              onChange={(e) => setForm((f) => ({ ...f, points_per_item: Number(e.target.value) }))}
              className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
            />
          </div>
          <div className="min-w-0 basis-40 flex-1">
            <label
              htmlFor="menu-item-status"
              className="mb-1.5 block text-sm font-medium text-foreground"
            >
              Status
            </label>
            <select
              id="menu-item-status"
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
            >
              <option value="active">Active</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
            <p className="mt-1 text-xs text-muted-foreground">
              Draft hides from customers; archived hides everywhere.
            </p>
          </div>
        </div>

        {/* Preparation Area (only shown when routing is enabled) */}
        {showPrepFields && (
          <div className="space-y-2">
            <label
              htmlFor="menu-item-prep-area"
              className="mb-1.5 block text-sm font-medium text-foreground"
            >
              Preparation Area
            </label>
            <select
              id="menu-item-prep-area"
              value={form.preparation_area}
              onChange={(e) => setForm((f) => ({ ...f, preparation_area: e.target.value }))}
              className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
            >
              <option value="">No specific area</option>
              {prepAreas
                .filter((a) => a.is_active)
                .map((area) => (
                  <option key={area.id} value={String(area.id)}>
                    {area.name}
                  </option>
                ))}
            </select>
            <button
              type="button"
              role="switch"
              aria-checked={form.requires_preparation}
              onClick={() =>
                setForm((f) => ({
                  ...f,
                  requires_preparation: !f.requires_preparation,
                }))
              }
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                form.requires_preparation
                  ? "border-ink bg-ink-contrast text-primary-foreground"
                  : "border-border bg-muted text-muted-foreground"
              }`}
            >
              {form.requires_preparation ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <X className="h-3.5 w-3.5" />
              )}
              Requires preparation
            </button>
          </div>
        )}

        {/* Toggles */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(
            [
              ["loyalty_reward", "Earns points"],
              ["is_available", "Available"],
              ["is_featured", "Featured"],
            ] as [
              keyof MerchantMenuFormValues & ("loyalty_reward" | "is_available" | "is_featured"),
              string,
            ][]
          ).map(([key, label]) => {
            const on = Boolean(form[key]);
            return (
              <button
                key={key}
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={label}
                onClick={() => setForm((f) => ({ ...f, [key]: !f[key] }))}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-medium transition-colors ${
                  on
                    ? "border-ink bg-ink-contrast text-primary-foreground"
                    : "border-border bg-muted text-muted-foreground"
                }`}
              >
                {on ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </details>
  );
}
