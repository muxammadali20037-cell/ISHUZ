"use client";

import { Smartphone } from "lucide-react";
import { useSyncExternalStore } from "react";
import { PLAY_STORE_URL } from "@/lib/app-links";
import { ANDROID_APP, APP_COOKIE } from "@/lib/app-platform";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * «Ilovani yuklab olish — Google Play» (ega, 2026-12-28: "ilovani yuklash tugmasini saytga qo'shish kerak").
 * Ko'rinmaydi: Google Play ilovasining o'zida (TWA, cookie ib_app=android) va iPhone/iPad'da (Play yo'q).
 * Serverda va birinchi chizishda — yo'q (iPhone'da miltillamasin), keyin mijozda paydo bo'ladi.
 * Google Play nishoni (badge) va logotipi chizilmaydi — oddiy tugma, matnda «Google Play».
 */
function eligible(): boolean {
  if (document.cookie.split("; ").some((c) => c === `${APP_COOKIE}=${ANDROID_APP}`)) return false;
  const ua = navigator.userAgent;
  // iPadOS o'zini Mac deb ko'rsatadi — sensorli Mac = iPad
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  return !ios;
}
const subscribe = () => () => {};

export function PlayStoreButton({ where, tone = "light", className }: { where: "side" | "cabinet" | "footer"; tone?: "light" | "dark"; className?: string }) {
  const { t } = useT();
  const show = useSyncExternalStore(subscribe, eligible, () => false);
  if (!show) return null;
  return (
    <a
      href={PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      data-play-store={where}
      data-track="app_install"
      data-track-to={where}
      className={cn(
        "press flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-left",
        tone === "dark"
          ? "bg-navy-foreground/10 text-navy-foreground hover:bg-navy-foreground/20"
          : "border border-border bg-card text-foreground hover:border-primary/50",
        className,
      )}
    >
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", tone === "dark" ? "bg-navy-foreground/15" : "bg-primary-soft")} aria-hidden>
        <Smartphone className={cn("size-4", tone === "dark" ? "text-sidebar-accent" : "text-primary-ink")} />
      </span>
      <span className="min-w-0">
        <span className={cn("block font-semibold", where === "cabinet" ? "text-base" : "text-sm")}>{t("common.app.install")}</span>
        {/* yon menyu tor — faqat «Google Play» (ikki qatorga bo'linmasin) */}
        <span className={cn("block text-xs", tone === "dark" ? "text-navy-muted" : "text-muted-foreground")}>{where === "side" ? "Google Play" : t("common.app.store")}</span>
      </span>
    </a>
  );
}
