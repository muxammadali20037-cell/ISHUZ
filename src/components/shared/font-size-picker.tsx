"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { FONT_SIZE_COOKIE, FONT_SIZES, fontSizeAttr, type FontSize } from "@/lib/font-size";

/** namunadagi «Aa» qaysi kattalikda chiziladi (tanlovning o'zi ko'rinib tursin) */
const SAMPLE: Record<FontSize, string> = { s: "text-base", m: "text-xl", l: "text-2xl", xl: "text-3xl" };

function apply(size: FontSize) {
  const attr = fontSizeAttr(size);
  if (attr) document.documentElement.dataset.fs = attr;
  else delete document.documentElement.dataset.fs;
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${FONT_SIZE_COOKIE}=${size}; path=/; max-age=31536000; samesite=lax${secure}`;
}

/**
 * «Harflar kattaligi»: Kichik · Oddiy · Katta · Juda katta (ega namunasi, 2026-12-19). Bosilishi bilan butun sayt kattalashadi
 * (sahifa qayta yuklanmaydi); tanlov shu qurilmada eslab qolinadi.
 */
export function FontSizePicker({ initial, className }: { initial: FontSize; className?: string }) {
  const { t } = useT();
  const [size, setSize] = useState<FontSize>(initial);
  return (
    <div role="radiogroup" aria-label={t("common.font_size.title")} className={cn("grid gap-2", className)} data-font-size-picker>
      {FONT_SIZES.map((v) => {
        const on = v === size;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              setSize(v);
              apply(v);
            }}
            className={cn(
              "press relative flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 py-2 text-left",
              on ? "border-primary bg-primary-soft text-primary-ink" : "border-border bg-card text-foreground hover:border-primary/40",
            )}
            data-font-size={v}
          >
            <span className={cn("w-14 shrink-0 text-center font-extrabold leading-none", SAMPLE[v])} aria-hidden>
              Aa
            </span>
            <span className="min-w-0 flex-1 text-lg font-bold leading-tight">{t(`common.font_size.${v}`)}</span>
            {on ? <Check className="size-6 shrink-0" strokeWidth={3} aria-hidden /> : null}
          </button>
        );
      })}
    </div>
  );
}
