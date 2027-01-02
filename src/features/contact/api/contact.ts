import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";

declare global {
  interface Window {
    __WEB3FORMS_ACCESS_KEY__?: string;
  }
}

export interface ContactSubmissionPayload {
  full_name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  /** Invisible honeypot checkbox — always false for real visitors. */
  botcheck?: boolean;
  /** Legacy backend honeypot field — always empty for real visitors. */
  website?: string;
}

export interface ContactSubmissionResponse {
  detail: string;
}

async function submitViaWeb3Forms(
  accessKey: string,
  payload: ContactSubmissionPayload,
): Promise<ContactSubmissionResponse> {
  // Silently drop honeypot-triggered bot submissions without calling Web3Forms.
  if (payload.botcheck) {
    return {
      detail: "Thank you for reaching out! Your message has been sent to our team.",
    };
  }

  // Send JSON matching Web3Forms' official API specification.
  const body = {
    access_key: accessKey,
    from_name: "Zentro Contact Us",
    subject: `[Zentro Contact] ${payload.subject}`,
    name: payload.full_name,
    email: payload.email,
    replyto: payload.email,
    phone: payload.phone || "Not provided",
    message: payload.message,
    botcheck: false,
  };

  const res = await fetch("https://api.web3forms.com/submit", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    message?: string;
  };

  if (!res.ok || !data.success) {
    console.error("Web3Forms submission failed:", res.status, data);
    const err = new Error(
      data.message ||
        "We could not deliver your message right now. Please try again or email support@zentroloyalty.app directly.",
    ) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return {
    detail:
      data.message || "Thank you for reaching out! Your message has been sent to our team.",
  };
}

// Web3Forms public form access key (client-safe by design) linked to support@zentroloyalty.app.
const DEFAULT_WEB3FORMS_ACCESS_KEY = "0e523c94-f0dd-41e8-8192-23fc43503337";

export function submitContactForm(
  payload: ContactSubmissionPayload,
): Promise<ContactSubmissionResponse> {
  const useBackend =
    String(import.meta.env.VITE_CONTACT_USE_BACKEND || "").toLowerCase() === "true";

  if (useBackend) {
    // Route through Zentro's Django backend (POST /api/contact/) when SMTP/Resend is preferred.
    return djangoFetch<ContactSubmissionResponse>(apiUrl("/contact/"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  }

  // Use Web3Forms (runtime SSR injection -> Vite env -> Zentro public form key).
  const injectedKey =
    typeof window !== "undefined" ? window.__WEB3FORMS_ACCESS_KEY__ : undefined;
  const web3FormsKey = (
    injectedKey ||
    (import.meta.env.VITE_WEB3FORMS_ACCESS_KEY as string | undefined) ||
    DEFAULT_WEB3FORMS_ACCESS_KEY
  ).trim();

  return submitViaWeb3Forms(web3FormsKey, payload);
}
