"use client";

import { Loader2, Mic, Square, ArrowUp, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import type { Dictation } from "./use-dictation";

/** "0:07" */
export function voiceClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Mikrofon tugmasi (bo'sh maydonda): bosilsa — aytish boshlanadi. Brauzer yoza olmasa — ko'rinmaydi */
export function MicButton({ dictation, attr, disabled = false, className }: { dictation: Dictation; attr: string; disabled?: boolean; className?: string }) {
  const { t } = useT();
  if (!dictation.supported) return null;
  return (
    <button
      type="button"
      onClick={() => void dictation.start()}
      disabled={disabled}
      aria-label={t("easy.voice.start")}
      className={cn("press grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-ink hover:bg-primary-soft/80 disabled:opacity-60", className)}
      data-voice={attr}
    >
      <Mic className="size-5" aria-hidden />
    </button>
  );
}

/**
 * Aytilayotgan gap — Claude ilovasidagidek (ega, 2026-12-16, video): tepada so'zlar shu zahoti yozilib boradi, pastda
 * ✕ (bekor), to'lqin chizig'i, ■ (to'xtatish — matn maydonda qoladi, tuzatsa bo'ladi), ↑ (darhol yuborish).
 */
export function DictationPanel({
  dictation,
  attr,
  onStop,
  onSend,
  className,
}: {
  dictation: Dictation;
  attr: string;
  /** ■: yakuniy matn — maydonga (o'zi tekshirib yuboradi) */
  onStop: (text: string) => void;
  /** ↑: yakuniy matn — darhol yuboriladi */
  onSend: (text: string) => void;
  className?: string;
}) {
  const { t } = useT();
  const { phase, text, levels, seconds } = dictation;
  const finishing = phase === "finishing";
  const round = "press grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-60";
  return (
    <div className={cn("space-y-2 rounded-2xl bg-card p-3 shadow-md ring-1 ring-border/70", className)} data-dictation={attr} data-dictation-phase={phase}>
      <p className="min-h-12 whitespace-pre-wrap px-1 text-base leading-6 text-foreground [overflow-wrap:anywhere]" aria-live="polite" data-dictation-text>
        {text || <span className="text-muted-foreground">{finishing ? t("easy.voice.busy") : t("easy.voice.speak")}</span>}
      </p>
      <div className="flex items-center gap-2">
        <button type="button" onClick={dictation.cancel} aria-label={t("easy.voice.cancel")} className={cn(round, "text-muted-foreground hover:bg-secondary")} data-dictation-cancel>
          <X className="size-5" aria-hidden />
        </button>
        {/* to'lqin: ovoz balandligi (jim bo'lsa — nuqtalar) */}
        <div className="flex h-8 min-w-0 flex-1 items-center justify-center gap-[3px] overflow-hidden" aria-hidden data-dictation-wave>
          {levels.map((l, i) => (
            <span key={i} className="w-[3px] shrink-0 rounded-full bg-foreground/70" style={{ height: `${Math.max(3, Math.round(l * 28))}px` }} />
          ))}
        </div>
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground" data-dictation-time>
          {voiceClock(seconds)}
        </span>
        <button
          type="button"
          disabled={finishing}
          onClick={() => void dictation.stop().then((v) => v && onStop(v))}
          aria-label={t("easy.voice.stop")}
          className={cn(round, "bg-secondary text-foreground hover:bg-secondary/80")}
          data-dictation-stop
        >
          <Square className="size-4 fill-current" aria-hidden />
        </button>
        <button
          type="button"
          disabled={finishing}
          onClick={() => void dictation.stop().then((v) => v && onSend(v))}
          aria-label={t("easy.voice.send")}
          className={cn(round, "bg-primary text-primary-foreground hover:bg-primary-hover")}
          data-dictation-send
        >
          {finishing ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ArrowUp className="size-5" strokeWidth={2.5} aria-hidden />}
        </button>
      </div>
    </div>
  );
}
