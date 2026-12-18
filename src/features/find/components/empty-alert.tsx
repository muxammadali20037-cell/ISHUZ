"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { BellRing } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { callAction } from "@/lib/action-call";
import { saveJobsSearch } from "@/features/saved-searches/actions";
import { track } from "@/features/analytics/client";

/**
 * Bo'sh natija (/search, ish qidirish): «Mos ish chiqsa, xabar beramiz» — birinchi o'rinda (2026-12-18, ega: vakansiya kam
 * paytda kirgan odam qo'ldan ketmasin). Kirgan — qidiruv shu yerda saqlanadi (saved_searches: mos yangi e'lon chiqsa kuniga
 * bir marta xabar). Mehmon — kirish orqali /chat shu qidiruvni qayta bajaradi va saqlaydi (alertLoginHref bilan bir xil yo'l).
 */
export function EmptyAlert({ what, query, loginHref }: { what: string; query: string | null; loginHref: string | null }) {
  const { t } = useT();
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  if (saved) {
    return (
      <p className="flex gap-2 rounded-2xl bg-primary-soft px-4 py-3 text-left text-base text-primary-ink" role="status" data-search-alert="saved">
        <BellRing className="mt-0.5 size-5 shrink-0" aria-hidden /> {t("easy.quick.saved")}
      </p>
    );
  }
  if (!query && !loginHref) return null;

  const save = () =>
    startTransition(async () => {
      if (!query) return;
      const res = await callAction(() => saveJobsSearch({ query }));
      if (res.ok || res.error === "already_saved") {
        track("search_alert", { to: "saved" });
        setSaved(true);
        return;
      }
      const key = `saved.searches.errors.${res.error}`;
      const msg = t(key);
      toast.error(msg === key ? t("common.errors.generic") : msg);
    });

  return (
    <div className="space-y-3 rounded-2xl bg-primary-soft p-4 text-left" data-search-alert>
      <p className="flex gap-2 text-base text-primary-ink">
        <BellRing className="mt-0.5 size-5 shrink-0" aria-hidden /> {t(query ? "easy.search.alert_text" : "easy.guided.alert_login_text", { what })}
      </p>
      {query ? (
        <Button type="button" size="xl" fullWidth className="h-14 text-lg" onClick={save} loading={pending} data-search-alert-save>
          {!pending ? <BellRing className="size-5" aria-hidden /> : null} {t("easy.guided.alert_login_button")}
        </Button>
      ) : loginHref ? (
        <Button asChild size="xl" fullWidth className="h-14 text-lg">
          <Link href={loginHref} onClick={() => track("alert_login", { mode: "search" })} data-search-alert-login>
            <BellRing className="size-5" aria-hidden /> {t("easy.guided.alert_login_button")}
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
