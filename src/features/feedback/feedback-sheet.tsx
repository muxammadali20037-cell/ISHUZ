"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type RefObject } from "react";
import { createPortal } from "react-dom";
import { usePathname, useSearchParams } from "next/navigation";
import { AlertCircle, Crosshair, Lightbulb, Loader2, MessageSquareWarning, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, Sheet } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";
import { callAction } from "@/lib/action-call";
import { recentErrors } from "@/lib/feedback-bus";
import { submitFeedback } from "./actions";
import { captureViewport, describeTarget } from "./capture";
import { FEEDBACK_CONTACT_MAX, FEEDBACK_MESSAGE_MAX, FEEDBACK_MESSAGE_MIN, type FeedbackContext, type FeedbackKind } from "./schema";

export interface SheetPreset {
  error?: string;
  /** har ochilishda yangi — bir xil xato qayta kelsa ham qo'llanadi */
  n: number;
}

type Target = NonNullable<FeedbackContext["target"]>;

/** Brauzer o'zi biladigan ma'lumot — odam yozmaydi (0100). vp — oyna ochilgandagi ekran (yozayotganda klaviatura uni kichraytiradi) */
function autoContext(vp: string | null): FeedbackContext {
  const vw = window.innerWidth, vh = window.innerHeight;
  const tg = (window as Window & { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp?.initData;
  const app: FeedbackContext["app"] = document.cookie.split("; ").includes("ib_app=android")
    ? "android"
    : tg
      ? "telegram"
      : window.matchMedia?.("(display-mode: standalone)").matches
        ? "pwa"
        : "site";
  const errors = recentErrors();
  return {
    device: vw < 640 ? "phone" : vw < 1024 ? "tablet" : "desktop",
    app,
    vp: vp ?? `${vw}x${vh}`,
    dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100,
    online: navigator.onLine,
    ...(errors.length ? { errors } : {}),
  };
}

/**
 * «Fikr» oynasi: taklif yoki shikoyat, matn, ixtiyoriy aloqa. Mehmon ham yuboradi (server amali: tezlik cheklovi,
 * spam tuzog'i). Alohida bo'lak — sahifa ochilishini sekinlashtirmasin: tilcha (feedback-tab) uni bo'sh paytda yoki
 * bosilganda yuklaydi.
 * 0100 (ega: "biror tugma yoqmasa, ishlamasa — tasvirlashga vaqti ketadi"):
 *  - «Joyini ko'rsatish»: oyna yopiladi, odam ekrandagi joyga bosadi — ekran rasmi (o'sha joy qizil doirada) va joy nomi
 *    qo'shiladi, matn ixtiyoriy bo'ladi;
 *  - xato xabaridagi «Xabar berish» — oyna xato matni bilan ochiladi;
 *  - qurilma, ilova/sayt, ekran o'lchami va oxirgi xatolar o'zi qo'shiladi.
 */
export default function FeedbackSheet({
  open,
  onOpenChange,
  returnFocus,
  preset,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** yopilganda fokus tilchaga qaytadi (klaviatura bilan ishlaydiganlar uchun) */
  returnFocus: RefObject<HTMLButtonElement | null>;
  preset: SheetPreset | null;
}) {
  const { t } = useT();
  const setOpen = onOpenChange;
  const [kind, setKind] = useState<FeedbackKind>("suggestion");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [shot, setShot] = useState<string | null>(null);
  const [pointing, setPointing] = useState<null | "pick" | "capturing">(null);
  const [pending, startTransition] = useTransition();
  // ekran o'lchami — oyna ochilgan paytda (klaviatura chiqmasdan oldin)
  const viewport = useRef<string | null>(null);
  useEffect(() => {
    if (open) viewport.current = `${window.innerWidth}x${window.innerHeight}`;
  }, [open]);
  const path = usePathname();
  const query = useSearchParams()?.toString();
  const attached = !!(shot || target || error);
  const ready = message.trim().length >= FEEDBACK_MESSAGE_MIN || attached;

  // «Xabar berish» (xato xabaridan): shikoyat, xato matni bilan — har yangi chaqiruvda bir marta
  const [appliedN, setAppliedN] = useState<number | null>(null);
  if (preset && preset.n !== appliedN) {
    setAppliedN(preset.n);
    setKind("complaint");
    setError(preset.error ?? null);
  }

  const submit = () => {
    if (!ready || pending) return;
    startTransition(async () => {
      const page = query ? `${path}?${query}` : path;
      const context: FeedbackContext = { ...autoContext(viewport.current), ...(target ? { target } : {}), ...(error ? { error } : {}) };
      const res = await callAction(() => submitFeedback({ kind, message, contact, page, website, context, shot: shot ?? undefined }));
      if (!res.ok) {
        toast.error(t(`common.errors.${res.error}`), undefined, { report: false });
        return;
      }
      toast.success(t("common.feedback.sent"));
      setOpen(false);
      setMessage("");
      setContact("");
      setKind("suggestion");
      setError(null);
      setTarget(null);
      setShot(null);
    });
  };

  const startPointing = () => {
    setOpen(false);
    // oyna yopilish animatsiyasi tugasin — rasmga tushmasin
    window.setTimeout(() => setPointing("pick"), 260);
  };
  const cancelPointing = useCallback(() => {
    setPointing(null);
    setOpen(true);
  }, [setOpen]);

  const pick = async (x: number, y: number) => {
    if (pointing !== "pick") return;
    setPointing("capturing");
    const under = document.elementsFromPoint(x, y).find((el) => !el.closest("[data-shot-skip]")) ?? null;
    const desc = describeTarget(under);
    let url: string | null = null;
    try {
      const lib = await import("modern-screenshot");
      url = (await captureViewport(lib, { x, y })).dataUrl;
    } catch (e) {
      console.warn("[feedback] capture", e instanceof Error ? e.message : e);
    }
    setTarget({ label: desc?.label ?? "", tag: desc?.tag ?? "", x: Math.round(x), y: Math.round(y) });
    setShot(url);
    setPointing(null);
    setOpen(true);
  };

  useEffect(() => {
    if (pointing !== "pick") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancelPointing();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pointing, cancelPointing]);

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
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <Sheet
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (!pointing) returnFocus.current?.focus();
          }}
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

          {error ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 p-3" data-feedback-error>
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">{t("common.feedback.error_attached")}</p>
                <p className="mt-0.5 break-words text-muted-foreground">{error}</p>
              </div>
              <button type="button" onClick={() => setError(null)} aria-label={t("common.actions.remove")} className="tap-target relative -m-1 rounded-md p-1 text-muted-foreground hover:bg-secondary">
                <X className="size-4" />
              </button>
            </div>
          ) : null}

          {target ? (
            <div className="mt-4 flex gap-3 rounded-xl border border-border p-2.5" data-feedback-target>
              {shot ? (
                // eslint-disable-next-line @next/next/no-img-element -- brauzerda chizilgan data: rasm
                <img src={shot} alt={t("common.feedback.point_alt")} className="h-32 w-auto max-w-[45%] shrink-0 rounded-lg border border-border object-cover object-top" data-feedback-shot />
              ) : null}
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">{t("common.feedback.point_done")}</p>
                {target.label ? <p className="mt-0.5 line-clamp-2 break-words text-muted-foreground">«{target.label}»</p> : null}
                <p className="mt-1 text-xs text-muted-foreground">{shot ? t("common.feedback.point_privacy") : t("common.feedback.point_failed")}</p>
                <div className="mt-1.5 flex flex-wrap gap-x-1">
                  <Button size="sm" variant="ghost" className="-ml-2 text-primary-ink" onClick={startPointing}>
                    {t("common.feedback.point_redo")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-muted-foreground"
                    onClick={() => {
                      setTarget(null);
                      setShot(null);
                    }}
                  >
                    {t("common.actions.remove")}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <Button variant="outline" fullWidth onClick={startPointing} data-feedback-point>
                <Crosshair className="size-4" aria-hidden />
                {t("common.feedback.point_button")}
              </Button>
              <p className="mt-1.5 text-xs text-muted-foreground">{t("common.feedback.point_button_hint")}</p>
            </div>
          )}

          <Field label={attached ? t("common.feedback.message_label_optional") : t("common.feedback.message_label")} htmlFor="feedback-message" className="mt-4">
            <Textarea
              id="feedback-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={FEEDBACK_MESSAGE_MAX}
              placeholder={t(`common.feedback.placeholder_${kind}`)}
              className="min-h-[96px]"
            />
          </Field>
          <Field label={t("common.feedback.contact_label")} hint={t("common.feedback.contact_hint")} htmlFor="feedback-contact" className="mt-3">
            <Input id="feedback-contact" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={FEEDBACK_CONTACT_MAX} autoComplete="tel" inputMode="text" />
          </Field>
          {/* spam tuzog'i: odamga ko'rinmaydi va klaviatura bilan ham tushilmaydi */}
          <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px opacity-0" />
        </Sheet>
      </Dialog>

      {pointing
        ? createPortal(
            <>
              {/* butun ekran: bosilgan joy tanlanadi (sahifadagi tugma ishlamaydi, sahifani surish mumkin); rasmga tushmaydi */}
              <div
                data-shot-skip
                data-feedback-overlay
                aria-hidden
                className={cn("fixed inset-0 z-[95]", pointing === "pick" ? "cursor-crosshair" : "cursor-wait")}
                onClick={(e) => void pick(e.clientX, e.clientY)}
              />
              <div data-shot-skip role="status" className="pointer-events-none fixed inset-x-3 top-3 z-[96] mx-auto flex max-w-md items-center gap-3 rounded-xl bg-foreground py-1.5 pl-4 pr-1.5 text-background shadow-lg">
                {pointing === "capturing" ? <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden /> : <Crosshair className="size-5 shrink-0" aria-hidden />}
                <p className="flex-1 py-2 text-sm font-semibold">{pointing === "capturing" ? t("common.feedback.point_capturing") : t("common.feedback.point_hint")}</p>
                {pointing === "pick" ? (
                  <button type="button" onClick={cancelPointing} className="pointer-events-auto min-h-11 shrink-0 rounded-lg px-3 text-sm font-bold text-background/80 hover:bg-background/10">
                    {t("common.actions.cancel")}
                  </button>
                ) : null}
              </div>
            </>,
            document.body,
          )
        : null}
    </>
  );
}
