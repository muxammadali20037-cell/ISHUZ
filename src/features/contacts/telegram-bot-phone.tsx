"use client";

import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { getMyPhone, telegramPhoneLink } from "./actions";

const POLL_MS = 3000;
const POLL_LIMIT = 100; // ~5 daqiqa

/**
 * Brauzerda telefonni tasdiqlash — Telegram bot orqali (SMS provayder yo'q; ega, 2026-11-30).
 * Tugma botni ochadi (bir martalik bog'lash havolasi): bot hisobni tasdiqlatadi va «📱 Raqamni yuborish» so'raydi,
 * webhook Telegram tasdiqlagan raqamni profilga yozadi; bu komponent raqam paydo bo'lguncha kutadi va o'zi davom etadi.
 * Telegram ilovasi ichida — `TelegramPhoneShare` (bitta tugma, bot ochilmaydi).
 */
export function TelegramBotPhone({ onShared, className }: { onShared: (phone: string) => void; className?: string }) {
  const { t } = useT();
  const [state, setState] = useState<"idle" | "opening" | "waiting" | "failed">("idle");
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const tries = useRef(0);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const poll = async () => {
    const phone = await getMyPhone().catch(() => null);
    if (phone) {
      setState("idle");
      onShared(phone);
      return;
    }
    if (++tries.current < POLL_LIMIT) timer.current = window.setTimeout(poll, POLL_MS);
    else setState("failed");
  };

  const open = async () => {
    setError(null);
    setState("opening");
    // brauzer yangi oynani bloklamasin: oyna bosish paytida ochiladi, manzil keyin beriladi
    const win = window.open("", "_blank");
    const res = await telegramPhoneLink().catch(() => null);
    const url = res?.ok ? res.data?.url : undefined;
    if (!url) {
      win?.close();
      setState("idle");
      setError(res && !res.ok && res.error === "rate_limited" ? t("contacts.share.bot_rate_limited") : t("contacts.share.bot_failed"));
      return;
    }
    if (win) win.location.href = url;
    else window.location.href = url;
    tries.current = 0;
    setState("waiting");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(poll, POLL_MS);
  };

  const check = () => {
    if (timer.current) window.clearTimeout(timer.current);
    tries.current = 0;
    setState("waiting");
    void poll();
  };

  return (
    <div className={className} data-phone-via-bot>
      <Button type="button" size="lg" className="h-14 w-full text-base" onClick={open} loading={state === "opening"}>
        <Send className="size-5" /> {t("contacts.share.bot_button")}
      </Button>
      {state === "waiting" || state === "failed" ? (
        <div className="mt-3 space-y-2 rounded-xl border border-border bg-secondary/40 p-3 text-sm" role="status" aria-live="polite">
          <p className="font-semibold">{t("contacts.share.bot_wait_title")}</p>
          <p className="text-muted-foreground">{state === "failed" ? t("contacts.share.bot_not_yet") : t("contacts.share.bot_wait")}</p>
          <Button type="button" variant="secondary" className="w-full" onClick={check} data-phone-via-bot-check>
            {t("contacts.share.bot_check")}
          </Button>
        </div>
      ) : (
        <p className="mt-2 text-center text-xs text-muted-foreground">{t("contacts.share.bot_hint")}</p>
      )}
      {error ? (
        <p className="mt-2 text-center text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
