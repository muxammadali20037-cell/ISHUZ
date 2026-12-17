"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { DictationPanel, MicButton } from "@/features/voice/voice-button";
import { useDictation } from "@/features/voice/use-dictation";

/**
 * «Qanday xizmat kerak?» — katta qidiruv maydoni (ega, 2026-12-17: master prompt): muammoni oddiy so'z bilan yozadi yoki
 * aytadi ("Kranimdan suv oqyapti"), «Qidirish» — /ustalar/qidiruv?q=… (JS'siz ham ishlaydi: oddiy GET forma).
 * Ovoz — "Ovoz bilan aytish" (gapirayotganda matn ko'rinadi), ↑ — darhol qidiradi.
 */
export function ServiceSearchBox({ initial = "", autoFocus = false, size = "lg" }: { initial?: string; autoFocus?: boolean; size?: "lg" | "md" }) {
  const { t } = useT();
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const dictation = useDictation({ onAutoStop: (v) => setQ(v.slice(0, 80)) });
  const go = (text: string) => {
    const v = text.replace(/\s+/g, " ").trim().slice(0, 80);
    if (v) router.push(`/ustalar/qidiruv?q=${encodeURIComponent(v)}`);
  };
  const big = size === "lg";
  return (
    <form
      action="/ustalar/qidiruv"
      method="get"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(q);
      }}
      className="space-y-2"
      data-service-search
    >
      <label htmlFor="service-q" className="sr-only">
        {t("masters.catalog.hero_title")}
      </label>
      {dictation.phase !== "idle" ? (
        <DictationPanel
          dictation={dictation}
          attr="services"
          onStop={(v) => setQ(v.slice(0, 80))}
          onSend={(v) => {
            setQ(v.slice(0, 80));
            go(v);
          }}
        />
      ) : null}
      <div
        className={cn(
          "flex items-stretch gap-1 rounded-2xl border border-border bg-card p-1.5 shadow-sm transition-colors focus-within:border-primary",
          dictation.phase !== "idle" && "hidden",
        )}
      >
        <div className="relative flex min-w-0 flex-1 items-center">
          <Search className="pointer-events-none absolute left-2.5 size-5 text-muted-foreground" aria-hidden />
          {/* uzun misol telefonda ikki qatorga o'tadi (kesilmaydi); Enter — qidiradi */}
          <textarea
            id="service-q"
            name="q"
            rows={2}
            enterKeyHint="search"
            maxLength={80}
            autoComplete="off"
            autoFocus={autoFocus}
            value={q}
            onChange={(e) => setQ(e.target.value.replace(/\n/g, " "))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                go(q);
              }
            }}
            placeholder={t("masters.catalog.placeholder")}
            className={cn(
              "block w-full min-w-0 resize-none rounded-xl bg-transparent py-1 pl-10 pr-1 text-base leading-6 text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary/40",
              big ? "h-14 sm:h-12 sm:py-3" : "h-14 sm:h-11 sm:py-2.5",
            )}
            data-service-q
          />
        </div>
        {!q.trim() ? <MicButton dictation={dictation} attr="services" className={cn("self-center", big && "size-12")} /> : null}
        <button
          type="submit"
          aria-label={t("masters.search")}
          className={cn(
            "press grid shrink-0 place-items-center self-center rounded-xl bg-primary text-base font-bold text-primary-foreground hover:bg-primary-hover sm:px-4",
            big ? "size-12 sm:w-auto" : "size-11 sm:w-auto",
          )}
          data-service-submit
        >
          <Search className="size-5 sm:hidden" aria-hidden />
          <span className="hidden sm:inline">{t("masters.search")}</span>
        </button>
      </div>
    </form>
  );
}
