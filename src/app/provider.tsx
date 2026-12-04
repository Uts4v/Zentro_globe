import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Toaster } from "@/shared/components/ui/sonner";
import { GlobalNotificationToasts } from "@/features/notifications/components/GlobalNotificationToasts";
import { PwaProvider } from "@/features/pwa/PwaProvider";
import { AuthProvider } from "@/shared/lib/auth";
import { MerchantThemeProvider } from "@/shared/lib/merchant-theme";
import { ThemeProvider } from "@/shared/lib/theme";

export function AppProvider({
  queryClient,
  children,
}: {
  queryClient: QueryClient;
  children: ReactNode;
}) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <MerchantThemeProvider>
          <PwaProvider>
            <AuthProvider>
              <GlobalNotificationToasts />
              {children}
              <Toaster position="top-center" richColors expand visibleToasts={4} />
            </AuthProvider>
          </PwaProvider>
        </MerchantThemeProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
