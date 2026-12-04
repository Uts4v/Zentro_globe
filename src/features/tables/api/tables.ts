import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type { MerchantTable, TableResolution } from "../../../shared/types/api.types";
import { tablesApiRoutes } from "./routes";

export const tableApi = {
  list: async (): Promise<MerchantTable[]> => {
    return djangoFetch<MerchantTable[]>(apiUrl(tablesApiRoutes.tables), {
      headers: authHeaders(),
    });
  },

  create: async (data: { name: string; table_number: number }): Promise<MerchantTable> => {
    return djangoFetch<MerchantTable>(apiUrl(tablesApiRoutes.tables), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify(data),
    });
  },

  update: async (id: number, data: Partial<MerchantTable>): Promise<MerchantTable> => {
    return djangoFetch<MerchantTable>(apiUrl(tablesApiRoutes.table(id)), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(data),
    });
  },

  delete: async (id: number): Promise<void> => {
    await djangoFetch(apiUrl(tablesApiRoutes.deleteTable(id)), {
      method: "DELETE",
      headers: authHeaders(),
    });
  },

  generate: async (count: number, namePrefix?: string): Promise<MerchantTable[]> => {
    return djangoFetch<MerchantTable[]>(apiUrl(tablesApiRoutes.generate), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify({ count, name_prefix: namePrefix ?? "Table" }),
    });
  },

  regenerateQR: async (id: number): Promise<MerchantTable> => {
    return djangoFetch<MerchantTable>(apiUrl(tablesApiRoutes.regenerateQR(id)), {
      method: "POST",
      headers: authHeaders(true),
    });
  },

  resolve: async (slug: string | null | undefined, token: string): Promise<TableResolution> => {
    if (slug) {
      try {
        return await djangoFetch<TableResolution>(
          apiUrl(
            tablesApiRoutes.resolveBySlug(encodeURIComponent(slug), encodeURIComponent(token)),
          ),
        );
      } catch {
        // Fall back to token-only resolution if slug was invalid/outdated
        return await djangoFetch<TableResolution>(
          apiUrl(tablesApiRoutes.resolveByToken(encodeURIComponent(token))),
        );
      }
    }
    return djangoFetch<TableResolution>(
      apiUrl(tablesApiRoutes.resolveByToken(encodeURIComponent(token))),
    );
  },

  resolveByToken: async (token: string): Promise<TableResolution> => {
    return djangoFetch<TableResolution>(
      apiUrl(tablesApiRoutes.resolveByToken(encodeURIComponent(token))),
    );
  },
};
