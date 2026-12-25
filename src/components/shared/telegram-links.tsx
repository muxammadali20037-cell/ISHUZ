"use client";

import { useEffect, useState } from "react";
import { Bot, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";
import { useTelegram } from "@/lib/telegram/provider";
import { cn } from "@/lib/utils";
import { telegramLinksInfo, type TelegramLinksInfo } from "@/features/telegram-channel/prompt-actions";

// bir sahifada bir marta so'raladi (bir nechta natija ekrani bo'lsa ham)
let links: Promise<TelegramLinksInfo> | null = null;

/**
 * E'lon joylangach: «Telegram kanalimiz» va «Telegram botimiz» (ega, 2026-12-25: «e'loningiz joylandi, telegram kanalimiz,
 * telegram botimiz deb chiqib tursin, bossa olib borsin»). Havola sozlanmagan bo'lsa — o'sha tugma yo'q. Telegram ichida
 * (Mini App) — Telegram'ning o'zida ochiladi.
 */
export function TelegramLinks({ className }: { className?: string }) {
  const { t } = useT();
  const { webApp } = useTelegram();
  const [info, setInfo] = useState<TelegramLinksInfo | null>(null);
  useEffect(() => {
    let alive = true;
    links ??= telegramLinksInfo().catch(() => ({ channel: null, bot: null }));
    void links.then((v) => alive && setInfo(v));
    return () => {
      alive = false;
    };
  }, []);
  if (!info || (!info.channel && !info.bot)) return null;
  const open = (href: string) => (e: React.MouseEvent) => {
    if (!webApp?.openTelegramLink) return;
    e.preventDefault();
    webApp.openTelegramLink(href);
  };
  const items = [
    info.channel ? { href: info.channel, label: t("easy.publish.tg_channel"), icon: <Send className="size-5 shrink-0" aria-hidden />, to: "channel" } : null,
    info.bot ? { href: info.bot, label: t("easy.publish.tg_bot"), icon: <Bot className="size-5 shrink-0" aria-hidden />, to: "bot" } : null,
  ].filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <div className={cn("grid gap-3", items.length === 2 && "grid-cols-2", className)} data-telegram-links>
      {items.map((it) => (
        <Button key={it.to} asChild variant="outline" size="xl" className="h-auto min-h-12 whitespace-normal border-(--telegram)/60 px-3 py-2 text-base hover:bg-(--telegram)/10 [&_svg]:text-(--telegram)">
          <a href={it.href} target="_blank" rel="noopener noreferrer" onClick={open(it.href)} data-track="social_open" data-track-to={`after_post_${it.to}`} data-telegram-link={it.to}>
            {it.icon}
            {it.label}
          </a>
        </Button>
      ))}
    </div>
  );
}
