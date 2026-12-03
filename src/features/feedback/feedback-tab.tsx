"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { MessageSquareText } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { noteError, registerFeedbackOpener } from "@/lib/feedback-bus";
import type { SheetPreset } from "./feedback-sheet";

const loadSheet = () => import("./feedback-sheet");
// oyna (Radix, forma, server amali) — alohida bo'lak: sahifa ishga tushishini (hydration) kechiktirmaydi
const FeedbackSheet = dynamic(loadSheet, { ssr: false });

/**
 * «Fikr» — har sahifada o'ng chetda kichik tilcha (ega, 2026-12-02: "taklif va shikoyat uchun oyna bo'lsin, har bitta
 * oynada"; joyi — C varianti: tugmalar va matnni to'smaydi). Bosilsa — pastdan oyna (feedback-sheet).
 * Tilchaning o'zi yengil; oyna bo'lagi sahifa tinchiganda oldindan yuklanadi, bosilganda esa darhol.
 * 0100: xato xabaridagi «Xabar berish» shu oynani xato matni bilan ochadi; sahifadagi skript xatolari eslab qolinadi.
 */
export function FeedbackTab() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [preset, setPreset] = useState<SheetPreset | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const preload = () => void loadSheet().catch(() => {});
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(preload, { timeout: 5000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(preload, 3000);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const off = registerFeedbackOpener((p) => {
      setPreset({ error: p.error, n: Date.now() });
      setMounted(true);
      setOpen(true);
    });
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
      off();
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return (
    <>
      <button
        ref={button}
        type="button"
        data-feedback-tab
        aria-label={t("common.feedback.title")}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={t("common.feedback.title")}
        onPointerEnter={() => void loadSheet().catch(() => {})}
        onClick={() => {
          setMounted(true);
          setOpen(true);
        }}
        // bosish maydoni 44 px (a11y). Ko'rinadigan tilcha: telefonda 22 px — sahifa chetidagi 16 px bo'shliqdan atigi 6 px
        // chiqadi va karta ichidagi yozuv/tugmalarni yopmaydi (2026-12-03: "21 soat oldin" yopilardi); kattaroq ekranda 36 px
        className="press group fixed right-0 top-[58%] z-30 flex w-11 justify-end print:hidden"
      >
        <span className="flex w-[22px] flex-col items-center gap-1 rounded-l-lg bg-primary py-2.5 text-primary-foreground shadow-md transition-colors group-hover:bg-primary-hover sm:w-9 sm:gap-1.5 sm:rounded-l-xl sm:py-3">
          <MessageSquareText className="size-3.5 sm:size-[18px]" aria-hidden />
          <span className="text-2xs font-bold leading-none tracking-wide [writing-mode:vertical-rl] rotate-180 sm:text-xs">{t("common.feedback.tab")}</span>
        </span>
      </button>
      {mounted ? <FeedbackSheet open={open} onOpenChange={setOpen} returnFocus={button} preset={preset} /> : null}
    </>
  );
}
