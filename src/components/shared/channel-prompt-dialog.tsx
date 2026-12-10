"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import { Send, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { DOCUMENT_COOKIE_ATTRS } from "@/lib/security/cookies";
import { Button } from "@/components/ui/button";
import type { ChannelPromptInfo } from "@/features/telegram-channel/prompt-actions";

const JOINED_COOKIE = "ib_channel";

/** "Telegram kanalimizga qo'shiling" oynasi — channel-prompt.tsx ko'rsatish kerak bo'lgandagina yuklaydi */
export default function ChannelPromptDialog({ info, webAppOpen, onClose }: { info: ChannelPromptInfo; webAppOpen?: (href: string) => void; onClose: () => void }) {
  const { t } = useT();
  const close = onClose;
  const join = () => {
    document.cookie = `${JOINED_COOKIE}=1; max-age=${30 * 24 * 3600}${DOCUMENT_COOKIE_ATTRS}`;
    if (webAppOpen) webAppOpen(info.href);
    else window.open(info.href, "_blank", "noopener,noreferrer");
    close();
  };

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => (open ? null : close())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          data-channel-prompt
          // birinchi tugmaga avtomatik fokus (qalin halqa) emas — oynaning o'ziga; Tab bilan tugmalarga o'tiladi
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement | null)?.focus();
          }}
          className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md rounded-2xl bg-card p-6 text-center shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-4 data-[state=open]:duration-300 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2"
          style={{ marginBottom: "var(--safe-bottom)" }}
        >
          <span className="channel-prompt-icon mx-auto flex size-16 items-center justify-center rounded-full" aria-hidden>
            <Send className="size-8 -translate-x-0.5 translate-y-0.5" strokeWidth={2} />
          </span>
          <DialogPrimitive.Title className="mt-4 text-xl font-extrabold leading-tight">{t("easy.channel_prompt.title")}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-2 text-base text-muted-foreground">
            {info.handle ? t("easy.channel_prompt.desc", { handle: info.handle }) : t("easy.channel_prompt.desc_plain")}
          </DialogPrimitive.Description>
          <div className="mt-5 grid gap-2">
            <Button size="lg" className="h-12 w-full text-base" onClick={join} data-track="channel_cta" data-track-to="prompt">
              <Send className="size-5" aria-hidden /> {t("easy.channel_prompt.join")}
            </Button>
            <Button size="lg" variant="ghost" className="h-12 w-full text-base" onClick={close} data-track="channel_prompt" data-track-to="later">
              {t("easy.channel_prompt.later")}
            </Button>
          </div>
          <DialogPrimitive.Close className="tap-target absolute right-3 top-3 rounded-lg p-2 text-muted-foreground hover:bg-secondary" aria-label={t("common.actions.close")}>
            <X className="size-5" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
