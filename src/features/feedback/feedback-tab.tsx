"use client";

import { useState, useTransition } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Lightbulb, MessageSquareText, MessageSquareWarning } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger, Sheet } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";
import { callAction } from "@/lib/action-call";
import { submitFeedback } from "./actions";
import { FEEDBACK_CONTACT_MAX, FEEDBACK_MESSAGE_MAX, FEEDBACK_MESSAGE_MIN, type FeedbackKind } from "./schema";

/**
 * «Fikr» — har sahifada o'ng chetda kichik tilcha (ega, 2026-12-02: "taklif va shikoyat uchun oyna bo'lsin, har bitta
 * oynada"; joyi — C varianti: tugmalar va matnni to'smaydi). Bosilsa — pastdan oyna: taklif yoki shikoyat, matn,
 * ixtiyoriy aloqa. Mehmon ham yuboradi (server amali: tezlik cheklovi, spam tuzog'i).
 */
export function FeedbackTab() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>("suggestion");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [website, setWebsite] = useState("");
  const [pending, startTransition] = useTransition();
  const path = usePathname();
  const query = useSearchParams()?.toString();
  const ready = message.trim().length >= FEEDBACK_MESSAGE_MIN;

  const submit = () => {
    if (!ready || pending) return;
    startTransition(async () => {
      const page = query ? `${path}?${query}` : path;
      const res = await callAction(() => submitFeedback({ kind, message, contact, page, website }));
      if (!res.ok) {
        toast.error(t(`common.errors.${res.error}`));
        return;
      }
      toast.success(t("common.feedback.sent"));
      setOpen(false);
      setMessage("");
      setContact("");
      setKind("suggestion");
    });
  };

  const choice = (value: FeedbackKind, Icon: typeof Lightbulb) => (
    <button
      type="button"
      role="radio"
      aria-checked={kind === value}
      onClick={() => setKind(value)}
      className={cn(
        "press flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold",
        kind === value ? "border-primary bg-primary-soft text-primary-ink ring-1 ring-primary" : "border-border bg-card text-foreground hover:border-primary/50",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      {t(`common.feedback.kind_${value}`)}
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          data-feedback-tab
          aria-label={t("common.feedback.title")}
          title={t("common.feedback.title")}
          className="press fixed right-0 top-[58%] z-30 flex w-9 flex-col items-center gap-1.5 rounded-l-xl bg-primary py-3 text-primary-foreground shadow-md hover:bg-primary-hover print:hidden"
        >
          <MessageSquareText className="size-[18px]" aria-hidden />
          <span className="text-xs font-bold leading-none tracking-wide [writing-mode:vertical-rl] rotate-180">{t("common.feedback.tab")}</span>
        </button>
      </DialogTrigger>
      <Sheet
        title={t("common.feedback.title")}
        description={t("common.feedback.desc")}
        footer={
          <Button fullWidth onClick={submit} loading={pending} disabled={!ready} data-feedback-send>
            {t("common.actions.send")}
          </Button>
        }
      >
        <div role="radiogroup" aria-label={t("common.feedback.title")} className="grid grid-cols-2 gap-2">
          {choice("suggestion", Lightbulb)}
          {choice("complaint", MessageSquareWarning)}
        </div>
        <Field label={t("common.feedback.message_label")} htmlFor="feedback-message" className="mt-4">
          <Textarea
            id="feedback-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={FEEDBACK_MESSAGE_MAX}
            placeholder={t(`common.feedback.placeholder_${kind}`)}
            className="min-h-[110px]"
          />
        </Field>
        <Field label={t("common.feedback.contact_label")} hint={t("common.feedback.contact_hint")} htmlFor="feedback-contact" className="mt-3">
          <Input id="feedback-contact" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={FEEDBACK_CONTACT_MAX} autoComplete="tel" inputMode="text" />
        </Field>
        {/* spam tuzog'i: odamga ko'rinmaydi va klaviatura bilan ham tushilmaydi */}
        <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px opacity-0" />
      </Sheet>
    </Dialog>
  );
}
