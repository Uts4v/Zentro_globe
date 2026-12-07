import { type MenuCategory } from "@/shared/types/api.types";
import { Input } from "@/shared/components/ui/input";
import type { Dispatch, SetStateAction } from "react";

type MenuItemCoreFieldsProps = {
  currencySymbol: string;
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
  customSection: boolean;
  categories: MenuCategory[];
  setCustomSection: Dispatch<SetStateAction<boolean>>;
  sortedCats: MenuCategory[];
};

export function MenuItemCoreFields({
  currencySymbol,
  form,
  setForm,
  customSection,
  categories,
  setCustomSection,
  sortedCats,
}: MenuItemCoreFieldsProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-3">
      <label className="min-w-0 space-y-1.5 text-sm font-semibold">
        <span>Base price ({currencySymbol})</span>
        <Input
          required
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={form.price}
          onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
          placeholder="0.00"
        />
      </label>
      <div className="min-w-0 space-y-1.5 text-sm font-semibold">
        <label htmlFor="menu-item-section" className="block">
          Menu section
        </label>
        <select
          id="menu-item-section"
          value={customSection ? "__new" : form.category_ref}
          onChange={(e) => {
            const value = e.target.value;
            const category = categories.find((c) => String(c.id) === value);
            setCustomSection(value === "__new");
            setForm((f) => ({
              ...f,
              category_ref: category ? String(category.id) : "",
              category: category?.name ?? "",
            }));
          }}
          className="h-[44px] w-full rounded-lg border border-input bg-card px-2 text-sm font-normal"
        >
          <option value="">No section</option>
          {form.category_ref && !categories.some((c) => String(c.id) === form.category_ref) && (
            <option value={form.category_ref}>{form.category}</option>
          )}
          {sortedCats.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
          <option value="__new">Type a new section…</option>
        </select>
      </div>
    </div>
  );
}
