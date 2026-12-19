"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Bookmark, CheckCircle2, MessageCircle, Phone, Settings2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import type { Enums } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Dialog, Sheet } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { applyToVacancy } from "../actions";
import { chooseMode } from "@/features/mode/actions";
import { ApplySteps } from "./apply-steps";
import { errorMessage } from "../i18n-helpers";
import type { VacancyViewerState } from "../types";
import { useSaveVacancy } from "./use-save-vacancy";
import { ShareVacancyButton } from "@/features/vacancies/components/share-vacancy";
import { celebrate } from "@/lib/celebrate";
import { callAction } from "@/lib/action-call";
import { formatPhone, telHref } from "@/lib/format/core";

export interface VacancyActionsProps {
  vacancy: { id: string; slug: string; title: string; companyName: string | null; status: Enums<"vacancy_status"> };
  viewer: Pick<VacancyViewerState, "kind" | "isSaved" | "application" | "quickApply">;
  /** desktop ko'rinishi: "card" — yon karta (avvalgi), "inline" — sarlavha kartasi ichida bir qator (2026-11 redizayn) */
  layout?: "card" | "inline";
  /**
   * pastki paneldagi yashil «Qo'ng'iroq» (ega namunasi, 2026-12-19): `phone` — to'g'ridan-to'g'ri qo'ng'iroq; `anchor` — sahifadagi
   * aloqa bo'limiga (mehmon: «Raqamni ko'rsatish»); yo'q — tugma ko'rinmaydi
   */
  call?: { phone: string } | { anchor: string } | null;
}

/**
 * Saqlash · Ulashish · Yozish (ariza — ish beruvchiga xabar). Mobil (ega namunasi, 2026-12-19): pastki panelda ikkita katta tugma —
 * yashil «Qo'ng'iroq» va «Yozish»; «Saqlash»/«Ulashish» — sarlavha kartasida. Desktop (lg): sarlavha kartasida bir qator / yon karta.
 * Kirmagan → /auth?next=…?apply=1 (kirgach ariza oynasi o'zi ochiladi); profili yo'q — tezkor ariza (ism va telefon bilan,
 * anketa shart emas; 0064 bo'lmagan bazada — avvalgidek /onboarding/worker); boshqaruvchi → "Boshqarish". `?apply=1` — natija
 * kartasidagi "Ariza yuborish"dan ham.
 */
export function VacancyActions({ vacancy, viewer, layout = "card", call = null }: VacancyActionsProps) {
  const { t } = useT();
  const router = useRouter();
  const { toggle, pendingId, dialog } = useSaveVacancy();
  const [saved, setSaved] = useState(viewer.isSaved);
  const [application, setApplication] = useState<{ id: string | null } | null>(viewer.application ? { id: viewer.application.id } : null);
  const sp = useSearchParams();
  const canApply = (viewer.kind === "worker" || (viewer.kind === "no_worker" && viewer.quickApply)) && !viewer.application && vacancy.status === "active";
  const [open, setOpen] = useState(() => canApply && sp?.get("apply") === "1");
  const [message, setMessage] = useState(() => t(viewer.kind === "no_worker" ? "jobs.apply.default_message_quick" : "jobs.apply.default_message", { title: vacancy.title }));
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState<string | null>(null);

  const detailPath = `/jobs/${vacancy.slug}`;
  const isActive = vacancy.status === "active";

  const onSave = async () => {
    const next = !saved;
    setSaved(next);
    const ok = await toggle(vacancy.id, next);
    if (!ok) setSaved(!next);
  };

  // kirish yoki profil to'ldirishdan keyin — aynan shu vakansiyaga, ariza oynasi ochiq holda (F1)
  const applyReturn = encodeURIComponent(`${detailPath}?apply=1`);
  // ariza yuborayotgan odam — ish izlovchi: kirishda "Ish yoki ishchi qidiryapsizmi?" qayta so'ralmaydi, darhol kirish usuli
  // (ega, 2026-11-30). Rejim (cookie) avval yoziladi — kirgach ilova ish izlovchi rejimida ochiladi.
  const toAuth = async () => {
    await chooseMode("worker").catch(() => null);
    router.push(`/auth?next=${applyReturn}`);
  };
  const onApplyClick = () => {
    if (viewer.kind === "guest") {
      void toAuth();
      return;
    }
    if (viewer.kind === "no_worker" && !viewer.quickApply) {
      router.push(`/onboarding/worker?next=${applyReturn}`);
      return;
    }
    setDone(null);
    setOpen(true);
  };

  const submit = () => {
    startTransition(async () => {
      const res = await callAction(() => applyToVacancy({ vacancyId: vacancy.id, message: message.trim() || undefined }));
      if (res.ok) {
        const id = res.data?.id ?? null;
        setApplication({ id });
        setDone(id);
        celebrate();
        return;
      }
      switch (res.error) {
        case "already_applied":
          setApplication({ id: null });
          setOpen(false);
          toast.info(t("jobs.apply.errors.already_applied"));
          return;
        case "not_authenticated":
          void toAuth();
          return;
        case "worker_profile_required":
          router.push(`/onboarding/worker?next=${applyReturn}`);
          return;
        default:
          toast.error(errorMessage(t, res.error, "jobs.apply.errors"));
      }
    });
  };

  const applicationHref = application?.id ? `/applications/${application.id}` : "/applications";

  // mobil panel: katta shrift/uzun tarjimada yozuv qatorga tushadi (sahifa yonga siljimaydi)
  const chatHref = application?.id ? `/messages/new?application_id=${application.id}` : applicationHref;
  const primary = (props: { fullWidth?: boolean; size?: "default" | "lg"; wrap?: boolean; outline?: boolean }) => {
    const wrapCls = props.wrap ? cn("h-auto whitespace-normal py-1.5 leading-tight", props.size === "lg" ? "min-h-13 text-base" : "min-h-11") : undefined;
    if (viewer.kind === "manager") {
      return (
        <Button asChild variant="outline" fullWidth={props.fullWidth} size={props.size} className={wrapCls}>
          <Link href={`/employer/vacancies/${vacancy.id}`}>
            <Settings2 className="size-4" /> {t("jobs.detail.manage")}
          </Link>
        </Button>
      );
    }
    // ariza yuborilgan — «Yozish» o'sha ariza suhbatini ochadi (ish beruvchi bilan yozishma)
    if (application) {
      return (
        <Button asChild variant={props.outline ? "outline" : "soft"} fullWidth={props.fullWidth} size={props.size} className={wrapCls}>
          <Link href={chatHref} data-vacancy-write>
            <MessageCircle className="size-5" /> {t("jobs.detail.write")}
          </Link>
        </Button>
      );
    }
    return (
      <Button type="button" variant={props.outline ? "outline" : "default"} onClick={onApplyClick} disabled={!isActive} fullWidth={props.fullWidth} size={props.size} className={wrapCls} data-vacancy-write>
        <MessageCircle className="size-5" /> {t("jobs.detail.write")}
      </Button>
    );
  };

  const saveLabel = saved ? t("jobs.detail.saved") : t("jobs.detail.save");
  const saveIcon = <Bookmark className={cn("size-5", saved && "fill-primary text-primary-ink")} />;

  return (
    <>
      {layout === "inline" ? (
        // Desktop (lg+): sarlavha kartasida — asosiy amal, "Saqlash", "Ulashish" bir qatorda
        <div className="mt-5 hidden lg:block">
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-48">{primary({ size: "lg", fullWidth: true })}</div>
            <Button type="button" variant="outline" size="lg" onClick={onSave} loading={pendingId === vacancy.id} aria-pressed={saved}>
              {saveIcon} {saveLabel}
            </Button>
            <ShareVacancyButton slug={vacancy.slug} title={vacancy.title} company={vacancy.companyName} where="detail" size="lg" />
          </div>
          {application ? <p className="mt-2 text-sm text-muted-foreground">{t("jobs.apply.success_desc")}</p> : null}
        </div>
      ) : null}
      {layout === "inline" ? (
        // Telefonda: «Saqlash» va «Ulashish» — sarlavha kartasida (pastki panelda faqat «Qo'ng'iroq» va «Yozish»)
        <div className="grid grid-cols-2 gap-2 border-t border-border p-4 lg:hidden" data-vacancy-save-share>
          <Button type="button" variant="outline" onClick={onSave} loading={pendingId === vacancy.id} aria-pressed={saved}>
            {saveIcon} {saveLabel}
          </Button>
          <ShareVacancyButton slug={vacancy.slug} title={vacancy.title} company={vacancy.companyName} where="detail" size="default" />
        </div>
      ) : null}
      {/* Desktop (lg+): yon karta */}
      <div className={cn("hidden space-y-3 rounded-xl border border-border bg-card p-4", layout === "card" && "lg:block")}>
        {primary({ fullWidth: true, size: "lg" })}
        {application ? <p className="text-center text-xs text-muted-foreground">{t("jobs.apply.success_desc")}</p> : null}
        {!isActive && viewer.kind !== "manager" ? <p className="text-center text-xs text-warning">{t("jobs.detail.status_inactive")}</p> : null}
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={onSave} loading={pendingId === vacancy.id} aria-pressed={saved}>
            {saveIcon} {saveLabel}
          </Button>
          <ShareVacancyButton slug={vacancy.slug} title={vacancy.title} company={vacancy.companyName} where="detail" size="default" />
        </div>
      </div>

      {/* Mobil / planshet: pastki yopishqoq panel (bottom nav ustida) */}
      <div
        className="fixed inset-x-0 z-30 border-t border-border/70 bg-card px-4 py-2.5 lg:hidden"
        style={{ bottom: "calc(var(--tabbar-height) + var(--safe-bottom))" }}
        data-mobile-actions
      >
        <div className="container-app flex items-stretch gap-2 px-0 sm:px-0">
          {call && viewer.kind !== "manager" ? (
            <Button asChild variant="success" size="lg" className="h-auto min-h-13 min-w-0 flex-1 whitespace-normal py-1.5 text-base leading-tight" data-vacancy-call>
              <a href={"phone" in call ? telHref(call.phone) : call.anchor} aria-label={"phone" in call ? `${t("jobs.detail.call")}: ${formatPhone(call.phone)}` : undefined}>
                <Phone className="size-5 shrink-0" /> {t("jobs.detail.call")}
              </a>
            </Button>
          ) : null}
          <div className="flex min-w-0 flex-1">{primary({ fullWidth: true, wrap: true, size: "lg", outline: !!call && viewer.kind !== "manager" })}</div>
        </div>
      </div>

      {dialog}

      <Dialog
        open={open}
        onOpenChange={(o) => {
          if (pending) return;
          setOpen(o);
          // ?apply=1 bilan ochilgan bo'lsa — yopilgach manzil toza (yangilanganda qayta ochilmasin)
          if (!o && sp?.get("apply")) window.history.replaceState(null, "", detailPath);
        }}
      >
        {done ? (
          <Sheet title={t("jobs.apply.success_title")}>
            <div className="flex flex-col items-center py-4 text-center">
              <span className="flex size-16 items-center justify-center rounded-full bg-success-soft text-success">
                <CheckCircle2 className="size-8" />
              </span>
              <p className="mt-4 text-lg font-semibold">{t("jobs.apply.success_big")}</p>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">{t("jobs.apply.success_desc")}</p>
              <Button asChild className="mt-6" fullWidth>
                <Link href={`/applications/${done}`}>{t("jobs.apply.success_action")}</Link>
              </Button>
              {viewer.kind === "no_worker" ? (
                <Link href="/post/worker" className="mt-3 rounded-xl bg-primary-soft/60 px-4 py-3 text-sm font-semibold text-primary-ink">
                  {t("jobs.apply.quick_profile_cta")}
                </Link>
              ) : null}
              <Button type="button" variant="ghost" className="mt-2" fullWidth onClick={() => setOpen(false)}>
                {t("common.actions.close")}
              </Button>
            </div>
          </Sheet>
        ) : (
          <ApplySteps
            quick={viewer.kind === "no_worker"}
            vacancy={{ title: vacancy.title, companyName: vacancy.companyName }}
            message={message}
            setMessage={setMessage}
            pending={pending}
            onSubmit={submit}
            createResumeHref={`/onboarding/worker?next=${applyReturn}`}
          />
        )}
      </Dialog>
    </>
  );
}
