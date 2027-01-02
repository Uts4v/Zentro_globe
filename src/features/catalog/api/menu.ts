import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type {
  MenuCatalog,
  MenuCategory,
  MenuItem,
  MenuItemInput,
  MenuOption,
  MenuOptionGroup,
} from "../../../shared/types/api.types";
import { catalogMerchant, type PublicCatalog } from "./publicCatalog";
import { catalogApiRoutes } from "./routes";

type CatalogFilters = { q?: string; category_id?: number | string; available_only?: boolean };

export interface MenuScanResult {
  success: boolean;
  items_count: number;
  categories_count: number;
  categories_used: number;
  variants_count: number;
  add_ons_count: number;
  duplicates_skipped: number;
  rows_skipped: number;
  /** The menu was too long to read in one pass; later items may be missing. */
  truncated: boolean;
}

export const menuApi = {
  myItems: async (): Promise<MenuItem[]> => {
    return djangoFetch<MenuItem[]>(apiUrl(catalogApiRoutes.myItems), {
      headers: authHeaders(),
    });
  },

  /** Gemini reads a menu photo/PDF and the backend saves every item it finds. */
  scanMenu: async (file: File): Promise<MenuScanResult> => {
    const form = new FormData();
    form.append("file", file);
    return djangoFetch<MenuScanResult>(apiUrl(catalogApiRoutes.scanMenu), {
      method: "POST",
      headers: authHeaders(),
      body: form,
    });
  },

  create: async (input: Partial<MenuItemInput>): Promise<MenuItem> => {
    return djangoFetch<MenuItem>(apiUrl(catalogApiRoutes.items), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  update: async (id: string, input: Partial<MenuItemInput>): Promise<MenuItem> => {
    return djangoFetch<MenuItem>(apiUrl(catalogApiRoutes.item(id)), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  delete: async (id: string): Promise<void> => {
    return djangoFetch<void>(apiUrl(catalogApiRoutes.item(id)), {
      method: "DELETE",
      headers: authHeaders(),
    });
  },

  toggleAvailability: async (id: string): Promise<MenuItem> => {
    return djangoFetch<MenuItem>(apiUrl(catalogApiRoutes.toggleAvailability(id)), {
      method: "PATCH",
      headers: authHeaders(),
    });
  },

  forMerchant: async (merchantId: string | number): Promise<MenuItem[]> => {
    return djangoFetch<MenuItem[]>(apiUrl(catalogApiRoutes.forMerchant(merchantId)));
  },

  /** Rich public catalog — merchant + categories + items with option groups. */
  catalog: async (merchantId: string | number, filters?: CatalogFilters): Promise<MenuCatalog> => {
    const params = new URLSearchParams();
    if (filters?.q) params.set("q", filters.q);
    if (filters?.category_id != null) params.set("category_id", String(filters.category_id));
    if (filters?.available_only) params.set("available_only", "1");
    const qs = params.toString();
    const catalog = await djangoFetch<PublicCatalog>(
      apiUrl(catalogApiRoutes.catalog(merchantId, qs ? `?${qs}` : "")),
    );
    return { ...catalog, merchant: catalogMerchant(catalog) };
  },

  // ── Menu categories ─────────────────────────────────────────────────────────
  categories: async (): Promise<MenuCategory[]> => {
    return djangoFetch<MenuCategory[]>(apiUrl(catalogApiRoutes.categories), {
      headers: authHeaders(),
    });
  },

  createCategory: async (input: Partial<MenuCategory>): Promise<MenuCategory> => {
    return djangoFetch<MenuCategory>(apiUrl(catalogApiRoutes.categories), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  updateCategory: async (id: string, input: Partial<MenuCategory>): Promise<MenuCategory> => {
    return djangoFetch<MenuCategory>(apiUrl(catalogApiRoutes.category(id)), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  deleteCategory: async (id: string): Promise<void> => {
    return djangoFetch<void>(apiUrl(catalogApiRoutes.category(id)), {
      method: "DELETE",
      headers: authHeaders(),
    });
  },

  reorderCategories: async (order: number[]): Promise<void> => {
    return djangoFetch<void>(apiUrl(catalogApiRoutes.reorderCategories), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify({ order }),
    });
  },

  // ── Option groups (variants / modifiers) ────────────────────────────────────
  optionGroups: async (menuItemId: string | number): Promise<MenuOptionGroup[]> => {
    return djangoFetch<MenuOptionGroup[]>(apiUrl(catalogApiRoutes.optionGroups(menuItemId)), {
      headers: authHeaders(),
    });
  },

  createOptionGroup: async (
    menuItemId: string | number,
    input: Partial<Omit<MenuOptionGroup, "options">> & { options?: Partial<MenuOption>[] },
  ): Promise<MenuOptionGroup> => {
    return djangoFetch<MenuOptionGroup>(apiUrl(catalogApiRoutes.optionGroups(menuItemId)), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  updateOptionGroup: async (
    menuItemId: string | number,
    groupId: string | number,
    input: Partial<MenuOptionGroup>,
  ): Promise<MenuOptionGroup> => {
    return djangoFetch<MenuOptionGroup>(apiUrl(catalogApiRoutes.optionGroup(menuItemId, groupId)), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  deleteOptionGroup: async (
    menuItemId: string | number,
    groupId: string | number,
  ): Promise<void> => {
    return djangoFetch<void>(apiUrl(catalogApiRoutes.optionGroup(menuItemId, groupId)), {
      method: "DELETE",
      headers: authHeaders(),
    });
  },

  addOption: async (
    menuItemId: string | number,
    groupId: string | number,
    input: Partial<MenuOption>,
  ): Promise<MenuOption> => {
    return djangoFetch<MenuOption>(apiUrl(catalogApiRoutes.options(menuItemId, groupId)), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  updateOption: async (
    menuItemId: string | number,
    groupId: string | number,
    optionId: string | number,
    input: Partial<MenuOption>,
  ): Promise<MenuOption> => {
    return djangoFetch<MenuOption>(apiUrl(catalogApiRoutes.option(menuItemId, groupId, optionId)), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  deleteOption: async (
    menuItemId: string | number,
    groupId: string | number,
    optionId: string | number,
  ): Promise<void> => {
    return djangoFetch<void>(apiUrl(catalogApiRoutes.option(menuItemId, groupId, optionId)), {
      method: "DELETE",
      headers: authHeaders(),
    });
  },
};
