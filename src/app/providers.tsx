"use client";

import type { ReactNode } from "react";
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
import { AppTourGate } from "@/components/shared/app-tour-gate";

export function Providers({ locale, dictSrc, dictFullSrc, channelUrl, children }: { locale: Locale; dictSrc: string; dictFullSrc?: string; channelUrl?: string | null; children: ReactNode }) {
  return (
    <I18nRoot locale={locale} src={dictSrc} fullSrc={dictFullSrc}>
      <TelegramProvider>
        {children}
        <Toaster />
        <FeedbackFab channelUrl={channelUrl} />
        <TelegramAutoLogin />
        <TelegramStartRoute />
        <ServiceWorkerRegistrar />
        <PaymentDialogHost />
        <AnalyticsListener />
        <NavProgress />
        <RoleSwitchSplash />
        <ChannelPrompt />
        <AppTourGate />
      </TelegramProvider>
    </I18nRoot>
  );
}
