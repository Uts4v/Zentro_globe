// "Continue with Google" — Google Identity Services (GIS).
// Uses a module-level GIS singleton so `google.accounts.id.initialize()` runs only
// once per client ID across SPA route transitions (preventing stale callbacks and
// GSI multiple-initialize warnings), and uses Google's rendered button overlay for
// reliable popup-based OAuth across all browsers.
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

declare global {
  interface Window {
    __GOOGLE_CLIENT_ID__?: string;
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string; error?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          prompt: (listener?: (notification: unknown) => void) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: "standard" | "icon";
              theme?: "outline" | "filled_blue" | "filled_black";
              size?: "large" | "medium" | "small";
              text?: "signin_with" | "signup_with" | "continue_with" | "signin";
              shape?: "rectangular" | "pill" | "circle" | "square";
              logo_alignment?: "left" | "center";
              width?: number | string;
              click_listener?: () => void;
            },
          ) => void;
        };
      };
    };
  }
}

type GsiResponse = { credential?: string; error?: string };

let gsiPromise: Promise<void> | null = null;
let initializedClientId: string | null = null;
let activeResponseHandler: ((response: GsiResponse) => void) | null = null;

function getGoogleClientId(): string {
  if (typeof window !== "undefined" && window.__GOOGLE_CLIENT_ID__) {
    return window.__GOOGLE_CLIENT_ID__.trim();
  }
  const envVal = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  return envVal || "";
}

function loadGsi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gsiPromise) return gsiPromise;
  gsiPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Failed to load Google sign-in.")), {
        once: true,
      });
      return;
    }
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => {
      gsiPromise = null;
      reject(new Error("Failed to load Google sign-in."));
    };
    document.head.appendChild(s);
  });
  return gsiPromise;
}

function ensureGsiInitialized(clientId: string) {
  if (!window.google?.accounts?.id) return;
  if (initializedClientId === clientId) return;
  window.google.accounts.id.initialize({
    client_id: clientId,
    callback: (response) => {
      activeResponseHandler?.(response);
    },
    auto_select: false,
    cancel_on_tap_outside: true,
  });
  initializedClientId = clientId;
}

export function GoogleAuthButton({
  onToken,
  onError,
  label = "Continue with Google",
  className = "",
  appearance = "default",
}: {
  onToken: (idToken: string) => void;
  onError?: (message: string) => void;
  label?: string;
  className?: string;
  appearance?: "default" | "customer";
}) {
  const [busy, setBusy] = useState(false);
  const clientId = getGoogleClientId();
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const errorRef = useRef(onError);
  errorRef.current = onError;
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;
  const busyResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearBusyTimer = () => {
    if (busyResetTimerRef.current) {
      clearTimeout(busyResetTimerRef.current);
      busyResetTimerRef.current = null;
    }
  };

  const handleResponse = useRef((response: GsiResponse) => {
    clearBusyTimer();
    setBusy(false);
    if (response.credential) {
      onTokenRef.current(response.credential);
    } else if (errorRef.current) {
      errorRef.current(response.error || "Google sign-in was cancelled.");
    }
  });

  useEffect(() => {
    if (!clientId) return;
    let isMounted = true;

    const dispatch = (response: GsiResponse) => {
      if (isMounted) handleResponse.current(response);
    };
    activeResponseHandler = dispatch;

    // If the user closes the Google popup without signing in, GIS does not fire
    // `callback`. Reset the spinner shortly after focus returns to the page.
    const onWindowFocus = () => {
      if (!isMounted) return;
      clearBusyTimer();
      busyResetTimerRef.current = setTimeout(() => {
        if (isMounted) setBusy(false);
      }, 1500);
    };
    window.addEventListener("focus", onWindowFocus);

    loadGsi()
      .then(() => {
        if (!isMounted || !window.google?.accounts?.id) return;
        ensureGsiInitialized(clientId);

        if (overlayRef.current) {
          overlayRef.current.innerHTML = "";
          window.google.accounts.id.renderButton(overlayRef.current, {
            type: "standard",
            theme: "outline",
            size: "large",
            text: "continue_with",
            shape: "pill",
            width: 380,
            click_listener: () => {
              activeResponseHandler = dispatch;
              setBusy(true);
            },
          });
        }
      })
      .catch((e) => {
        if (isMounted) {
          errorRef.current?.(e instanceof Error ? e.message : "Failed to load Google sign-in.");
        }
      });

    return () => {
      isMounted = false;
      clearBusyTimer();
      window.removeEventListener("focus", onWindowFocus);
      if (activeResponseHandler === dispatch) {
        activeResponseHandler = null;
      }
      setBusy(false);
    };
  }, [clientId]);

  const handleFallbackClick = async () => {
    if (!clientId) {
      errorRef.current?.("Google sign-in is not configured (add VITE_GOOGLE_CLIENT_ID).");
      return;
    }
    setBusy(true);
    try {
      await loadGsi();
      ensureGsiInitialized(clientId);
      activeResponseHandler = (response) => handleResponse.current(response);
      window.google?.accounts?.id.prompt();
    } catch (e: unknown) {
      setBusy(false);
      errorRef.current?.(e instanceof Error ? e.message : "Could not start Google sign-in.");
    }
  };

  return (
    <div className="relative w-full overflow-hidden rounded-xl focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background">
      {/* Custom stylized Zentro button (visible to user) */}
      <button
        type="button"
        aria-label={label}
        aria-busy={busy}
        disabled={busy}
        onClick={handleFallbackClick}
        className={
          appearance === "customer"
            ? `grid h-12 w-full cursor-pointer place-items-center gap-2.5 rounded-xl border border-border bg-surface text-sm font-semibold text-ink transition-colors hover:bg-mist/70 disabled:opacity-50 ${className}`
            : `grid h-12 w-full cursor-pointer place-items-center gap-2.5 rounded-xl border border-border bg-surface text-sm font-semibold text-foreground transition-colors hover:bg-mist/70 disabled:opacity-50 ${className}`
        }
      >
        {busy ? (
          <Loader2
            className="h-5 w-5 text-muted-foreground motion-safe:animate-spin"
            aria-hidden="true"
          />
        ) : (
          <span aria-hidden="true" className="inline-flex items-center gap-2.5">
            <GoogleG />
            <span>{label}</span>
          </span>
        )}
      </button>

      {/* Invisible Google official button overlay — ensures clicking opens the native popup dialog.
          Only mounted when clientId exists, otherwise it would swallow clicks and do nothing. */}
      {clientId ? (
        <div
          ref={overlayRef}
          aria-hidden="true"
          className="pointer-events-auto absolute inset-0 flex cursor-pointer items-center justify-center overflow-hidden opacity-[0.0001]"
          style={{ transform: "scale(1.4)", transformOrigin: "center" }}
        />
      ) : null}
    </div>
  );
}

function GoogleG() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
      />
      <path
        fill="#FF3D00"
        d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
      />
    </svg>
  );
}
