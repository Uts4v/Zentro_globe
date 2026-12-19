import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import { businessProfileApiRoutes } from "./routes";

export async function regenerateStoreQr(): Promise<{ qr_code: string }> {
  return djangoFetch<{ qr_code: string }>(apiUrl(businessProfileApiRoutes.regenerateQr), {
    method: "POST",
    headers: authHeaders(true),
  });
}
