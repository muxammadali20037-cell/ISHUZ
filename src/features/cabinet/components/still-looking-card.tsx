"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Search } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { celebrate } from "@/lib/celebrate";
import { callAction } from "@/lib/action-call";
import { answerStillLooking } from "@/features/post/actions";

/**
 * 0104 · «Hali ish qidiryapsizmi?» — «E'lonlarim» tepasida, savol berilgan va javob hali yo'q bo'lsa.
 * «Ha, qidiryapman» — e'lonlar turadi, karta yo'qoladi. «Ishga joylashdim» — tasdiqlab, barcha e'lonlar yopiladi.
 * Telegram'dagi xuddi shu savolning tugmalari bilan bir xil natija. count — qidiruvda ko'rinib turgan e'lonlar soni.
 */
export function StillLookingCard({ count }: { count: number }) {
  const { t } = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const send = (answer: "looking" | "found") =>
    start(async () => {
      const res = await callAction(() => answerStillLooking({ answer }));
      setOpen(false);
      if (!res.ok) {
        const key = `easy.errors.${res.error}`;
        const msg = t(key);
        toast.error(msg === key ? t("easy.errors.generic") : msg);
        return;
      }
      if (answer === "found") {
        celebrate();
        toast.success(t("easy.cabinet.done_found_job"));
      } else toast.success(t("easy.cabinet.still_looking_yes_done"));
      router.refresh();
    });

  return (
    <section className="rounded-2xl border border-primary/25 bg-primary-soft/60 p-4" data-still-looking aria-labelledby="still-looking-title">
      <h2 id="still-looking-title" className="flex items-center gap-2 text-lg font-extrabold">
        <Search className="size-5 shrink-0 text-primary-ink" aria-hidden /> {t("easy.cabinet.still_looking_title")}
      </h2>
      <p className="mt-1 text-base text-muted-foreground">{t(count === 1 ? "easy.cabinet.still_looking_desc_one" : "easy.cabinet.still_looking_desc")}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Button type="button" className="min-h-12 text-base" disabled={pending} onClick={() => send("looking")} data-still-looking-yes>
          {t("easy.cabinet.still_looking_yes")}
        </Button>
        <Button type="button" variant="outline" className="min-h-12 bg-card text-base" disabled={pending} onClick={() => setOpen(true)} data-still-looking-found>
          <CheckCircle2 className="size-5 text-success" aria-hidden /> {t("easy.cabinet.still_looking_found")}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("easy.cabinet.found_job_confirm_title")}
        description={t(count === 1 ? "easy.cabinet.still_looking_found_confirm_desc_one" : "easy.cabinet.still_looking_found_confirm_desc")}
        confirmLabel={t("easy.cabinet.confirm_yes")}
        cancelLabel={t("easy.cabinet.confirm_no")}
        onConfirm={() => send("found")}
        loading={pending}
      />
    </section>
  );
}
