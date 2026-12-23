"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { loadSupabase, preloadSupabase } from "@/lib/supabase/client-lazy";
import { useTelegram } from "@/lib/telegram/provider";
import { useT } from "@/lib/i18n/client";
import { toast } from "@/components/ui/toast";
import { externalBrowserHref, googleLoginAllowedIn } from "../google-profile";

const noop = () => () => undefined;

/**
 * "Google orqali kirish" (ega, 2026-11-26). Supabase OAuth (PKCE): Google'ga o'tadi, qaytishda
 * /api/auth/google/callback sessiyani shu brauzerda ochadi. Telegram Mini App va boshqa o'rnatilgan oynalarda
 * (Instagram, WebView) Google kirishni bloklaydi — u yerda tugma umuman chiqmaydi.
 */
export function GoogleLoginButton({ next, className, children }: { next: string; className?: string; children: ReactNode }) {
  const { t } = useT();
  const { webApp } = useTelegram();
  // serverda va birinchi chizishda — tugma bor (sahifa serverda brauzer belgisini tekshirgan, auth/page.tsx); keyin mijozda
  // haqiqiy belgi va Telegram Mini App tekshiriladi. Avval "null" edi — tugma JS yuklangach paydo bo'lib, pastdagilarni surardi
  const ua = useSyncExternalStore(noop, () => navigator.userAgent, () => null);
  const [pending, setPending] = useState(false);
  // Supabase kliyenti (~66 KB) sahifa jonlanishini kutdirmaydi: brauzer bo'shaganda oldindan yuklanadi, bosilganda tayyor bo'ladi
  useEffect(() => preloadSupabase(), []);
  if (ua !== null && !googleLoginAllowedIn(ua, !!webApp)) return null;

  const start = async () => {
    if (pending) return;
    setPending(true);
    const redirectTo = `${window.location.origin}/api/auth/google/callback?${new URLSearchParams({ next }).toString()}`;
    const supabase = await loadSupabase().catch(() => null);
    const error = supabase ? (await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo, queryParams: { prompt: "select_account" } } })).error : true;
    if (error) {
      setPending(false);
      toast.error(t("auth.google_failed"));
    }
  };

  return (
    <button type="button" onClick={start} disabled={pending} aria-busy={pending || undefined} className={className} data-google-login data-track="auth_method" data-track-to="google">
      {children}
    </button>
  );
}

/**
 * O'rnatilgan oynada (Instagram, Facebook, Telegram brauzeri) Google tugmasi yo'q — o'rniga qisqa izoh: saytni brauzerda
 * oching (ega, 2026-12-22: Instagram'da "Google bilan kirish yo'q"). Android'da — «Chrome'da ochish» tugmasi, iPhone'da —
 * menyudan ochish ko'rsatmasi. Telegram Mini App'da chiqmaydi (u yerda kirish o'zi bo'ladi).
 */
export function OpenInBrowserHint() {
  const { t } = useT();
  const { webApp } = useTelegram();
  const ua = useSyncExternalStore(noop, () => navigator.userAgent, () => null);
  const href = useSyncExternalStore(noop, () => window.location.href, () => null);
  if (ua === null || href === null || webApp || googleLoginAllowedIn(ua, false)) return null;
  const intent = externalBrowserHref(href, ua);
  return (
    <div data-open-in-browser className="mt-6 rounded-2xl border border-border bg-secondary/60 p-4 text-left">
      <p className="text-base">{t("auth.in_app.google")}</p>
      {intent ? (
        <a
          href={intent}
          data-track="auth_method"
          data-track-to="open_browser"
          className="press mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-base font-semibold hover:border-primary/50"
        >
          <ExternalLink className="size-4" aria-hidden /> {t("auth.in_app.open_chrome")}
        </a>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{t("auth.in_app.menu")}</p>
      )}
    </div>
  );
}
