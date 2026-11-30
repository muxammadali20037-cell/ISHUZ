"use client";

import { useSyncExternalStore, useState } from "react";
import Link from "next/link";
import { Cookie } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { DOCUMENT_COOKIE_ATTRS } from "@/lib/security/cookies";

/** Eslatma ko'rilgani: 1 yil (cookie siyosatida yozilgan) */
export const CONSENT_COOKIE = "ib_consent";
const YEAR = 60 * 60 * 24 * 365;

const noop = () => () => {};
const seen = () => {
  try {
    return document.cookie.split("; ").some((c) => c.startsWith(`${CONSENT_COOKIE}=`)) || !!navigator.webdriver;
  } catch {
    return true;
  }
};

/**
 * Cookie eslatmasi (bir marta): zarur cookie'lar rozilik talab qilmaydi, qulaylik cookie'lari foydalanuvchi tanlov qilganda
 * qo'yiladi — shuning uchun bu "ruxsat so'rash" emas, ochiq eslatma va siyosatga havola. "Tushunarli" bosilgach 1 yil
 * ko'rinmaydi. Avtomatlashtirilgan brauzerda (testlar) ko'rsatilmaydi.
 * Sahifa oqimida, kontent tepasida (AppFrame) — hech narsani to'smaydi (ega, 2026-11-30: pastdagi suzuvchi oyna telefonda
 * «Ariza yuborish» va «Qidirish» tugmalarini yopib turardi). Ixcham: bir-ikki qator.
 */
export function CookieNotice() {
  const { t } = useT();
  // serverda va birinchi chizishda — yo'q (gidratsiya mos keladi); brauzerda cookie tekshiriladi
  const hidden = useSyncExternalStore(noop, seen, () => true);
  const [closed, setClosed] = useState(false);
  if (hidden || closed) return null;
  const accept = () => {
    try {
      document.cookie = `${CONSENT_COOKIE}=1; max-age=${YEAR}${DOCUMENT_COOKIE_ATTRS}`;
    } catch {
      // cookie yozib bo'lmasa — shu sahifada yopiladi
    }
    setClosed(true);
  };
  return (
    <div role="region" aria-label={t("common.cookies.title")} data-cookie-notice className="mx-auto w-full max-w-5xl px-4 pt-3">
      <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card py-1.5 pl-3 pr-1.5">
        <Cookie className="size-4 shrink-0 text-primary-ink" aria-hidden />
        <p className="min-w-0 flex-1 text-xs leading-snug text-muted-foreground sm:text-sm">
          {t("common.cookies.text")}{" "}
          <Link href="/cookies" className="font-semibold text-primary-ink hover:underline">
            {t("common.cookies.more")}
          </Link>
        </p>
        <button type="button" onClick={accept} className="press inline-flex min-h-11 shrink-0 items-center rounded-md px-3 text-sm font-bold text-primary-ink hover:bg-primary-soft">
          {t("common.cookies.ok")}
        </button>
      </div>
    </div>
  );
}
