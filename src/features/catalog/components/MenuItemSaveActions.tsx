import { Loader2 } from "lucide-react";
import { type MenuItem } from "@/shared/types/api.types";
import { Button } from "@/shared/components/ui/button";
import { canSubmitMenuItem } from "../schema/merchant-menu.schema";

type MenuItemSaveActionsProps = {
  saveError: string;
  editing: MenuItem | null;
  closeForm: () => void;
  saving: boolean;
  imgUploading: boolean;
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
};

export function MenuItemSaveActions({
  saveError,
  editing,
  closeForm,
  saving,
  imgUploading,
  form,
}: MenuItemSaveActionsProps) {
  return (
    <div className="shrink-0 space-y-2 border-t border-border bg-card px-4 py-3 sm:px-6">
      {saveError && (
        <p role="alert" className="wrap-break-word text-sm text-destructive">
          {saveError}
        </p>
      )}
      {!editing && (
        <p className="text-xs text-muted-foreground">
          Variants and add-ons can be set up after saving.
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={closeForm}
          disabled={saving || imgUploading}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={saving || imgUploading || !canSubmitMenuItem(form)}>
          {(saving || imgUploading) && <Loader2 className="animate-spin" aria-hidden="true" />}
          {imgUploading
            ? "Uploading photo…"
            : saving
              ? "Saving…"
              : editing
                ? "Save changes"
                : "Save item"}
        </Button>
      </div>
    </div>
  );
}
