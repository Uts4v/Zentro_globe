import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { authApiRoutes } from "./routes";

export function requestPasswordReset(email: string) {
  return djangoFetch(apiUrl(authApiRoutes.forgotPassword), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(token: string | undefined, password: string) {
  return djangoFetch(apiUrl(authApiRoutes.resetPassword), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, new_password: password }),
  });
}
