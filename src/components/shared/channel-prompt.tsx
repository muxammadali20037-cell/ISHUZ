"use client";

import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTelegram } from "@/lib/telegram/provider";
import { channelPromptInfo, type ChannelPromptInfo } from "@/features/telegram-channel/prompt-actions";

/** Oynaning o'zi (Radix oyna) — ko'rsatiladigan bo'lgandagina yuklanadi (2026-12-03, tezlik) */
const ChannelPromptDialog = lazy(() => import("./channel-prompt-dialog"));
import { TOUR_DONE_EVENT } from "@/features/tour/steps";
import { CHANNEL_MOMENT_EVENT } from "@/features/start-chat/channel-moment";
import { track } from "@/features/analytics/client";

/**
 * "Telegram kanalimizga qo'shiling" oynasi (pastdan suzib chiqadi).
 *  · 2026-11-18 (ega): har kirganda, 2,5 soniyadan keyin. 2026-12-10: kirishda olib tashlangan edi (statistika: 517 tashrif
 *    shu oynadagi «Kanalga o'tish» bilan tugagan), o'sha kuni ega qaytardi: "kanal so'rovi ekranda suzib chiqsin — 1-chi
 *    kirganlarga". Shuning uchun:
 *    (1) birinchi tashrifda — kirishi bilan (2,5 s);
 *    (2) qaytib kelganda — 20 s dan keyin (sahifaga qarab olsin);
 *    (3) e'lon joylangach — darhol (CHANNEL_MOMENT_EVENT; shu sessiyada hali chiqmagan bo'lsa).
 *    Biror maydonga yozayotgan bo'lsa — yozuvining ustiga chiqmaydi, 10 s dan keyin yana qaraladi.
 *  · Kanal havolasi sozlanmagan yoki Telegram orqali kirgan foydalanuvchi kanalda bo'lsa — chiqmaydi (server tekshiradi).
 *  · "Kanalga o'tish" bosilsa — 30 kun so'ralmaydi (ib_channel); "Keyinroq" — keyingi tashrifda yana. Sessiyada bir marta.
 *  · Admin, kirish va ro'yxatdan o'tish sahifalarida — chiqmaydi; birinchi ochilishdagi tanishtiruv ochiq bo'lsa — u tugagach.
 * Mini App ichida kanal Telegram'ning o'zida ochiladi (openTelegramLink), brauzerda — yangi oynada.
 */
const SEEN_KEY = "ishuz:channel-prompt";
const VISITS_KEY = "ishuz:visits";
const VISIT_COUNTED = "ishuz:visit-counted";
const JOINED_COOKIE = "ib_channel";
const FIRST_DELAY_MS = 2500;
const RETURNING_DELAY_MS = 20_000;
const TYPING_RETRY_MS = 10_000;
const SKIP = ["/admin", "/auth", "/onboarding", "/start", "/dev", "/blocked", "/account-deletion"];


function hasCookie(name: string): boolean {
  return document.cookie.split("; ").some((c) => c.startsWith(`${name}=`));
}

/** shu brauzerdagi tashriflar soni (har brauzer sessiyasida bir marta oshadi) */
function visitCount(): number {
  try {
    let n = Number(localStorage.getItem(VISITS_KEY)) || 0;
    if (!sessionStorage.getItem(VISIT_COUNTED)) {
      sessionStorage.setItem(VISIT_COUNTED, "1");
      n += 1;
      localStorage.setItem(VISITS_KEY, String(n));
    }
    return n;
  } catch {
    return 1;
  }
}

/** odam hozir biror maydonga yozyapti — oyna uning ustiga chiqmasin */
function typing(): boolean {
  const el = document.activeElement;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || (el as HTMLElement).isContentEditable);
}

export function ChannelPrompt() {
  const { webApp } = useTelegram();
  const pathname = usePathname();
  const [info, setInfo] = useState<ChannelPromptInfo | null>(null);
  const current = useRef(pathname);
  const skipped = (p: string | null) => !p || SKIP.some((x) => p === x || p.startsWith(`${x}/`));

  useEffect(() => {
    current.current = pathname;
  }, [pathname]);

  useEffect(() => {
    let visits = 1;
    try {
      if (sessionStorage.getItem(SEEN_KEY) || hasCookie(JOINED_COOKIE)) return;
      visits = visitCount();
    } catch {
      return;
    }
    let done = false;
    let timer = 0;
    const show = () => {
      if (done) return;
      if (skipped(current.current)) return;
      // birinchi kirgandagi tanishtiruv (app-tour) ochiq — u tugagach chiqamiz, ustma-ust emas
      if (document.documentElement.dataset.tour === "open") {
        window.addEventListener(TOUR_DONE_EVENT, () => window.setTimeout(show, 1200), { once: true });
        return;
      }
      if (typing()) {
        timer = window.setTimeout(show, TYPING_RETRY_MS);
        return;
      }
      done = true;
      try {
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* xususiy rejim — baribir bir marta */
      }
      channelPromptInfo()
        .then((res) => {
          if (!res) return;
          setInfo(res);
          track("channel_prompt", { to: "view" });
        })
        .catch(() => undefined);
    };
    // e'lon joylandi — darhol
    window.addEventListener(CHANNEL_MOMENT_EVENT, show);
    // birinchi tashrif — kirishi bilan; qaytib kelgan — biroz vaqt o'tib
    timer = window.setTimeout(show, visits >= 2 ? RETURNING_DELAY_MS : FIRST_DELAY_MS);
    return () => {
      window.removeEventListener(CHANNEL_MOMENT_EVENT, show);
      window.clearTimeout(timer);
    };
  }, []);

  if (!info) return null;
  return (
    <Suspense fallback={null}>
      <ChannelPromptDialog info={info} webAppOpen={webApp?.openTelegramLink?.bind(webApp)} onClose={() => setInfo(null)} />
    </Suspense>
  );
}
