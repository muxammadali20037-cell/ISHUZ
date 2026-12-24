"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Globe } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { LOCALES, LOCALE_LABELS, LOCALE_NAMES, type Locale } from "@/lib/i18n/config";
import { setLocale } from "@/features/auth/actions";
import { cn } from "@/lib/utils";

/** UZ | RU almashtirgich. Tanlov cookie + profilda saqlanadi. */
export function LanguageSwitcher({ className, size = "sm" }: { className?: string; size?: "sm" | "md" }) {
  const { locale } = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const change = (next: Locale) => {
    if (next === locale) return;
    startTransition(async () => {
      // tarmoq uzilsa — sahifa xato ekraniga tushmaydi, til o'zgarmay qoladi (qayta bosish mumkin)
      await setLocale(next).catch(() => undefined);
      router.refresh();
    });
  };

  return (
    <div className={cn("inline-flex rounded-lg bg-secondary p-0.5", pending && "opacity-60", className)} role="group" aria-label="Language">
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => change(l)}
          className={cn(
            "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md font-semibold transition-colors",
            size === "sm" ? "px-2.5 text-sm" : "px-3.5 text-sm",
            l === locale ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
          aria-pressed={l === locale}
        >
          {LOCALE_LABELS[l]}
        </button>
      ))}
    </div>
  );
}


/** Ixcham til tanlagich (telefonda ham sig'adi): globus + qisqa nom, ochilganda to'liq nomlar */
/**
 * `compact` (tepadagi panel, ega 2026-12-24: Telegram va «Yordam» qo'shilgach joy tor): telefonda — boshqa tugmalar kabi dumaloq
 * «UZ», globus va ⌄ siz; kompyuterda — odatdagidek.
 */
export function LanguageSelect({ className, tone = "light", compact = false }: { className?: string; tone?: "light" | "dark"; compact?: boolean }) {
  const { locale } = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLSelectElement>(null);
  const apply = (next: Locale) =>
    startTransition(async () => {
      // tarmoq uzilsa — xato ekrani emas, til o'zgarmay qoladi
      await setLocale(next).catch(() => undefined);
      router.refresh();
    });
  // sahifa to'liq yuklanmasdan (gidratsiyadan oldin) tanlangan til yo'qolmasin: sekin telefonda foydalanuvchi tanlab
  // ulgurgan bo'lsa, tanlov o'sha zahoti qo'llanadi (select boshqarilmaydi — React uni eski qiymatga qaytarmaydi)
  useEffect(() => {
    const picked = ref.current?.value as Locale | undefined;
    if (picked && picked !== locale && (LOCALES as readonly string[]).includes(picked)) apply(picked);
    // faqat birinchi chizilishda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // compact: o'rab turuvchi — span (ko'rinishi 36 px), bosish maydoni — ustidagi shaffof select, 46 px (-inset-1.5; chegara ichidan hisoblanadi)
  const Wrap = compact ? "span" : "label";
  return (
    <Wrap
      data-tour="lang"
      className={cn(
        "relative inline-flex items-center gap-1 rounded-full border pl-2 pr-1.5 text-sm font-semibold sm:pl-3 sm:pr-2.5",
        compact && "max-sm:size-9 max-sm:justify-center max-sm:bg-card max-sm:px-0 max-sm:shadow-sm max-sm:ring-1 max-sm:ring-border/60",
        // 5.0: matnli tugma (globus · "Ўз" · ⌄), chegarasiz
        tone === "dark" ? "h-11 border-navy-line bg-navy-foreground/5 text-navy-foreground hover:bg-navy-foreground/10" : "h-11 border-transparent text-foreground hover:bg-secondary",
        pending && "opacity-60",
        className,
      )}
    >
      <Globe className={cn("hidden size-4 min-[400px]:block", compact && "max-sm:hidden", tone === "dark" ? "text-navy-muted" : "text-foreground")} aria-hidden />
      <span aria-hidden className={tone === "dark" ? "flex-1" : undefined}>
        {LOCALE_LABELS[locale]}
      </span>
      <ChevronDown className={cn("size-4", compact && "max-sm:hidden", tone === "dark" ? "text-navy-muted/70" : "text-muted-foreground")} aria-hidden />
      <select
        ref={ref}
        key={locale}
        aria-label="Til · Тил · Язык · Language"
        defaultValue={locale}
        onChange={(e) => apply(e.target.value as Locale)}
        className={cn("absolute -inset-px cursor-pointer opacity-0", compact && "max-sm:-inset-1.5")}
      >
        {LOCALES.map((l) => (
          <option key={l} value={l} lang={l === "oz" ? "uz-Cyrl" : l}>
            {LOCALE_NAMES[l]}
          </option>
        ))}
      </select>
    </Wrap>
  );
}
