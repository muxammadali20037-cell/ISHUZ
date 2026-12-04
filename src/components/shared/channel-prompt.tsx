"use client";

import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTelegram } from "@/lib/telegram/provider";
import { channelPromptInfo, type ChannelPromptInfo } from "@/features/telegram-channel/prompt-actions";

/** Oynaning o'zi (Radix oyna) — ko'rsatiladigan bo'lgandagina yuklanadi (2026-12-03, tezlik) */
const ChannelPromptDialog = lazy(() => import("./channel-prompt-dialog"));
import { TOUR_DONE_EVENT } from "@/features/tour/steps";

/**
 * Ilovaga har kirganda (brauzer/Telegram sessiyasida bir marta) — "Telegram kanalimizga qo'shiling" oynasi (ega, 2026-11-18:
 * "har kirganda ilovaga Telegram kanalga ulanish tugmasi chiqsin, bossa kanalga olib borsin").
 *  · Kanal havolasi sozlanmagan yoki Telegram orqali kirgan foydalanuvchi kanalda bo'lsa — chiqmaydi (server tekshiradi).
 *  · "Kanalga o'tish" bosilsa — 30 kun so'ralmaydi (ib_channel); "Keyinroq" — keyingi kirishda yana.
 *  · Admin, kirish va ro'yxatdan o'tish sahifalarida — chiqmaydi; birinchi ochilishdagi tanishtiruv ochiq bo'lsa — u tugagach.
 * Mini App ichida kanal Telegram'ning o'zida ochiladi (openTelegramLink), brauzerda — yangi oynada.
 */
const SEEN_KEY = "ishuz:channel-prompt";
const JOINED_COOKIE = "ib_channel";
const DELAY_MS = 2500;
const SKIP = ["/admin", "/auth", "/onboarding", "/start", "/dev", "/blocked", "/account-deletion"];

let asked = false;

function hasCookie(name: string): boolean {
  return document.cookie.split("; ").some((c) => c.startsWith(`${name}=`));
}

export function ChannelPrompt() {
  const { webApp } = useTelegram();
  const pathname = usePathname();
  const [info, setInfo] = useState<ChannelPromptInfo | null>(null);
  const current = useRef(pathname);
  const skipped = (p: string | null) => !p || SKIP.some((x) => p === x || p.startsWith(`${x}/`));

  useEffect(() => {
    current.current = pathname;
    if (asked || skipped(pathname)) return;
    // 2026-11-21: birinchi ochilishda til/rol ekrani yo'q (bosh sahifa — darhol chat), shuning uchun "ib_intro" kutilmaydi —
    // ega: "kirgandan keyin «Obuna bo'lish» yoki «Keyinroq» deb chiqsin". Tanishtiruv ochiq bo'lsa — u tugagach (pastda)
    asked = true;
    try {
      if (sessionStorage.getItem(SEEN_KEY) || hasCookie(JOINED_COOKIE)) return;
    } catch {
      return;
    }
    // sahifa almashsa ham taymer to'xtamaydi (komponent ildizda); vaqti kelganda yana tekshiriladi
    const show = () => {
      if (skipped(current.current)) {
        asked = false;
        return;
      }
      // birinchi kirgandagi tanishtiruv (app-tour) ochiq — u tugagach chiqamiz, ustma-ust emas
      if (document.documentElement.dataset.tour === "open") {
        window.addEventListener(TOUR_DONE_EVENT, () => window.setTimeout(show, 1200), { once: true });
        return;
      }
      try {
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* xususiy rejim — baribir bir marta */
      }
      channelPromptInfo()
        .then((res) => {
          if (res) setInfo(res);
        })
        .catch(() => undefined);
    };
    window.setTimeout(show, DELAY_MS);
  }, [pathname]);

  if (!info) return null;
  return (
    <Suspense fallback={null}>
      <ChannelPromptDialog info={info} webAppOpen={webApp?.openTelegramLink?.bind(webApp)} onClose={() => setInfo(null)} />
    </Suspense>
  );
}
