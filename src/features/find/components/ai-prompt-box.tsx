"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type RefObject } from "react";
import { SendHorizontal, Square } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { MESSAGE_MAX_CHARS } from "@/features/assistant/types";
import type { FinderMode } from "../ai-chat-model";
import { DictationPanel, MicButton } from "@/features/voice/voice-button";
import { useDictation } from "@/features/voice/use-dictation";

const noopSubscribe = () => () => {};

/**
 * Yozish maydoni. Asosiy tugma holatga qarab almashadi (messenjerlardagi kabi):
 *  - maydon bo'sh → MIKROFON ham (2026-12-16, ega: "gapirsa matnga tushunib yo'naltirib bersin, 3 tilda"): aytilgan gap
 *    matnga aylanib o'zi yuboriladi (suhbatda "Siz: …" bo'lib ko'rinadi); tinglayotganda — qizil "To'xtatish";
 *  - matn bor → "Yuborish"; javob kelayotganda → "Javobni to'xtatish".
 * Mikrofon faqat tugma bosilganda va brauzer ruxsati bilan ishlaydi; ovoz saqlanmaydi.
 */
/** Yozish maydoni nimaga yuboradi: oddiy qidiruv (useAiChat) yoki asosiy ekrandagi chat (start-chat/guided) */
export interface PromptTarget {
  ask: (text: string) => boolean;
  pending: boolean;
  stop: () => void;
  mode: FinderMode;
}

export function AiPromptBox({
  chat,
  id = "ai-finder-text",
  autoFocus = false,
  inputRef,
  note = true,
  placeholder,
  action,
  inputMode,
  ready = true,
}: {
  chat: PromptTarget;
  id?: string;
  autoFocus?: boolean;
  inputRef?: RefObject<HTMLTextAreaElement | null>;
  /** pastdagi kichik izoh ("Faqat bazadagi haqiqiy e'lonlar…") — asosiy chatda yo'q (ortiqcha matn) */
  note?: boolean;
  /** maydon ichidagi ko'rsatma (bo'lmasa — rejimga qarab) */
  placeholder?: string;
  /** sekin telefon: skriptlar yuklanmasdan yuborilsa — matn shu manzilga ?q=… bilan oddiy forma bo'lib boradi (boshi berk yo'q) */
  action?: string;
  /** telefon raqami so'ralganda — raqamli klaviatura */
  inputMode?: "text" | "tel" | "numeric";
  /**
   * suhbat boshlanib bo'ldimi. Yo'q bo'lsa (sahifa server chizgan birinchi qadam bilan ochilgan, skriptlar endi ulanmoqda) —
   * yuborilgan matn kutib turadi va suhbat boshlangach o'zi ketadi: aks holda u qidiruv bo'lib ketib, e'lon/qidiruv oqimi
   * boshlanmay qolardi (CI'da sekin mashinada ushlangan poyga, 2026-12-13)
   */
  ready?: boolean;
}) {
  const { t } = useT();
  const [text, setText] = useState("");
  /** ovoz bilan aytish — gapirayotganda so'zlar shu zahoti ko'rinadi (DictationPanel) */
  const dictation = useDictation({ onAutoStop: (v) => setText(v.slice(0, MESSAGE_MAX_CHARS)) });
  const ownRef = useRef<HTMLTextAreaElement>(null);
  const ref = inputRef ?? ownRef;
  // sahifa skriptlari yuklandi (testlar va sekin telefon: shundan keyin yozish maydoni ishlaydi)
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);

  // maydon matn bilan birga 4 qatorgacha o'sadi
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [text, ref]);

  const queued = useRef<string | null>(null);
  const send = (value = text) => {
    if (!ready) {
      if (value.trim()) queued.current = value;
      return;
    }
    if (chat.ask(value)) {
      setText("");
      // telefonda yuborilgach klaviatura yopiladi — javob va tanlov tugmalari to'liq ko'rinadi (keyingi bosish ham bir marta)
      if (typeof window !== "undefined" && window.matchMedia?.("(hover: none) and (pointer: coarse)").matches) ref.current?.blur();
    } else if (!value.trim()) ref.current?.focus();
  };

  // suhbat boshlandi — kutib turgan matn o'zi yuboriladi (foydalanuvchi qayta bosmaydi)
  useEffect(() => {
    if (!ready || queued.current === null) return;
    const v = queued.current;
    queued.current = null;
    if (chat.ask(v)) setText("");
  }, [ready, chat]);

  /**
   * Ega (2026-12-12): "yuborish tugmasini 2 marta bosyapman — Claude'dagidek 1 marta bossa ketsin". Sabab: telefonda tugma
   * bosilishi bilan yozish maydoni fokusni yo'qotardi → klaviatura yopilib, pastki menyu qaytib chiqardi → yozish qutisi
   * (tugma bilan) yuqoriga sakrardi va barmoq qo'yilgan joyda tugma qolmasdi — bosish yo'qolardi. Fokus bosish paytida
   * maydonda qoladi (sakrash yo'q), yuborilgach o'zimiz yopamiz.
   */
  const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault();

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  // ChatGPT kabi: dumaloq tugma; matn yo'q paytda — xira (bosib bo'ladi, bo'sh bo'lsa maydonga fokus qaytadi)
  const round = "press relative flex size-11 shrink-0 items-center justify-center rounded-full";
  const empty = !text.trim();

  return (
    <form
      action={action}
      method={action ? "get" : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      className="space-y-1.5"
      data-state={chat.pending ? "processing" : "idle"}
      data-hydrated={hydrated && ready ? "" : undefined}
    >
      {/* ega (2026-12-12, namuna): mayin — oq yumaloq qobiq, yumshoq soya; yuborish — ko'k doira, qog'oz samolyot */}
      {/* gapirayotganda — so'zlar shu zahoti (✕ / to'lqin / ■ / ↑); ■ — matn maydonga, ↑ — darhol yuboriladi */}
      {dictation.phase !== "idle" ? (
        <DictationPanel
          dictation={dictation}
          attr="chat"
          onStop={(v) => {
            setText(v.slice(0, MESSAGE_MAX_CHARS));
            ref.current?.focus();
          }}
          onSend={(v) => send(v)}
        />
      ) : null}
      <div
        className={cn(
          "flex items-end gap-1.5 rounded-2xl bg-card p-1.5 shadow-md ring-1 ring-border/70 transition-shadow focus-within:ring-2 focus-within:ring-ring/40",
          dictation.phase !== "idle" && "hidden",
        )}
      >
        <label htmlFor={id} className="sr-only">
          {t("easy.finder.label")}
        </label>
        <textarea
          ref={ref}
          id={id}
          name={action ? "q" : undefined}
          rows={1}
          value={text}
          autoFocus={autoFocus}
          onChange={(e) => setText(e.target.value.slice(0, MESSAGE_MAX_CHARS))}
          onKeyDown={onKeyDown}
          maxLength={MESSAGE_MAX_CHARS}
          enterKeyHint="send"
          inputMode={inputMode}
          placeholder={placeholder ?? (chat.mode === "workers" ? t("easy.finder.composer_placeholder_workers") : t("easy.finder.composer_placeholder_jobs"))}
          // fokus halqasi butun yozish qutisida (focus-within) — ichidagi maydonda ikkinchi halqa chizilmaydi
          className="min-h-11 min-w-0 flex-1 resize-none overflow-hidden bg-transparent px-2.5 py-2.5 text-base leading-6 text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        {/* ovoz bilan: maydon bo'sh paytda (yozilgan matn bo'lsa — faqat "Yuborish") */}
        {empty && !chat.pending ? (
          <MicButton dictation={dictation} attr="chat" disabled={!ready} />
        ) : null}
        {/* har holatning o'z tugmasi (key): "To'xtatish" bosilganda o'sha tugma "Yuborish"ga aylanib qolmasin */}
        {chat.pending ? (
          <button key="stop" type="button" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={chat.stop} aria-label={t("easy.finder.stop_answer")} className={cn(round, "border border-border bg-card text-foreground hover:bg-secondary")}>
            <Square className="size-4 fill-current" aria-hidden />
          </button>
        ) : (
          <button key="send" type="submit" onPointerDown={keepFocus} onMouseDown={keepFocus} aria-label={t("easy.finder.submit")} className={cn(round, empty ? "bg-primary-soft text-primary-ink" : "bg-primary text-primary-foreground shadow-glow hover:bg-primary-hover")}>
            {/* ega (2026-11-22): "jo'natish belgisi … qimirlab" — belgi yengil turtiladi; 2026-12-12 — qog'oz samolyot */}
            <SendHorizontal className="send-nudge size-5" aria-hidden />
          </button>
        )}
      </div>
      {note ? <p className="min-h-5 px-1 text-xs text-muted-foreground">{t("easy.finder.disclaimer")}</p> : null}
    </form>
  );
}
