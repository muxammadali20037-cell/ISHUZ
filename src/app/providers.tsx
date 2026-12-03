"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { I18nRoot } from "@/lib/i18n/root";
import type { Locale } from "@/lib/i18n/config";
import { Toaster } from "@/components/ui/toast";
import { FeedbackFab } from "@/features/feedback/feedback-fab";
import { TelegramProvider } from "@/lib/telegram/provider";
import { TelegramAutoLogin } from "@/lib/telegram/auto-login";
import { TelegramStartRoute } from "@/lib/telegram/start-route";
import { ServiceWorkerRegistrar } from "@/components/shared/service-worker";
import { PaymentDialogHost } from "@/features/billing/components/payment-host";
import { AnalyticsListener } from "@/features/analytics/listener";
import { NavProgress } from "@/components/shared/nav-progress";
import { RoleSwitchSplash } from "@/components/shared/role-switch-splash";
import { ChannelPrompt } from "@/components/shared/channel-prompt";
import { AppTour } from "@/components/shared/app-tour";

export function Providers({ locale, dictSrc, children }: { locale: Locale; dictSrc: string; children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <I18nRoot locale={locale} src={dictSrc}>
        <TelegramProvider>
          {children}
          <Toaster />
          <FeedbackFab />
          <TelegramAutoLogin />
          <TelegramStartRoute />
          <ServiceWorkerRegistrar />
          <PaymentDialogHost />
          <AnalyticsListener />
          <NavProgress />
          <RoleSwitchSplash />
          <ChannelPrompt />
          <AppTour />
        </TelegramProvider>
      </I18nRoot>
    </QueryClientProvider>
  );
}
