"use client";

import Link from "next/link";
import { useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";
import { track } from "@/features/analytics/client";
import { cn } from "@/lib/utils";

/**
 * Mehmon uchun «Joylash» tugmasi ostida (ega, 2026-12-25): «Telegram bot orqali joylash» — e'lon botga o'tadi va Telegram
 * hisobi nomidan joylanadi; kichik «Hisobingiz bormi? Kirib joylang» — e'lon o'z hisobiga tushsin deganlar uchun.
 * `getLink` — server havolasi (t.me/<bot>?start=gp_…) yoki xato matni.
 */
export function GuestPublishExtras({
  getLink,
  loginHref,
  onLogin,
  disabled,
  className,
}: {
  getLink: () => Promise<{ url: string } | { error: string }>;
  loginHref: string;
  onLogin?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const viaBot = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    track("post_bot", { to: "open" });
    try {
      const res = await getLink();
      if ("url" in res) {
        // telefonda Telegram ilovasi ochiladi; sahifa (qoralama) joyida qoladi
        window.location.href = res.url;
        window.setTimeout(() => setBusy(false), 2500);
        return;
      }
      setError(res.error);
    } catch {
      setError(t("easy.errors.network"));
    }
    setBusy(false);
  };
  return (
    <div className={cn("space-y-2", className)} data-guest-publish>
      <Button
        type="button"
        variant="outline"
        size="xl"
        fullWidth
        className="h-auto min-h-14 whitespace-normal border-(--telegram)/70 py-2 text-base font-bold hover:bg-(--telegram)/10 [&_svg]:text-(--telegram)"
        loading={busy}
        disabled={disabled}
        onClick={viaBot}
        data-post-via-bot
      >
        {!busy ? <Send className="size-5 shrink-0" aria-hidden /> : null}
        {t("easy.publish.via_bot")}
      </Button>
      {error ? (
        <p className="px-1 text-sm font-semibold text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <p className="px-1 text-center text-sm text-muted-foreground">
        {t("easy.publish.have_account")}{" "}
        <Link href={loginHref} onClick={onLogin} className="font-semibold text-primary-ink underline-offset-2 hover:underline" data-post-login-link>
          {t("easy.publish.login_and_post")}
        </Link>
      </p>
    </div>
  );
}
