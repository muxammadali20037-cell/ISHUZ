"use client";

import { useState, useSyncExternalStore } from "react";
import { ChevronRight, Copy, Send, Share2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { useTelegram } from "@/lib/telegram/provider";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, Sheet } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { track } from "@/features/analytics/client";

const noopSubscribe = () => () => {};
const canNativeShare = () =>
  typeof navigator !== "undefined" && typeof navigator.share === "function";

/**
 * Ishchi va xizmat e'lonini ulashish (ega, 2026-12-24: «vakansiyalarni ulashish, e'lonlarni ulashish tugmasi bo'lsin»).
 * Vakansiyadagi kabi (share-vacancy): bitta tugma → pastdan oyna — «Telegram'da yuborish» (Mini App ichida Telegram'ning
 * o'zida), «Boshqa ilova orqali» (bo'lsa) va «Havolani nusxalash». Havola — e'lonning ochiq sahifasi.
 * `look`: "button" — oddiy tugma, "row" — egasi oynasidagi qator (o'zgartirish qatori kabi).
 */
export type ShareKind = "worker" | "master" | "vacancy";

const TEXT: Record<ShareKind, string> = {
  worker: "common.share.text_worker",
  master: "common.share.text_master",
  vacancy: "common.share.text_vacancy",
};
const TITLE: Record<ShareKind, string> = {
  worker: "common.share.title_worker",
  master: "common.share.title_master",
  vacancy: "common.share.title_vacancy",
};

/** Boshqariladigan ulashish oynasi — «E'lonlarim» menyusidan ham ochiladi */
export function ShareSheet({
  open,
  onOpenChange,
  kind,
  path,
  title,
  where,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: ShareKind;
  /** ochiq sahifa: /listing/<id>, /ustalar/<slug> yoki /jobs/<slug> */
  path: string;
  title: string;
  /** statistikada qayerdan: detail | owner | manage */
  where: string;
}) {
  const { t } = useT();
  const { webApp } = useTelegram();
  const native = useSyncExternalStore(
    noopSubscribe,
    canNativeShare,
    () => false,
  );
  const url = () => `${window.location.origin}${path}`;
  const text = t(TEXT[kind], { title });
  const close = () => onOpenChange(false);

  const telegram = () => {
    const link = `https://t.me/share/url?${new URLSearchParams({ url: url(), text })}`;
    track("listing_share", { to: "telegram", kind, where });
    close();
    if (webApp?.openTelegramLink) webApp.openTelegramLink(link);
    else window.open(link, "_blank", "noopener,noreferrer");
  };
  const other = async () => {
    track("listing_share", { to: "native", kind, where });
    try {
      await navigator.share({ title, text, url: url() });
      close();
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      toast.error(t("common.errors.generic"));
    }
  };
  const copy = async () => {
    track("listing_share", { to: "copy", kind, where });
    try {
      await navigator.clipboard.writeText(url());
      close();
      toast.success(t("common.share.copied"));
    } catch {
      toast.error(t("common.errors.generic"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Sheet
        title={t(TITLE[kind])}
        description={t("common.share.desc")}
        data-listing-share-sheet
      >
        <div className="grid gap-3 pb-2">
          <Button
            type="button"
            size="xl"
            fullWidth
            className="h-14 text-lg"
            onClick={telegram}
            data-share-telegram
          >
            <Send className="size-5" aria-hidden /> {t("common.share.telegram")}
          </Button>
          {native ? (
            <Button
              type="button"
              size="xl"
              variant="outline"
              fullWidth
              className="h-14 text-lg"
              onClick={() => void other()}
              data-share-native
            >
              <Share2 className="size-5" aria-hidden />{" "}
              {t("common.share.other")}
            </Button>
          ) : null}
          <Button
            type="button"
            size="xl"
            variant="outline"
            fullWidth
            className="h-14 text-lg"
            onClick={() => void copy()}
            data-share-copy
          >
            <Copy className="size-5" aria-hidden /> {t("common.share.copy")}
          </Button>
        </div>
      </Sheet>
    </Dialog>
  );
}

export function ShareListingButton({
  kind,
  path,
  title,
  where,
  look = "button",
  variant = "outline",
  className,
}: {
  kind: ShareKind;
  path: string;
  title: string;
  where: string;
  look?: "button" | "row";
  variant?: ButtonProps["variant"];
  className?: string;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  // oyna birinchi bosilgandagina quriladi
  const [mounted, setMounted] = useState(false);
  const show = () => {
    setMounted(true);
    setOpen(true);
  };
  return (
    <>
      {look === "row" ? (
        <button
          type="button"
          onClick={show}
          className={
            className ??
            "press flex min-h-12 w-full items-center gap-3 border-t border-border px-4 text-base font-semibold text-primary-ink hover:bg-secondary"
          }
          data-listing-share={where}
        >
          <Share2 className="size-5 shrink-0" aria-hidden />
          <span className="flex-1 text-left">
            {t("common.share.button_owner")}
          </span>
          <ChevronRight
            className="size-5 shrink-0 text-muted-foreground"
            aria-hidden
          />
        </button>
      ) : (
        <Button
          type="button"
          variant={variant}
          className={className}
          onClick={show}
          data-listing-share={where}
        >
          <Share2 className="size-4" aria-hidden /> {t("common.share.button")}
        </Button>
      )}
      {mounted ? (
        <ShareSheet
          open={open}
          onOpenChange={setOpen}
          kind={kind}
          path={path}
          title={title}
          where={where}
        />
      ) : null}
    </>
  );
}
