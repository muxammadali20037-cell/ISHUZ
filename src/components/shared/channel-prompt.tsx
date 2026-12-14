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
    let tourWaits = 0;
    let idle = 0;
    /**
     * oyna va ma'lumot OLDINDAN tayyorlanadi (ega, 2026-12-10: "umuman qotmasin"): oyna chiqayotgan paytda tarmoq kutilmaydi
     * va kod yuklanmaydi — animatsiya bir tekis o'tadi. Sahifa bo'shaganda (requestIdleCallback) boshlanadi.
     */
    let ready: Promise<ChannelPromptInfo | null> | null = null;
    const prepare = () => {
      ready ??= Promise.all([import("./channel-prompt-dialog"), channelPromptInfo()]).then(
        ([, res]) => res,
        () => null,
      );
      return ready;
    };
    const whenIdle = (fn: () => void, timeout: number) => {
      const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
      if (w.requestIdleCallback) idle = w.requestIdleCallback(fn, { timeout });
      else window.setTimeout(fn, 200);
    };
    const show = () => {
      if (done) return;
      if (skipped(current.current)) return;
      // birinchi kirgandagi tanishtiruv (app-tour) ochiq — u tugagach chiqamiz, ustma-ust emas (ega, 2026-12-14: avval
      // tugmalar bilan tanishuv, keyin kanal). Hali yuklanayotgan bo'lsa ("pending", sekin internet) — biroz kutamiz;
      // 12 s ichida ochilmasa — baribir chiqamiz
      const tour = document.documentElement.dataset.tour;
      if (tour === "open") {
        window.addEventListener(TOUR_DONE_EVENT, () => window.setTimeout(show, 1200), { once: true });
        return;
      }
      if (tour === "pending" && tourWaits++ < 12) {
        timer = window.setTimeout(show, 1000);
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
      void prepare().then((res) => {
        if (!res) return;
        // sahifa chizib bo'lingan kadrda — animatsiya boshqa ish bilan to'qnashmasin
        whenIdle(() => {
          requestAnimationFrame(() => setInfo(res));
          track("channel_prompt", { to: "view" });
        }, 800);
      });
    };
    // e'lon joylandi — darhol
    window.addEventListener(CHANNEL_MOMENT_EVENT, show);
    // birinchi tashrif — kirishi bilan; qaytib kelgan — biroz vaqt o'tib. Tayyorgarlik — chiqishidan ~2 s oldin, sahifa
    // bo'shaganda (oyna chiqmaydigan qisqa tashrifda serverga ortiqcha so'rov yo'q)
    const delay = visits >= 2 ? RETURNING_DELAY_MS : FIRST_DELAY_MS;
    const prep = window.setTimeout(() => whenIdle(() => void prepare(), 1500), Math.max(0, delay - 2000));
    timer = window.setTimeout(show, delay);
    return () => {
      window.removeEventListener(CHANNEL_MOMENT_EVENT, show);
      window.clearTimeout(timer);
      window.clearTimeout(prep);
      (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(idle);
    };
  }, []);

  if (!info) return null;
  return (
    <Suspense fallback={null}>
      <ChannelPromptDialog info={info} webAppOpen={webApp?.openTelegramLink?.bind(webApp)} onClose={() => setInfo(null)} />
    </Suspense>
  );
}
