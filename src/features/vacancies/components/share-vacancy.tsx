"use client";

import { useState, useSyncExternalStore } from "react";
import { Copy, Send, Share2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { useTelegram } from "@/lib/telegram/provider";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, Sheet } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { track } from "@/features/analytics/client";

const noopSubscribe = () => () => {};
const canNativeShare = () => typeof navigator !== "undefined" && typeof navigator.share === "function";

/**
 * Vakansiyani ulashish (ega, 2026-12-18: «vakansiyalar bo'lsa ulashishni ham qo'shib qo'y ish beruvchilar vakansiyalariga»).
 * Bitta tugma → pastdan oyna: «Telegram'da yuborish» (asosiy — guruh va tanishlarga; Mini App ichida Telegram'ning o'zida
 * ochiladi), «Boshqa ilova orqali» (telefonning ulashish oynasi, bo'lsa) va «Havolani nusxalash». Havola — vakansiyaning
 * ochiq sahifasi (/jobs/<slug>).
 */
export function ShareVacancyButton({
  slug,
  title,
  company,
  label = true,
  where,
  variant = "outline",
  size,
  className,
}: {
  slug: string;
  title: string;
  company?: string | null;
  /** tugmada yozuv ("Ulashish") — false: faqat belgi */
  label?: boolean;
  /** statistikada qayerdan bosilgani: list | manage | detail */
  where: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
}) {
  const { t } = useT();
  const { webApp } = useTelegram();
  const [open, setOpen] = useState(false);
  const native = useSyncExternalStore(noopSubscribe, canNativeShare, () => false);

  const btnSize = size ?? (label ? "sm" : "icon");
  const url = () => `${window.location.origin}/jobs/${slug}`;
  const text = company ? t("vacancies.share.text_company", { title, company }) : t("vacancies.share.text", { title });

  const telegram = () => {
    const link = `https://t.me/share/url?${new URLSearchParams({ url: url(), text })}`;
    track("vacancy_share", { to: "telegram", where });
    setOpen(false);
    if (webApp?.openTelegramLink) webApp.openTelegramLink(link);
    else window.open(link, "_blank", "noopener,noreferrer");
  };
  const other = async () => {
    track("vacancy_share", { to: "native", where });
    try {
      await navigator.share({ title, text, url: url() });
      setOpen(false);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      toast.error(t("common.errors.generic"));
    }
  };
  const copy = async () => {
    track("vacancy_share", { to: "copy", where });
    try {
      await navigator.clipboard.writeText(url());
      setOpen(false);
      toast.success(t("jobs.detail.link_copied"));
    } catch {
      toast.error(t("common.errors.generic"));
    }
  };

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={btnSize}
        className={className}
        onClick={() => setOpen(true)}
        aria-label={label ? undefined : t("vacancies.share.button")}
        data-vacancy-share={where}
      >
        <Share2 className={btnSize === "sm" ? "size-4" : "size-5"} aria-hidden /> {label ? t("vacancies.share.button") : null}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <Sheet title={t("vacancies.share.title")} description={t("vacancies.share.desc")} data-vacancy-share-sheet>
          <div className="grid gap-3 pb-2">
            <Button type="button" size="xl" fullWidth className="h-14 text-lg" onClick={telegram} data-share-telegram>
              <Send className="size-5" aria-hidden /> {t("vacancies.share.telegram")}
            </Button>
            {native ? (
              <Button type="button" size="xl" variant="outline" fullWidth className="h-14 text-lg" onClick={() => void other()} data-share-native>
                <Share2 className="size-5" aria-hidden /> {t("vacancies.share.other")}
              </Button>
            ) : null}
            <Button type="button" size="xl" variant="outline" fullWidth className="h-14 text-lg" onClick={() => void copy()} data-share-copy>
              <Copy className="size-5" aria-hidden /> {t("vacancies.share.copy")}
            </Button>
          </div>
        </Sheet>
      </Dialog>
    </>
  );
}
