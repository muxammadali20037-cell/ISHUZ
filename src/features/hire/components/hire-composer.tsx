"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { callAction } from "@/lib/action-call";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { chooseMode } from "@/features/mode/actions";
import { HIRE_COMPOSER_ID, HIRE_ROLE_COUNT, HIRE_SECTORS, HIRE_TEXT_ID, HIRE_TEXT_MAX, hirePostHref, type HireSectorKey } from "../sectors";

/**
 * Reklamadan kelgan ish beruvchining birinchi va asosiy amali: soha → lavozim (tayyor gap) yoki o'zi yozadi → "Davom etish".
 * Rejim "ish beruvchi" ga o'tkaziladi (ModeGate'dagi "Ha, menga xodim kerak" bilan bir xil) va /post/vacancy?q=… —
 * yordamchi shu gap bilan darhol boshlaydi. Kirish talab qilinmaydi: ro'yxatdan o'tish e'lon tayyor bo'lganda.
 */
export function HireComposer({ initialSector = null }: { initialSector?: HireSectorKey | null }) {
  const { t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [sector, setSector] = useState<HireSectorKey | null>(initialSector);
  const [text, setText] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);

  const pickRole = (n: number) => {
    if (!sector) return;
    setText(t(`welcome.hire.roles.${sector}_${n}_text`));
    // tayyor gapni davom ettirish oson bo'lsin: kursor oxirida ("…kerak, Yunusobod, 5 mln")
    requestAnimationFrame(() => {
      const el = area.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      el.setSelectionRange(el.value.length, el.value.length);
    });
  };

  const submit = () =>
    start(async () => {
      const res = await callAction(() => chooseMode("employer"));
      if (!res.ok) {
        toast.error(t("common.errors.generic"));
        return;
      }
      router.push(hirePostHref(text));
    });

  return (
    <form
      id={HIRE_COMPOSER_ID}
      className="scroll-mt-20 rounded-2xl border border-border bg-card p-4 text-foreground shadow-md sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <h2 className="text-xl font-semibold leading-tight">{t("welcome.hire.composer_label")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("welcome.hire.sector_hint")}</p>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={t("welcome.hire.sector_hint")}>
        {HIRE_SECTORS.map(({ key, icon: Icon }) => {
          const active = sector === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              data-track="home_chip"
              data-track-to={`hire_${key}`}
              onClick={() => setSector(active ? null : key)}
              className={cn(
                "flex min-h-12 items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-left text-sm font-semibold leading-tight transition-colors",
                active ? "border-primary bg-primary-soft text-primary-ink" : "border-border bg-card hover:bg-secondary",
              )}
            >
              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", active ? "bg-card" : "bg-primary-soft text-primary-ink")} aria-hidden>
                <Icon className="size-5" />
              </span>
              <span className="min-w-0">{t(`welcome.hire.sectors.${key}`)}</span>
            </button>
          );
        })}
      </div>

      {sector ? (
        <div className="mt-4">
          <p className="text-sm font-semibold">{t("welcome.hire.roles_hint")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {Array.from({ length: HIRE_ROLE_COUNT }, (_, i) => i + 1).map((n) => {
              const sentence = t(`welcome.hire.roles.${sector}_${n}_text`);
              const chosen = text === sentence;
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => pickRole(n)}
                  className={cn(
                    "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold transition-colors",
                    chosen ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-secondary",
                  )}
                >
                  {t(`welcome.hire.roles.${sector}_${n}`)}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <label htmlFor={HIRE_TEXT_ID} className="mt-4 block text-sm font-semibold">
        {t("welcome.hire.text_label")}
      </label>
      <Textarea
        ref={area}
        id={HIRE_TEXT_ID}
        value={text}
        maxLength={HIRE_TEXT_MAX}
        rows={2}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          // telefonda Enter — yangi qator emas, davom etish (bir gap)
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={t("welcome.hire.placeholder")}
        enterKeyHint="go"
        className="mt-1.5 min-h-20 text-lg"
      />

      <Button
        type="submit"
        size="xl"
        fullWidth
        loading={pending}
        data-track="home_post_vacancy"
        data-track-to="hire"
        className="mt-3 h-auto min-h-14 whitespace-normal py-2 text-lg leading-tight"
      >
        {t("welcome.hire.submit")} <ArrowRight className="size-5" aria-hidden />
      </Button>
      <p className="mt-3 text-center text-sm leading-snug text-muted-foreground">{t("welcome.hire.login_note")}</p>
    </form>
  );
}

/** Yozuv blokiga qaytarish (pastdagi yakuniy blok va yopishqoq tugma) */
export function scrollToHireComposer() {
  document.getElementById(HIRE_COMPOSER_ID)?.scrollIntoView({ behavior: "smooth", block: "start" });
  window.setTimeout(() => document.getElementById(HIRE_TEXT_ID)?.focus({ preventScroll: true }), 450);
}

export function HireJumpButton({ className }: { className?: string }) {
  const { t } = useT();
  return (
    <Button type="button" size="xl" fullWidth className={cn("h-auto min-h-14 whitespace-normal py-2 text-lg leading-tight", className)} onClick={scrollToHireComposer}>
      {t("welcome.hire.cta")} <ArrowRight className="size-5" aria-hidden />
    </Button>
  );
}

/**
 * Telefonda pastki yopishqoq tugma — faqat yozuv bloki ekrandan chiqib ketganda (o'qib pastga tushgan ish beruvchi
 * sahifani tark etmasdan bir bosishda yozuvga qaytadi). Blok ko'rinib turganda — yashirin (ikki xil tugma bo'lmasin).
 */
export function HireStickyCta() {
  const { t } = useT();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = document.getElementById(HIRE_COMPOSER_ID);
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setShow(!!e && !e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card px-4 pb-safe pt-3 shadow-lg transition-transform duration-200 sm:hidden",
        show ? "translate-y-0" : "pointer-events-none translate-y-full",
      )}
      aria-hidden={!show}
    >
      <div className="pb-3">
        <Button type="button" size="xl" fullWidth tabIndex={show ? 0 : -1} className="h-auto min-h-14 whitespace-normal py-2 text-lg leading-tight" onClick={scrollToHireComposer}>
          {t("welcome.hire.cta")} <ArrowRight className="size-5" aria-hidden />
        </Button>
      </div>
    </div>
  );
}
