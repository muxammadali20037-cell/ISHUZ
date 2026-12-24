"use client";

import { useState } from "react";
import { LifeBuoy, MessageSquareText, Phone, Send } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { useTelegram } from "@/lib/telegram/provider";
import { Button } from "@/components/ui/button";
import { Dialog, Sheet } from "@/components/ui/dialog";
import { canOpenFeedback, openFeedback } from "@/lib/feedback-bus";
import { track } from "@/features/analytics/client";
import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";

/** +998774558045 → +998 77 455 80 45 */
export function supportPhoneLabel(p: string = BRAND.supportPhone): string {
  const m = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(p);
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : p;
}

/** t.me havolasi: Telegram Mini App ichida — Telegram'ning o'zida (yangi oyna emas), brauzerda — yangi oynada */
function useOpenTelegram() {
  const { webApp } = useTelegram();
  return (href: string) => {
    if (webApp?.openTelegramLink && /^https:\/\/t\.me\//.test(href))
      webApp.openTelegramLink(href);
    else window.open(href, "_blank", "noopener,noreferrer");
  };
}

/** Telegram belgisi (qog'oz samolyot doirada) — Telegram'ning tanish belgisi, brend rangi o'rniga asosiy rangimizda */
function TelegramGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
      fill="currentColor"
    >
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.64 6.8-1.64 7.73c-.12.55-.45.68-.91.42l-2.5-1.84-1.2 1.16c-.14.13-.25.24-.5.24l.18-2.55 4.63-4.18c.2-.18-.04-.28-.31-.1l-5.72 3.6-2.47-.77c-.54-.17-.55-.54.11-.8l9.64-3.72c.45-.16.84.11.69.81Z" />
    </svg>
  );
}

const BAR_BUTTON =
  "press tap-target relative inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-card shadow-sm ring-1 ring-border/60 hover:text-primary-ink sm:size-10";

/**
 * Yuqori paneldagi Telegram kanal tugmasi (ega, 2026-12-24: «ilovaga kirgan kishi Telegram kanalimizni ko'rib tursin, tepada»).
 * Havola — Vercel'dagi SOCIAL_TELEGRAM_URL (sozlanmagan bo'lsa tugma yo'q).
 */
export function TelegramChannelButton({
  href,
  className,
}: {
  href: string | null | undefined;
  className?: string;
}) {
  const { t } = useT();
  const open = useOpenTelegram();
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        e.preventDefault();
        track("social_open", { to: "telegram", where: "top_bar" });
        open(href);
      }}
      className={cn(BAR_BUTTON, "text-primary-ink", className)}
      aria-label={t("common.help.channel_aria")}
      data-bar-telegram
    >
      <TelegramGlyph className="size-6" />
    </a>
  );
}

/**
 * «Yordam» (ega, 2026-12-24: «yordam degan tugma tepada tursin, bossa mening nomerim chiqsin»): pastdan oyna — qo'llab-quvvatlash
 * raqami va «Qo'ng'iroq qilish», Telegram kanal, bot orqali e'lon berish, taklif yoki shikoyat.
 * `variant`: "bar" — yuqori panel (dumaloq belgi), "side" — kompyuterdagi yon menyu qatori.
 */
export function HelpButton({
  channel,
  bot,
  variant = "bar",
}: {
  channel?: string | null;
  bot?: string | null;
  variant?: "bar" | "side";
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  // oyna birinchi bosilgandagina quriladi — har sahifa almashganda panel yengil qoladi (responsiveness.spec)
  const [mounted, setMounted] = useState(false);
  const openTg = useOpenTelegram();
  const phone = BRAND.supportPhone;
  const botHref = bot
    ? `https://t.me/${bot.replace(/^@/, "")}?start=help`
    : null;
  const show = () => {
    track("help_open", { where: variant });
    setMounted(true);
    setOpen(true);
  };
  return (
    <>
      {variant === "bar" ? (
        <button
          type="button"
          onClick={show}
          className={cn(BAR_BUTTON, "gap-1 text-foreground")}
          aria-label={t("common.help.button")}
          data-bar-help
        >
          <LifeBuoy className="size-5" aria-hidden />
        </button>
      ) : (
        <button
          type="button"
          onClick={show}
          className="press flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
          data-side-help
        >
          <LifeBuoy className="size-4.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-left">
            {t("common.help.button")}
          </span>
        </button>
      )}
      {mounted ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <Sheet
            title={t("common.help.title")}
            description={t("common.help.desc")}
            data-help-sheet
          >
            <div className="grid gap-3 pb-2">
              <div className="rounded-2xl border border-border p-4 text-center">
                <p className="text-sm text-muted-foreground">
                  {t("common.help.phone_label")}
                </p>
                <a
                  href={`tel:${phone}`}
                  className="mt-1 block text-2xl font-extrabold tracking-tight text-foreground"
                  data-help-phone
                >
                  {supportPhoneLabel(phone)}
                </a>
                <Button
                  asChild
                  size="xl"
                  fullWidth
                  className="mt-3 h-14 text-lg"
                >
                  <a
                    href={`tel:${phone}`}
                    onClick={() => track("help_call", {})}
                    data-help-call
                  >
                    <Phone className="size-5" aria-hidden />{" "}
                    {t("common.help.call")}
                  </a>
                </Button>
              </div>
              {channel ? (
                <Button
                  type="button"
                  size="xl"
                  variant="outline"
                  fullWidth
                  className="h-14 text-lg"
                  onClick={() => {
                    track("social_open", { to: "telegram", where: "help" });
                    openTg(channel);
                  }}
                  data-help-channel
                >
                  <TelegramGlyph className="size-6 text-primary-ink" />{" "}
                  {t("common.help.channel")}
                </Button>
              ) : null}
              {botHref ? (
                <Button
                  type="button"
                  size="xl"
                  variant="outline"
                  fullWidth
                  className="h-14 text-lg"
                  onClick={() => {
                    track("help_bot", {});
                    openTg(botHref);
                  }}
                  data-help-bot
                >
                  <Send className="size-5 text-primary-ink" aria-hidden />{" "}
                  {t("common.help.bot")}
                </Button>
              ) : null}
              {canOpenFeedback() ? (
                <Button
                  type="button"
                  size="xl"
                  variant="ghost"
                  fullWidth
                  className="h-12"
                  onClick={() => {
                    setOpen(false);
                    openFeedback();
                  }}
                  data-help-feedback
                >
                  <MessageSquareText className="size-5" aria-hidden />{" "}
                  {t("common.help.feedback")}
                </Button>
              ) : null}
            </div>
          </Sheet>
        </Dialog>
      ) : null}
    </>
  );
}
