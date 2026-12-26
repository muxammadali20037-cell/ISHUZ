"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { MessageSquareText, Send } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { useTelegram } from "@/lib/telegram/provider";
import { telegramLinksInfo } from "@/features/telegram-channel/prompt-actions";
import { cn } from "@/lib/utils";
import { noteError, registerFeedbackOpener } from "@/lib/feedback-bus";
import { useFeedbackAllowed } from "./anchor";
import { bottomBarsHeight, interactiveTopUnder } from "./fab-position";
import type { SheetPreset } from "./feedback-sheet";

const loadSheet = () => import("./feedback-sheet");
// rasmiy Telegram kanal havolasi (SOCIAL_TELEGRAM_URL) — sahifada bir marta so'raladi
let channelLink: Promise<string | null> | null = null;
// oyna (Radix, forma, server amali) — alohida bo'lak: sahifa ishga tushishini (hydration) kechiktirmaydi
const FeedbackSheet = dynamic(loadSheet, { ssr: false });

/** pastga yopishgan panel (pastki menyu, "Bog'lanish", yozish maydoni) ustidan oraliq */
const GAP = 12;
const SIZE = 48;
/** ega surib qo'ygan joy (ekran o'lchamiga nisbatan, 0..1) — keyingi kirishda ham o'sha joyda */
const POS_KEY = "ib_fab_pos";
const MARGIN = 8;
/** shuncha px dan ko'p siljisa — surish (bosish emas) */
const DRAG_SLOP = 6;
type Pos = { fx: number; fy: number };
function readPos(): Pos | null {
  try {
    const v = JSON.parse(localStorage.getItem(POS_KEY) ?? "null") as Pos | null;
    return v && Number.isFinite(v.fx) && Number.isFinite(v.fy) ? { fx: Math.min(1, Math.max(0, v.fx)), fy: Math.min(1, Math.max(0, v.fy)) } : null;
  } catch {
    return null;
  }
}
function toPx(p: Pos): { left: number; top: number } {
  const vw = window.innerWidth, vh = window.innerHeight;
  return { left: MARGIN + p.fx * Math.max(0, vw - SIZE - 2 * MARGIN), top: MARGIN + p.fy * Math.max(0, vh - SIZE - 2 * MARGIN) };
}
function toFrac(left: number, top: number): Pos {
  const vw = window.innerWidth, vh = window.innerHeight;
  const fx = (left - MARGIN) / Math.max(1, vw - SIZE - 2 * MARGIN);
  const fy = (top - MARGIN) / Math.max(1, vh - SIZE - 2 * MARGIN);
  return { fx: Math.min(1, Math.max(0, fx)), fy: Math.min(1, Math.max(0, fy)) };
}

/**
 * Suhbat ekranlari (xabarlar, "Qidiruv" suhbati, Yordamchi) — o'z yozish maydoni va "Yuborish" tugmasi bor; dumaloq tugma
 * u yerda chiqmaydi (yuborish tugmasini yopardi). Xato xabaridagi «Xabar berish» u yerda ham ishlaydi.
 */
// /ustalar/elon — xizmat joylash oynalari: tugma «Qo'shish» va «Davom etish»ni to'sardi (2026-12-16)
const NO_FAB = [/^\/messages\/.+/, /^\/chat(\/|$)/, /^\/ai(\/|$)/, /^\/ustalar\/elon(\/|$)/];

/**
 * «Fikr» — pastki o'ng burchakda oq dumaloq tugma (ega, 2026-12-03, B varianti: "fikr degan tugma juda xunuk, siljishi
 * qattiq"). Ildizda turadi — sahifa almashganda o'chib-yonmaydi; faqat AppFrame'li sahifalarda (FeedbackAnchor).
 *  - pastga yopishgan panellar ustida turadi (sahifa o'zgarganda, o'lcham o'zgarganda, varaqlash to'xtaganda o'lchanadi);
 *  - pastga varaqlaganda yumshoq yashirinadi, tepaga qaytganda yana chiqadi; sahifa oxirida (pastki havolalar) — yashirin;
 *  - yozayotganda (klaviatura ochiq) ko'rinmaydi (globals.css);
 *  - bosilsa — pastdan oyna (feedback-sheet): taklif yoki shikoyat, «Joyini ko'rsatish»;
 *  - barmoq bilan surib istalgan joyga qo'yiladi va o'sha joyda turadi (ega, 2026-12-14: «suzib yursin, qayerga surib
 *    qo'ysa o'sha joyda tursin») — joyi telefonda eslab qolinadi (localStorage, ekran o'lchamiga nisbatan).
 * 0100: xato xabaridagi «Xabar berish» shu oynani xato matni bilan ochadi; sahifadagi skript xatolari eslab qolinadi.
 * Tugmaning o'zi — Telegram kanalga (ega, 2026-12-26: «o'ng tomon pastdagi shikoyat-taklif tugmasi o'rniga telegram ikonkasi
 * tursin, bossa telegram kanalga olib borsin»). Taklif/shikoyat — «Yordam» oynasida va xato xabarida qoladi. Kanal havolasi
 * sozlanmagan bo'lsa — avvalgidek taklif/shikoyat oynasi.
 */
export function FeedbackFab() {
  const { t } = useT();
  const { webApp } = useTelegram();
  const [channel, setChannel] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    channelLink ??= telegramLinksInfo()
      .then((v) => v.channel)
      .catch(() => null);
    void channelLink.then((c) => alive && setChannel(c));
    return () => {
      alive = false;
    };
  }, []);
  const allowed = useFeedbackAllowed();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [preset, setPreset] = useState<SheetPreset | null>(null);
  const [lift, setLift] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [shown, setShown] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  // surib qo'yilgan joy (null — odatiy: pastki o'ng burchak, panellar ustida); px — ekrandagi o'rni
  const posRef = useRef<Pos | null>(null);
  const [px, setPx] = useState<{ left: number; top: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number; moved: boolean; cur: { left: number; top: number } } | null>(null);
  const suppressClick = useRef(false);
  useEffect(() => {
    const place = () => {
      posRef.current ??= readPos();
      setPx(posRef.current ? toPx(posRef.current) : null);
    };
    const raf = requestAnimationFrame(place);
    window.addEventListener("resize", place);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", place);
    };
  }, []);

  // birinchi chiqishi — yumshoq (sakramasdan)
  useEffect(() => {
    if (!allowed) return;
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, [allowed]);

  // panellarsiz (lift = 0) holatdagi pastki oraliq (px) — CSS'dan (xavfsiz hudud bilan) bir marta o'qiladi
  const restBottom = useRef<number | null>(null);
  const measure = useCallback(() => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const right = vw >= 768 ? 24 : 16;
    const skip = (el: Element) => !!el.closest("[data-feedback-fab], [data-shot-skip]");
    let next = bottomBarsHeight(vw - right - SIZE / 2, skip);
    // sahifa varaqlanmasa — pastdagi tugma va maydonlar ham joyidan siljimaydi: ularni yopmaslik uchun ustiga chiqadi
    const el = button.current;
    if (el && document.documentElement.scrollHeight <= vh + 1) {
      if (restBottom.current === null && !el.style.bottom) restBottom.current = parseFloat(getComputedStyle(el).bottom) || 16;
      for (let i = 0; i < 3; i++) {
        const bottom = next > 0 ? next + GAP : (restBottom.current ?? 16);
        const top = interactiveTopUnder({ left: vw - right - SIZE, right: vw - right, top: vh - bottom - SIZE, bottom: vh - bottom }, skip);
        if (top === null) break;
        next = Math.max(next, Math.round(vh - top));
      }
    }
    setLift(next);
  }, []);

  // sahifa almashdi: ko'rinadi va qayta o'lchanadi (kontent oqim bilan keladi — bir necha marta)
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setHidden(false);
  }
  useEffect(() => {
    if (!allowed) return;
    const raf = requestAnimationFrame(measure);
    const timers = [300, 1000, 2500].map((ms) => window.setTimeout(measure, ms));
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
  }, [allowed, pathname, measure]);

  useEffect(() => {
    if (!allowed) return;
    let lastY = window.scrollY;
    let ticking = false;
    let settle = 0;
    const onScroll = () => {
      window.clearTimeout(settle);
      settle = window.setTimeout(measure, 160);
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const y = window.scrollY;
        // sahifa oxirida (pastki qism: havolalar, mualliflik) — yashirin, ularni yopmasin; tepaga qaytilsa yana chiqadi
        const atEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 40;
        if (y < 80) setHidden(false);
        else if (atEnd) setHidden(true);
        else if (Math.abs(y - lastY) > 6) setHidden(y > lastY);
        lastY = y;
      });
    };
    const ro = new ResizeObserver(() => measure());
    ro.observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(settle);
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
    };
  }, [allowed, measure]);

  // oyna yopilgach — yopilish animatsiyasidan keyin qayta o'lchanadi (animatsiya paytidagi o'lchov eskirib qolmasin)
  useEffect(() => {
    if (open || !allowed) return;
    const id = window.setTimeout(measure, 350);
    return () => window.clearTimeout(id);
  }, [open, allowed, measure]);

  // oyna bo'lagini oldindan yuklash — sahifa tinchiganda: varaqlash paytida emas (yuklangan kodni ishga tushirish asosiy
  // oqimni ~0.1 s band qiladi — o'sha payt varaqlansa, sakrash seziladi)
  useEffect(() => {
    let lastScroll = 0;
    let timer = 0;
    const onScroll = () => {
      lastScroll = Date.now();
    };
    const preload = () => void loadSheet().catch(() => {});
    const attempt = () => {
      if (Date.now() - lastScroll < 1500) {
        timer = window.setTimeout(attempt, 1500);
        return;
      }
      const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
      if (w.requestIdleCallback) w.requestIdleCallback(preload, { timeout: 3000 });
      else preload();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    timer = window.setTimeout(attempt, 4000);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!allowed) return;
    return registerFeedbackOpener((p) => {
      setPreset({ error: p.error, n: Date.now() });
      setMounted(true);
      setOpen(true);
    });
  }, [allowed]);

  useEffect(() => {
    // sahifa skriptidagi xatolar (faqat o'z saytimiznikilar; kengaytmalar va brauzer shovqini emas)
    const onError = (e: ErrorEvent) => {
      if (e.filename && !e.filename.startsWith(window.location.origin)) return;
      if (/ResizeObserver loop/i.test(e.message)) return;
      noteError("js", e.message || "error");
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e.reason as unknown;
      const m = r instanceof Error ? r.message : typeof r === "string" ? r : "";
      if (!m || /^NEXT_|AbortError|aborted/i.test(m)) return;
      noteError("js", m);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  const sheet = mounted ? <FeedbackSheet open={open} onOpenChange={setOpen} returnFocus={button} preset={preset} /> : null;
  if (!allowed || NO_FAB.some((re) => re.test(pathname))) return open || mounted ? sheet : null;
  const visible = shown && !hidden;
  return (
    <>
      <button
        ref={button}
        type="button"
        data-feedback-tab
        data-feedback-fab
        data-fab-channel={channel ? "" : undefined}
        data-track={channel ? "social_open" : undefined}
        data-track-to={channel ? "fab_channel" : undefined}
        aria-label={channel ? t("easy.publish.tg_channel") : t("common.feedback.title")}
        aria-haspopup={channel ? undefined : "dialog"}
        aria-expanded={channel ? undefined : open}
        title={channel ? t("easy.publish.tg_channel") : t("common.feedback.title")}
        onPointerEnter={() => {
          if (!channel) void loadSheet().catch(() => {});
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const r = e.currentTarget.getBoundingClientRect();
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, left: r.left, top: r.top, moved: false, cur: { left: r.left, top: r.top } };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const dx = e.clientX - d.x, dy = e.clientY - d.y;
          if (!d.moved) {
            if (Math.hypot(dx, dy) < DRAG_SLOP) return;
            d.moved = true;
            setDragging(true);
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          const vw = window.innerWidth, vh = window.innerHeight;
          const left = Math.min(vw - SIZE - MARGIN, Math.max(MARGIN, d.left + dx));
          const top = Math.min(vh - SIZE - MARGIN, Math.max(MARGIN, d.top + dy));
          d.cur = { left, top };
          setPx(d.cur);
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (!d || !d.moved) return;
          setDragging(false);
          suppressClick.current = true;
          // surish paytida tugma kattalashgan (scale) — joy o'lchami emas, qo'yilgan joyning o'zi saqlanadi
          const next = toFrac(d.cur.left, d.cur.top);
          posRef.current = next;
          setPx(toPx(next));
          try {
            localStorage.setItem(POS_KEY, JSON.stringify(next));
          } catch {
            /* xususiy rejim — joy faqat shu safar */
          }
        }}
        onPointerCancel={() => {
          drag.current = null;
          setDragging(false);
          setPx(posRef.current ? toPx(posRef.current) : null);
        }}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          if (channel) {
            // Telegram ichida (Mini App) — Telegram'ning o'zida; aks holda yangi oynada
            if (webApp?.openTelegramLink) webApp.openTelegramLink(channel);
            else window.open(channel, "_blank", "noopener,noreferrer");
            return;
          }
          setMounted(true);
          setOpen(true);
        }}
        style={px ? { left: `${px.left}px`, top: `${px.top}px`, right: "auto", bottom: "auto" } : lift > 0 ? { bottom: `${lift + GAP}px` } : undefined}
        className={cn(
          "fixed right-4 z-30 flex size-12 items-center justify-center rounded-full border shadow-lg print:hidden md:right-6",
          channel ? "border-transparent bg-(--telegram) text-white" : "border-border bg-card text-primary-ink",
          // surilayotganda — barmoqqa kechikishsiz ergashadi; sahifa varaqlanmaydi (touch-none)
          dragging
            ? "scale-110 cursor-grabbing transition-none"
            : cn(
                "transition-[translate,opacity,bottom,scale,background-color,filter] duration-200 ease-out active:scale-95 motion-reduce:transition-none",
                channel ? "hover:brightness-110" : "hover:bg-secondary",
              ),
          "touch-none select-none",
          px || lift > 0 ? null : "bottom-[calc(16px+var(--safe-bottom))] md:bottom-6",
          visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0",
        )}
      >
        {channel ? <Send className="size-5 -translate-x-px translate-y-px" aria-hidden /> : <MessageSquareText className="size-5" aria-hidden />}
      </button>
      {sheet}
    </>
  );
}
