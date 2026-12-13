"use client";

import type { SocialLink } from "@/lib/social";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  ViewTransition,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { navPreviewFor } from "./nav-preview";
import { TopBar, type TopBarProps } from "./top-bar";
import { BottomNav, SideNav } from "./app-shell";
import { GlobalBack } from "./global-back";
import { CookieNotice } from "./cookie-notice";
import { FeedbackAnchor } from "@/features/feedback/anchor";
import { clearTabNav, isTabNav, useTabSwipe } from "./tab-motion";

/*
 * Pastki menyu bo'limlari orasida o'tish (tab-motion.ts): kontent yon tomonga suriladi — yuqori panel va pastki menyu joyida
 * qoladi (globals.css: app-top, app-tabs). Boshqa o'tishlarda (havola, orqaga) — avvalgidek, surilmaydi.
 */
const TAB_SLIDE = {
  "tab-forward": "tab-forward",
  "tab-back": "tab-back",
  default: "none",
} as const;

/** Qobiq ma'lumoti (serverda Shell tayyorlaydi): yuqori panel va pastki menyu */
export interface FrameChrome {
  top: TopBarProps;
  /** rasmiy Telegram va Instagram (yon menyuda) */
  social?: SocialLink[];
}

/*
 * Oxirgi ko'rsatilgan qobiq: sahifa yuklanayotganda (loading.tsx) xuddi shu panel va menyu joyida qoladi —
 * ekran butunlay skeletga aylanib, menyu yo'qolib qolmaydi (operator panelidagi kabi faqat kontent almashadi).
 * Faqat brauzerda: serverda va gidratsiyada null (birinchi ochilishda yuklanish skeleti avvalgidek).
 */
let remembered: FrameChrome | null = null;
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/*
 * Brauzer ichida kamida bitta sahifa ochilganmi (birinchi yuklanish va gidratsiya tugagan). Shundan keyin har yangi sahifa
 * (Shell har sahifada o'zi chiziladi — AppFrame qaytadan o'rnatiladi) kontenti yumshoq paydo bo'ladi (.route-in).
 * Birinchi ochilishda — animatsiyasiz: server HTML darhol ko'rinadi (LCP kechikmaydi, gidratsiya mos keladi).
 * Filtr va sahifa raqami (o'sha sahifa) — AppFrame o'rnida qoladi, animatsiya yo'q.
 */
let clientNav = false;

/**
 * Sahifa qobig'i (mijoz): yuqori panel + kontent + (mobil) pastki menyu. AI qidiruv — sahifalarda, qidiruv yonida (suzuvchi tugma yo'q).
 * `skeleton` — loading.tsx ichida: qobiq oxirgi sahifadagidek, kontent o'rnida skelet.
 */
export function AppFrame({
  chrome,
  hideNav = false,
  bare = false,
  skeleton = false,
  extras,
  footer,
  children,
}: {
  chrome: FrameChrome | null;
  hideNav?: boolean;
  /** alohida to'liq ekran (masalan /ai "Yordamchi"): yuqori panel, yon va pastki menyu yo'q — sahifaning o'z sarlavhasi bor */
  bare?: boolean;
  skeleton?: boolean;
  extras?: ReactNode;
  /** sahifa pastki qismi (bosh sahifa): <main> dan tashqarida — ekran o'qigichlari uchun alohida "contentinfo" hudud */
  footer?: ReactNode;
  children: ReactNode;
}) {
  // ega (2026-12-04): "avtodrom12 dagidek silliq va tez" — yangi sahifa kontenti 220 ms da yumshoq paydo bo'ladi (faqat
  // brauzer ichidagi o'tishda); skelet (loading.tsx) — oniy, animatsiyasiz: bosilgan zahoti chiqqan qatlam bilan bir xil
  // o'rnatilgan paytdagi qiymat qotiriladi: keyingi qayta chizishlar (router.refresh, rol almashishi) sinfni qo'shib, birinchi
  // sahifani "qayta paydo" qilmasin
  // e'lon yoki ishchi kartasidan kelindi (nav-preview.tsx): kartadagi ma'lumot allaqachon sahifadagi o'rnida turibdi — qayta
  // "so'nib-yonmasin", haqiqiy sahifa xuddi shu joyga animatsiyasiz chiziladi
  const pathname = usePathname();
  // bo'limlararo o'tishda — surilish animatsiyasi bor, "so'nib paydo bo'lish" qo'shilmaydi
  const [enter] = useState(() =>
    clientNav && !skeleton && !navPreviewFor(pathname) && !isTabNav()
      ? "route-in"
      : "",
  );
  const mainRef = useRef<HTMLElement>(null);
  useTabSwipe(mainRef, !!chrome && !hideNav && !bare && !skeleton);

  useEffect(() => {
    clientNav = true;
    if (!skeleton) clearTabNav();
  }, [skeleton]);

  useEffect(() => {
    if (!skeleton && chrome) {
      remembered = chrome;
      listeners.forEach((fn) => fn());
    }
  }, [skeleton, chrome]);

  // ega (2026-11-15): "alohida panelga kirganda tagida menyular ko'rinmasin — alohida katta ekranga kirsin"
  if (bare) {
    return (
      <div className="flex min-h-dvh flex-col">
        <main className={cn("flex min-w-0 flex-1 flex-col", enter)}>
          {children}
        </main>
        {extras}
        <FeedbackAnchor />
      </div>
    );
  }

  // kirgan foydalanuvchi, kompyuter (lg+): chap yon menyu (2026-11); yuqori paneldagi bo'lim havolalari o'shanda yashiriladi
  // kirgan foydalanuvchi, kompyuter (lg+): ekran bo'yi to'q ko'k yon menyu, yuqori panel yo'q ("SAT MASTER" uslubi, 2026-11)
  const side = !!chrome?.top.user && !hideNav;
  // <ViewTransition> sahifaning eng tashqi DOM tugunidan oldin turishi shart: kirish/chiqish animatsiyasi faqat shunda ishlaydi
  // (ichkaridagi <main> atrofida — yo'q: ustidagi <div> ham yangi qo'yiladi). Panel va menyu nomlangan — ular surilmaydi.
  // overflow-x-clip (telefon): barmoq bilan o'ngga surilganda <main> ekrandan chiqadi — kesilmasa, telefon brauzeri sahifani
  // kengroq deb hisoblab ko'rinish maydoni o'lchamini o'zgartiradi va surilish animatsiyasi bekor bo'ladi ("Viewport size changed").
  // clip — aylantirish konteyneri emas: yuqori panelning sticky holati buzilmaydi
  return (
    <ViewTransition enter={TAB_SLIDE} exit={TAB_SLIDE} default="none">
      <div className={cn("flex min-h-dvh flex-col max-md:overflow-x-clip", side && "lg:pl-64")}>
        {chrome ? <TopBar {...chrome.top} side={side} back={!hideNav} /> : null}
        {side && chrome ? (
          <SideNav
            mode={chrome.top.mode}
            counts={chrome.top.counts}
            user={chrome.top.user}
            social={chrome.social}
          />
        ) : null}
        {/* pastki qism bo'lsa — pastki menyu uchun joy o'sha yerda (aks holda kontent ostida) */}
        {/* kompyuterda sahifa tepasida kichik "‹ Orqaga" (telefonda — yuqori panelda); bosh sahifada yo'q; menyusiz ustalarda —
          pastki katta "Orqaga" tugmasi bor. <main> dan tashqarida: navigatsiya, sahifa mazmuni emas */}
        {hideNav ? null : <GlobalBack />}
        <main
          ref={mainRef}
          className={cn(
            "min-w-0 flex-1",
            hideNav || footer ? "" : "page-with-tabbar md:pb-8",
            side && "lg:pt-2",
            enter,
          )}
        >
          {/* cookie eslatmasi — oqimda, kontent tepasida: hech bir tugmani to'smaydi (ega, 2026-11-30) */}
          {skeleton ? null : <CookieNotice />}
          {children}
        </main>
        {footer}
        {chrome && !hideNav ? (
          <BottomNav
            role={chrome.top.role}
            mode={chrome.top.mode}
            counts={chrome.top.counts}
          />
        ) : null}
        {extras}
        {/* «Fikr» — taklif va shikoyat, har sahifada (ega, 2026-12-02). Tugmaning o'zi ildizda (providers) — sahifa va skelet
          almashganda o'chib-yonmaydi; bu yerda faqat "shu sahifada chiqsin" belgisi */}
        <FeedbackAnchor />
      </div>
    </ViewTransition>
  );
}

/** loading.tsx uchun: oxirgi sahifaning qobig'i ichida skelet (qobiq bo'lmasa — avvalgidek faqat skelet) */
export function LoadingShell({
  children,
  hideNav = false,
  bare = false,
}: {
  children: ReactNode;
  hideNav?: boolean;
  bare?: boolean;
}) {
  const chrome = useSyncExternalStore(
    subscribe,
    () => remembered,
    () => null,
  );
  return (
    <AppFrame chrome={chrome} hideNav={hideNav} bare={bare} skeleton>
      {children}
    </AppFrame>
  );
}
