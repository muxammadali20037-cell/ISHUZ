"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, MoreVertical, Pause, Pencil, Play, RotateCcw, Share2, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { ConfirmDialog } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { ShareSheet } from "@/components/shared/share-listing";
import { requestPayment } from "@/features/billing/components/payment-dialog";
import { celebrate } from "@/lib/celebrate";
import { callAction } from "@/lib/action-call";
import { markFoundJob, markFoundWorker } from "@/features/post/actions";
import { deleteListing, pauseListing, resumeListing, type ListingActionState, type ListingKind } from "../actions";
import { bucketHref, type ListingBucket } from "../listing-buckets";

/**
 * «E'lonlarim» kartasidagi «⋮» (ega, 2026-12-14): Tahrirlash · To'xtatish · Qayta faollashtirish · O'chirish (+ Ko'rish,
 * Yakunlash). Faqat shu holatda ma'noli amallar ko'rinadi. Amaldan keyin e'lon qaysi yorliqqa o'tgan bo'lsa — o'sha ochiladi
 * (e'lon "yo'qolib qoldi" deb o'ylamasin). O'chirish — tasdiqlash oynasi bilan.
 */
export function ListingMenu({
  kind,
  id,
  title,
  viewHref,
  editHref,
  bucket,
  canPause,
  canResume,
  finish,
  sharePath,
}: {
  kind: ListingKind;
  id: string;
  title: string;
  viewHref?: string;
  editHref?: string;
  bucket: ListingBucket;
  /** saytda ko'rinib turibdi — to'xtatsa bo'ladi */
  canPause: boolean;
  /** to'xtatilgan yoki arxivdagi — qayta chiqarsa bo'ladi */
  canResume: boolean;
  /** «Ishchi topdim» / «Ishga joylashdim» — arxivga o'tkazish */
  finish?: { as: "worker" | "job"; workerId?: string };
  /** ega (2026-12-24): ochiq e'lonni ulashish — faqat saytda ko'rinib turgan e'londa */
  sharePath?: string;
}) {
  const { t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState<"delete" | "finish" | null>(null);
  // ulashish oynasi — birinchi bosilgandagina quriladi
  const [sharing, setSharing] = useState(false);
  const [sharedOnce, setSharedOnce] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  const fail = (error: string) => {
    const key = `easy.errors.${error}`;
    const msg = t(key);
    toast.error(msg === key ? t("easy.errors.generic") : msg);
  };
  const go = (b: ListingBucket) => {
    if (b === bucket) router.refresh();
    else router.replace(bucketHref(b), { scroll: false });
  };
  const payPurpose = kind === "vacancy" ? "vacancy_publish" : kind === "worker" ? "worker_listing" : null;

  const pause = () =>
    start(async () => {
      const res = await callAction(() => pauseListing({ kind, id }));
      if (!res.ok) return fail(res.error);
      toast.success(t("easy.cabinet.toast_paused"));
      go("paused");
    });
  const resume = () =>
    start(async () => {
      const res = await callAction(() => resumeListing({ kind, id }));
      if (!res.ok) {
        if (payPurpose && /payment_required/.test(res.error)) return requestPayment({ purpose: payPurpose, targetId: id });
        return fail(res.error);
      }
      const state: ListingActionState = res.data?.state ?? "active";
      if (state === "active") toast.success(t("easy.cabinet.toast_resumed"));
      else if (state === "phone_required") toast.success(t("easy.cabinet.toast_phone_required"));
      else if (state === "payment_required" && payPurpose) requestPayment({ purpose: payPurpose, targetId: id });
      else toast.success(t("easy.cabinet.toast_resumed_review"));
      go("active");
    });
  const remove = () =>
    start(async () => {
      const res = await callAction(() => deleteListing({ kind, id }));
      setConfirm(null);
      if (!res.ok) return fail(res.error);
      toast.success(t("easy.cabinet.toast_deleted"));
      router.refresh();
    });
  const doFinish = () =>
    start(async () => {
      if (!finish) return;
      const res = finish.as === "job" ? await callAction(() => markFoundJob(finish.workerId ? { workerId: finish.workerId } : undefined)) : await callAction(() => markFoundWorker({ vacancyId: id }));
      setConfirm(null);
      if (!res.ok) return fail(res.error);
      celebrate();
      toast.success(finish.as === "job" ? t("easy.cabinet.done_found_job") : t("easy.cabinet.done_found_worker"));
      go("finished");
    });

  const draft = bucket === "draft";
  // tasdiqlash oynasi menyu to'liq yopilgach ochiladi; menyu modal emas — oyna yopilgach «⋮» darhol yana bosiladi
  // (modal menyu + oyna birga sahifani bosib bo'lmaydigan holatda qoldirardi)
  const ask = (what: "delete" | "finish") => requestAnimationFrame(() => setConfirm(what));
  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          ref={trigger}
          disabled={pending}
          aria-label={`${t("easy.cabinet.menu_label")}: ${title}`}
          data-listing-menu={id}
          className="press -mr-2 -mt-1 grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50"
        >
          <MoreVertical className="size-5" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[13rem]" data-listing-menu-content>
          {viewHref && !draft ? (
            <DropdownMenuItem asChild>
              <Link href={viewHref} data-listing-action="view">
                <Eye aria-hidden /> {t("easy.cabinet.menu_view")}
              </Link>
            </DropdownMenuItem>
          ) : null}
          {sharePath ? (
            <DropdownMenuItem
              onSelect={() => {
                setSharedOnce(true);
                requestAnimationFrame(() => setSharing(true));
              }}
              data-listing-action="share"
            >
              <Share2 aria-hidden /> {t("common.share.button")}
            </DropdownMenuItem>
          ) : null}
          {editHref ? (
            <DropdownMenuItem asChild>
              <Link href={editHref} data-listing-action="edit">
                <Pencil aria-hidden /> {draft ? t("easy.cabinet.menu_continue") : t("easy.cabinet.menu_edit")}
              </Link>
            </DropdownMenuItem>
          ) : null}
          {canPause ? (
            <DropdownMenuItem onSelect={pause} data-listing-action="pause">
              <Pause aria-hidden /> {t("easy.cabinet.menu_pause")}
            </DropdownMenuItem>
          ) : null}
          {canResume ? (
            <DropdownMenuItem onSelect={resume} data-listing-action="resume">
              {bucket === "finished" ? <RotateCcw aria-hidden /> : <Play aria-hidden />}
              {bucket === "finished" ? t("easy.cabinet.menu_republish") : t("easy.cabinet.menu_resume")}
            </DropdownMenuItem>
          ) : null}
          {finish ? (
            <DropdownMenuItem onSelect={() => ask("finish")} data-listing-action="finish">
              <CheckCircle2 aria-hidden /> {finish.as === "job" ? t("easy.cabinet.found_job") : t("easy.cabinet.found_worker")}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem destructive onSelect={() => ask("delete")} data-listing-action="delete">
            <Trash2 aria-hidden /> {t("easy.cabinet.menu_delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {sharePath && sharedOnce ? <ShareSheet open={sharing} onOpenChange={setSharing} kind={kind} path={sharePath} title={title} where="manage" /> : null}
      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={(o) => setConfirm(o ? "delete" : null)}
        title={t("easy.cabinet.delete_confirm_title")}
        description={t("easy.cabinet.delete_confirm_desc")}
        confirmLabel={t("easy.cabinet.delete_yes")}
        cancelLabel={t("easy.cabinet.confirm_no")}
        destructive
        onConfirm={remove}
        loading={pending}
        returnFocus={trigger}
      />
      {finish ? (
        <ConfirmDialog
          open={confirm === "finish"}
          onOpenChange={(o) => setConfirm(o ? "finish" : null)}
          title={finish.as === "job" ? t("easy.cabinet.found_job_confirm_title") : t("easy.cabinet.found_worker_confirm_title")}
          description={finish.as === "job" ? t("easy.cabinet.found_job_confirm_desc") : t("easy.cabinet.found_worker_confirm_desc")}
          confirmLabel={t("easy.cabinet.confirm_yes")}
          cancelLabel={t("easy.cabinet.confirm_no")}
          onConfirm={doFinish}
          loading={pending}
          returnFocus={trigger}
        />
      ) : null}
    </>
  );
}
