"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Phone, Star } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { formatPhone } from "@/lib/format/core";
import { callAction } from "@/lib/action-call";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { addMasterReview, hitMasterListing } from "../actions";

/** Sahifa ochilganda ko'rish hisoblanadi (demo e'londa bazada hisoblanmaydi) */
export function ViewCounter({ id }: { id: string }) {
  useEffect(() => {
    void hitMasterListing({ id, kind: "view" }).catch(() => undefined);
  }, [id]);
  return null;
}

/**
 * Bog'lanish — faqat telefon (ega, 2026-12-17: "tezkor xizmatlar — so'rov, ariza, xat kerak emas; telefon bilan gaplashish
 * kerak, xolos"): tel: havola, bosilganda hisoblanadi.
 */
export function PhoneButton({ id, phone, className }: { id: string; phone: string; className?: string }) {
  const { t } = useT();
  return (
    <a
      href={`tel:${phone}`}
      onClick={() => void hitMasterListing({ id, kind: "phone" }).catch(() => undefined)}
      className={cn(
        "press inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-bold text-primary-foreground hover:bg-primary-hover",
        className,
      )}
      data-masters-phone
    >
      <Phone className="size-5 shrink-0" aria-hidden /> {t("masters.detail.contact")}
      <span className="font-semibold text-primary-foreground/90">· {formatPhone(phone)}</span>
    </a>
  );
}

/** Telefonda: pastda doim ko'rinib turadigan «Bog'lanish» (pastki menyu ustida) */
export function MobileCallBar({ id, phone }: { id: string; phone: string }) {
  return (
    <div
      className="fixed inset-x-0 z-30 border-t border-border/70 bg-card px-4 py-2.5 lg:hidden"
      style={{ bottom: "calc(var(--tabbar-height) + var(--safe-bottom))" }}
      data-masters-call-bar
    >
      <PhoneButton id={id} phone={phone} className="h-12 w-full" />
    </div>
  );
}

const field =
  "h-12 w-full rounded-xl border border-input bg-background px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-ring/25 aria-[invalid=true]:border-destructive";

/** Sharh: 1–5 yulduz + matn; faqat kirgan foydalanuvchi (egasi emas) */
export function ReviewForm({ listingId }: { listingId: string }) {
  const { t } = useT();
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [state, setState] = useState<{
    kind: "idle" | "sending" | "sent" | "error";
    text?: string;
  }>({ kind: "idle" });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rating) return;
    setState({ kind: "sending" });
    const res = await callAction(() =>
      addMasterReview({ listingId, rating, text: text.trim() || undefined }),
    );
    if (res.ok) setState({ kind: "sent" });
    else
      setState({
        kind: "error",
        text:
          res.error === "own"
            ? t("masters.review.own")
            : res.error === "prohibited"
              ? t("masters.review.prohibited")
              : res.error === "blocked"
                ? t("masters.blocked")
                : t("masters.review.error"),
      });
  };

  if (state.kind === "sent") {
    return (
      <p
        className="rounded-xl bg-primary-soft px-4 py-3 font-semibold text-primary-ink"
        role="status"
        data-masters-review-sent
      >
        {t("masters.review.sent")}
      </p>
    );
  }
  return (
    <form
      onSubmit={submit}
      className="space-y-3 rounded-2xl border border-border bg-card p-4"
      data-masters-review
    >
      <p className="text-base font-bold">{t("masters.review.title")}</p>
      <div
        role="radiogroup"
        aria-label={t("masters.review.rating")}
        className="flex gap-1"
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={t("masters.review.star", { n })}
            onClick={() => setRating(n)}
            className="press flex size-11 items-center justify-center rounded-lg hover:bg-secondary"
          >
            <Star
              className={cn(
                "size-7",
                n <= rating ? "text-warning" : "text-border",
              )}
              fill={n <= rating ? "currentColor" : "none"}
              aria-hidden
            />
          </button>
        ))}
      </div>
      <label className="grid gap-1 text-sm font-semibold">
        {t("masters.review.text")}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 1000))}
          rows={3}
          className={cn(field, "h-auto py-2.5")}
        />
      </label>
      {state.kind === "error" ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {state.text}
        </p>
      ) : null}
      <Button
        type="submit"
        disabled={!rating}
        loading={state.kind === "sending"}
        className="h-11 text-base"
      >
        {t("masters.review.send")}
      </Button>
    </form>
  );
}
