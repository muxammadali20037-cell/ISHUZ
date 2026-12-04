"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Play } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { INTRO_COOKIE, INTRO_DONE_EVENT } from "../intro";

/** video uzunligi (soniya) — tugmadagi "· 0:29" va o'ynatkich */
export const TOTAL = 29;

/** ovoz fayllari (public/): faqat tayyorlangan tillar — boshqalarda faqat yozuv bilan (kirill o'zbekcha — o'zbekcha ovoz) */
const VOICE: Partial<Record<string, string>> = { uz: "/audio/intro-uz.mp3" };

/*
 * O'ynatkich (sahnalar, ovoz, boshqaruv — ~9 KB) faqat ochilganda yuklanadi (2026-12-03, tezlik); yuklanguncha — o'sha
 * o'lchamdagi to'q oyna (data-intro: tugmalar bilan tanishuv kutib turadi).
 */
const IntroPlayer = dynamic(() => import("./intro-player"), {
  ssr: false,
  loading: () => <section className="h-[17rem] w-full rounded-xl border border-navy-line bg-navy shadow-md sm:h-[19.5rem]" aria-busy data-intro data-intro-phase="loading" />,
});

function remember() {
  document.cookie = `${INTRO_COOKIE}=1; path=/; max-age=31536000; samesite=lax`;
  // tugmalar bilan tanishuv (app-tour) — endi boshlanadi
  window.dispatchEvent(new Event(INTRO_DONE_EVENT));
}

/**
 * Chat tepasidagi qisqa video-tushuntirish (o'ynatkich — intro-player.tsx).
 * `collapsed` — birinchi marta ham yig'ilgan holda (kichik "▶ Qanday ishlaydi?" tugmasi): ega, 2026-11-30 — telefonda katta
 * oyna birinchi ekranni egallab, qidiruvni pastga surib qo'yardi. Hali ko'rilmagan bo'lsa tugmada `data-intro-pending`:
 * tugmalar bilan tanishuv (app-tour) video ko'rilmaguncha boshlanmaydi.
 */
export function ChatIntro({ seen, collapsed = false, className }: { seen: boolean; collapsed?: boolean; className?: string }) {
  const { t, locale } = useT();
  const voice = VOICE[locale === "oz" ? "uz" : locale];
  const [open, setOpen] = useState(!seen && !collapsed);
  const [done, setDone] = useState(seen);

  if (open) {
    return (
      <IntroPlayer
        voice={voice}
        onFinish={() => {
          setDone(true);
          remember();
        }}
        onClose={() => {
          setOpen(false);
          setDone(true);
          remember();
        }}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className={cn("press mx-auto flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-bold text-foreground shadow-sm hover:border-primary/50", className)}
      data-intro-open
      data-intro-pending={done ? undefined : ""}
    >
      <span className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Play className="size-3.5" aria-hidden />
      </span>
      {t("easy.intro.how")} <span className="font-semibold text-muted-foreground">· 0:{TOTAL}</span>
    </button>
  );
}
