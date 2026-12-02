"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { MessageSquareText } from "lucide-react";
import { useT } from "@/lib/i18n/client";

const loadSheet = () => import("./feedback-sheet");
// oyna (Radix, forma, server amali) — alohida bo'lak: sahifa ishga tushishini (hydration) kechiktirmaydi
const FeedbackSheet = dynamic(loadSheet, { ssr: false });

/**
 * «Fikr» — har sahifada o'ng chetda kichik tilcha (ega, 2026-12-02: "taklif va shikoyat uchun oyna bo'lsin, har bitta
 * oynada"; joyi — C varianti: tugmalar va matnni to'smaydi). Bosilsa — pastdan oyna (feedback-sheet).
 * Tilchaning o'zi yengil; oyna bo'lagi sahifa tinchiganda oldindan yuklanadi, bosilganda esa darhol.
 */
export function FeedbackTab() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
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
        // bosish maydoni 44 px (a11y), ko'rinadigan tilcha — 36 px: chap 8 px shaffof
        className="press group fixed right-0 top-[58%] z-30 flex w-11 justify-end print:hidden"
      >
        <span className="flex w-9 flex-col items-center gap-1.5 rounded-l-xl bg-primary py-3 text-primary-foreground shadow-md transition-colors group-hover:bg-primary-hover">
          <MessageSquareText className="size-[18px]" aria-hidden />
          <span className="text-xs font-bold leading-none tracking-wide [writing-mode:vertical-rl] rotate-180">{t("common.feedback.tab")}</span>
        </span>
      </button>
      {mounted ? <FeedbackSheet open={open} onOpenChange={setOpen} returnFocus={button} /> : null}
    </>
  );
}
