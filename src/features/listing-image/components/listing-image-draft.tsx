"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Camera, ImageOff, ImagePlus, Loader2, RefreshCw, RotateCcw, Sparkles } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { AiReportButton } from "@/features/reports/ai-report-button";

/** tekshirish sahifasida yaratilgan rasm: qoralama id (joylashda e'longa biriktiriladi) va manzili */
export interface DraftImage {
  draft: string;
  url: string;
  /** kasbning tayyor rasmi (0093) — qaysi kasbniki; o'zi yaratgan rasmda yo'q */
  preset?: string;
  /** egasining o'zi yuklagan surati (AI emas) */
  own?: true;
}

type Phase = { step: "idle" } | { step: "preset" } | { step: "busy" } | { step: "uploading" } | { step: "error"; code: string; upload?: boolean };

/** Qayta urinish mantiqli bo'lgan xatolar (cheklov va taqiq emas) */
const RETRY = new Set(["generation_failed", "network", "unavailable", "busy", "rate_limited", "provider_unavailable"]);
const KNOWN = new Set(["moderation", "user_limit", "daily_limit", "too_many", "provider_unavailable", "too_large", "bad_image", "upload_moderation"]);
/** yuklanadigan rasm: telefonda kichraytiriladi (tez yuklansin) — server baribir qayta kodlaydi (EXIF ham olib tashlanadi) */
const UPLOAD_MAX_SIDE = 1600;
const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
const UPLOAD_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

async function shrinkPhoto(file: File): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, UPLOAD_MAX_SIDE / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size <= 1_500_000 && UPLOAD_TYPES.has(file.type)) {
      bmp.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * k));
    canvas.height = Math.max(1, Math.round(bmp.height * k));
    const ctx = canvas.getContext("2d");
    if (!ctx) return UPLOAD_TYPES.has(file.type) ? file : null;
    // shaffof PNG — oq fonda (JPEG qora fon bermasin)
    ctx.fillStyle = "rgb(255 255 255)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  } catch {
    // brauzer ochmadi (masalan HEIC) — oddiy rasm bo'lsa o'zi yuboriladi, server tekshiradi
    return UPLOAD_TYPES.has(file.type) ? file : null;
  }
}

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (Math.floor(Math.random() * 16) >> (Number(c) / 4))).toString(16));
}

/**
 * E'lon rasmi — JOYLANISHIDAN OLDIN, tekshirish sahifasida (ega, 2026-11-22: "rasmni e'lon joylashdan oldin yaratish kerak,
 * ma'qul kelsa joylash kerak"). "Rasm yaratish" → AI e'longa mos surat chizadi (20–60 s) → shu yerda ko'rinadi:
 * ma'qul bo'lsa — e'lon shu rasm bilan joylanadi; "Boshqa rasm" — yangisi; "Rasmsiz" — rasm olib tashlanadi.
 * Har "Boshqa rasm" — yangi qoralama (oldingisi tayyor qoladi: yangisi chiqmasa, eski rasm bilan joylash mumkin).
 * Xatodan keyin "Qayta urinish" — o'sha qoralama. Faqat kirgan foydalanuvchiga va rasm modeli sozlangan bo'lsa.
 *
 * Kasb rasmi (ega, 2026-11-27: "har bitta kasbga rasm yaratib olsak, birinchi qo'yib chiqsin — oddiy rasmni tanlab
 * «Joylash» bossa buzilmasin"): kasb tanlangan va uning tayyor rasmi bor bo'lsa — sahifa ochilganda o'sha rasm oldindan
 * qo'yiladi (kutish va xarajat yo'q), "Joylash" kifoya. Rasm yo'q bo'lsa "Rasm yaratish" avval kasb rasmini yaratadi —
 * keyingi odamlarga ham tayyor turadi. "Boshqa rasm" — faqat shu e'lon uchun yangi rasm. "Rasmsiz" bosilsa — shu kasbga
 * qayta qo'yilmaydi.
 */
export function ListingImageDraft({
  entity,
  professionId,
  title,
  value,
  onChange,
  masterCategory = null,
  gender = null,
  auto = true,
  onAuto,
  compact = false,
}: {
  entity: "vacancy" | "worker" | "master";
  professionId: string | null;
  title: string;
  value: DraftImage | null;
  onChange: (next: DraftImage | null) => void;
  /** usta e'loni: xizmat kategoriyasi (rasm sahnasi) */
  masterCategory?: string | null;
  /**
   * Rasmdagi odamning jinsi (ega, 2026-12-16: "erkak bo'lsa erkak, ayol bo'lsa ayol"): ishchi — o'zi tanlagani, vakansiya —
   * talab. Berilmasa: ishchi/usta — profildagi jinsi (serverda), vakansiya — farqi yo'q.
   */
  gender?: "male" | "female" | null;
  /**
   * Ochilganda rasm o'zi qo'yilsin/yaratilsinmi. Ota komponent rasm holatini saqlasa (e'lon kartasi qayta chizilganda,
   * tekshirish ekraniga qaytganda) — false: yaratish qayta boshlanmaydi, «Rasmsiz» va o'z rasmi saqlanadi (2026-12-16)
   */
  auto?: boolean;
  /** rasm o'zi yaratila boshladi (bir marta) — ota komponent eslab qoladi va keyingi ochilishda auto=false beradi */
  onAuto?: () => void;
  /** ixcham ko'rinish (tekshirish ekrani, 2026-12-16: "qisqa, tushunarli"): kichik rasm yonida yozuv, tugmalar bir qatorda */
  compact?: boolean;
}) {
  const { t } = useT();
  const [phase, setPhase] = useState<Phase>({ step: "idle" });
  /** xatodan keyin qayta urinish — o'sha qoralama (va o'sha tur: kasb rasmi yoki alohida) */
  const failed = useRef<{ draft: string; unique: boolean } | null>(null);
  /** "Rasmsiz" bosilgan kasb — uning rasmi qayta qo'yilmaydi */
  const declined = useRef<string | null>(null);
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);
  /**
   * Umumiy rasm kaliti: kasb (ishchi, vakansiya) yoki xizmat turi (usta e'loni — serverda eng yaqin kasbga bog'lanadi).
   * Ega (2026-12-16): "ko'pchilik rasmsiz tashlayapti — avtomatik rasm yaratilsin; tayyor rasm bo'lmasa yaratilsin, keyin
   * o'sha kasbga saqlanib qolsin, keyingi safar o'sha rasm chiqsin".
   */
  const sharedKey = entity === "master" ? (masterCategory ? `master:${masterCategory}` : null) : professionId;
  const shared = !!sharedKey;
  const autoKey = sharedKey ?? `${entity}:own`;
  const fileRef = useRef<HTMLInputElement>(null);
  /** joriy rasm yaratish so'rovi raqami: foydalanuvchi kutmasdan o'z rasmini qo'ysa yoki «Rasmsiz» desa — eski javob e'tiborsiz */
  const gen = useRef(0);
  /** shu kasb/tur uchun avtomatik yaratish boshlangan (bir marta) */
  const autoStarted = useRef<string | null>(null);

  const create = async (opts: { retry?: boolean; unique?: boolean } = {}) => {
    const again = opts.retry && failed.current;
    const draft = again ? failed.current!.draft : newId();
    const unique = again ? failed.current!.unique : !!opts.unique;
    const my = ++gen.current;
    failed.current = null;
    setPhase({ step: "busy" });
    try {
      const res = await fetch("/api/listing-image", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          entity,
          draft,
          professionId,
          title: title.trim().slice(0, 120) || null,
          ...(entity === "master" ? { masterCategory } : {}),
          ...(unique ? { unique: true } : {}),
          ...(gender ? { gender } : {}),
        }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; url?: string; error?: string } | null;
      // kutmasdan o'z rasmini qo'ydi yoki «Rasmsiz» dedi — bu javob endi kerak emas (kasb rasmi baribir saqlangan)
      if (my !== gen.current) return;
      if (data?.ok && data.url) {
        // birinchi yaratilgan rasm — kasbniki (boshqa kasb tanlansa almashtiriladi)
        onChange({ draft, url: data.url, ...(shared && !unique && sharedKey ? { preset: sharedKey } : {}) });
        setPhase({ step: "idle" });
      } else {
        failed.current = { draft, unique };
        setPhase({ step: "error", code: data?.error ?? "generation_failed" });
      }
    } catch {
      if (my !== gen.current) return;
      failed.current = { draft, unique };
      setPhase({ step: "error", code: "network" });
    }
  };

  // kasbning tayyor rasmi — sahifa ochilganda oldindan (bor bo'lsa); yo'q bo'lsa — rasm O'ZI yaratiladi (va kasbga saqlanadi).
  // O'zi tanlagan/yaratgan/yuklagan rasm almashtirilmaydi; «Rasmsiz» bosilgan kasbga qayta qo'yilmaydi
  useEffect(() => {
    const current = valueRef.current;
    if (!auto || declined.current === autoKey) return;
    if (current && (!current.preset || current.preset === sharedKey)) return;
    const startAuto = () => {
      if (autoStarted.current === autoKey || valueRef.current || declined.current === autoKey) return;
      autoStarted.current = autoKey;
      onAuto?.();
      void create();
    };
    let alive = true;
    // effektdan keyingi navbatda (holat effekt ichida sinxron o'zgarmasin)
    const timer = window.setTimeout(() => {
      if (!alive) return;
      if (!shared) return startAuto();
      const draft = newId();
      setPhase({ step: "preset" });
      fetch("/api/listing-image", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ entity, draft, professionId, ...(entity === "master" ? { masterCategory } : {}), preset: true }),
      })
        .then((r) => r.json().catch(() => null) as Promise<{ ok?: boolean; url?: string; error?: string } | null>)
        .then((data) => {
          if (!alive) return;
          if (data?.ok && data.url) {
            onChange({ draft, url: data.url, preset: sharedKey ?? undefined });
            setPhase({ step: "idle" });
            return;
          }
          // boshqa kasbning oldindan qo'yilgan rasmi qolmasin
          if (current?.preset) onChange(null);
          setPhase((p) => (p.step === "preset" ? { step: "idle" } : p));
          // tayyor rasm yo'q — o'zi yaratiladi (kasb rasmi bo'lib saqlanadi)
          if (data?.error === "no_preset") startAuto();
        })
        .catch(() => alive && setPhase((p) => (p.step === "preset" ? { step: "idle" } : p)));
    }, 0);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // onChange va create — ota komponentning yangi funksiyasi har renderda; faqat kasb almashganda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entity, autoKey, shared]);

  // «O'z rasmingizni yuklash» (ega, 2026-12-16): galereya yoki kamera → kichraytiriladi → serverda tekshiriladi → qoralama
  const pick = () => fileRef.current?.click();
  const upload = async (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    // yaratilayotgan rasm kutilmaydi — o'z rasmi ustun
    gen.current++;
    failed.current = null;
    setPhase({ step: "uploading" });
    const blob = await shrinkPhoto(file);
    if (!blob) return setPhase({ step: "error", code: "bad_image", upload: true });
    if (blob.size > UPLOAD_MAX_BYTES) return setPhase({ step: "error", code: "too_large", upload: true });
    const draft = newId();
    const form = new FormData();
    form.set("entity", entity);
    form.set("draft", draft);
    form.set("file", blob, "photo.jpg");
    try {
      const res = await fetch("/api/listing-image/upload", { method: "POST", body: form });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; url?: string; error?: string } | null;
      if (data?.ok && data.url) {
        onChange({ draft, url: data.url, own: true });
        setPhase({ step: "idle" });
      } else setPhase({ step: "error", code: data?.error ?? "generation_failed", upload: true });
    } catch {
      setPhase({ step: "error", code: "network", upload: true });
    }
  };

  const remove = () => {
    // «Rasmsiz» — shu kasbga rasm qayta qo'yilmaydi va o'zi yaratilmaydi; yaratilayotgani kutilmaydi
    declined.current = autoKey;
    gen.current++;
    setPhase({ step: "idle" });
    onChange(null);
  };

  const state =
    phase.step === "busy" || phase.step === "uploading" ? "busy" : phase.step === "preset" ? "preset" : phase.step === "error" ? "error" : value ? "ready" : "ask";
  const uploading = phase.step === "uploading";
  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-sm" data-listing-image={state} aria-live="polite">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => void upload(e.currentTarget.files?.[0])}
        data-listing-image-file
      />
      {state === "ask" ? (
        <>
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-ink" aria-hidden>
              <ImagePlus className="size-6" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold leading-snug">{t("easy.listing_image.ask_title")}</h2>
              <p className="mt-1 text-sm leading-snug text-muted-foreground">{t("easy.listing_image.ask_desc")}</p>
            </div>
          </div>
          <div className="mt-4 grid gap-2">
            <Button type="button" variant="outline" size="lg" fullWidth className="text-base" onClick={pick} data-listing-image-upload>
              <Camera className="size-5" aria-hidden /> {t("easy.listing_image.upload")}
            </Button>
            <Button type="button" size="lg" fullWidth className="text-base" onClick={() => create()} data-listing-image-create>
              <Sparkles className="size-5" aria-hidden /> {t("easy.listing_image.create")}
            </Button>
          </div>
        </>
      ) : null}

      {state === "preset" ? (
        <div className={cn("flex aspect-[3/2] items-center justify-center rounded-lg bg-secondary motion-safe:animate-pulse", compact ? "w-32" : "w-full")} aria-busy>
          <Loader2 className="size-7 animate-spin text-muted-foreground" aria-hidden />
          <span className="sr-only">{t("common.labels.loading")}</span>
        </div>
      ) : null}

      {state === "busy" ? (
        <div className="space-y-3">
          <div className={cn(compact && "flex items-center gap-3")}>
            <div className={cn("flex aspect-[3/2] shrink-0 items-center justify-center rounded-lg bg-secondary motion-safe:animate-pulse", compact ? "w-32" : "w-full")}>
              <Loader2 className="size-8 animate-spin text-primary-ink" aria-hidden />
            </div>
            <div className={cn("min-w-0", !compact && "mt-3 space-y-3")}>
              <p className={cn("font-semibold", compact ? "text-sm" : "text-base")}>{t(uploading ? "easy.listing_image.upload_busy" : "easy.listing_image.busy")}</p>
              <p className="text-sm text-muted-foreground">{t(uploading ? "easy.listing_image.upload_note" : "easy.listing_image.busy_auto_note")}</p>
            </div>
          </div>
          {/* kutmasdan: o'z rasmi yoki rasmsiz (ega, 2026-12-16: "yonida rasmsiz, o'z rasmimni joylash") */}
          {uploading ? null : (
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" size="lg" className="text-base" onClick={pick} data-listing-image-upload>
                <Camera className="size-5" aria-hidden /> {t("easy.listing_image.upload_short")}
              </Button>
              <Button type="button" variant="ghost" size="lg" className="text-base" onClick={remove} data-listing-image-remove>
                <ImageOff className="size-5" aria-hidden /> {t("easy.listing_image.remove")}
              </Button>
            </div>
          )}
        </div>
      ) : null}

      {state === "ready" && value && compact ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- ochiq bucket'dagi tayyor JPEG */}
            <img src={value.url} alt={t("easy.listing_image.done_alt")} width={1536} height={1024} className="aspect-[3/2] w-32 shrink-0 rounded-lg border border-border object-cover" data-listing-image-preview />
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-success">{t("easy.listing_image.ready")}</p>
              {value.preset ? <p className="text-sm text-muted-foreground" data-listing-image-preset>{t("easy.listing_image.preset_note")}</p> : null}
              {value.own ? <p className="text-sm text-muted-foreground" data-listing-image-own>{t("easy.listing_image.own_note")}</p> : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="h-11 px-3 text-sm" onClick={() => create({ unique: true })} data-listing-image-again>
              <RefreshCw className="size-4" aria-hidden /> {t("easy.listing_image.again")}
            </Button>
            <Button type="button" variant="outline" className="h-11 px-3 text-sm" onClick={pick} data-listing-image-upload>
              <Camera className="size-4" aria-hidden /> {t("easy.listing_image.upload_short")}
            </Button>
            <Button type="button" variant="ghost" className="h-11 px-3 text-sm" onClick={remove} data-listing-image-remove>
              <ImageOff className="size-4" aria-hidden /> {t("easy.listing_image.remove")}
            </Button>
          </div>
          {value.own ? null : <AiReportButton kind="listing_image" content={value.url} />}
        </div>
      ) : null}

      {state === "ready" && value && !compact ? (
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- ochiq bucket'dagi tayyor JPEG */}
          <img src={value.url} alt={t("easy.listing_image.done_alt")} width={1536} height={1024} className="aspect-[3/2] w-full rounded-lg border border-border object-cover" data-listing-image-preview />
          <p className="text-base font-semibold text-success">{t("easy.listing_image.ready")}</p>
          {value.preset ? <p className="-mt-2 text-sm text-muted-foreground" data-listing-image-preset>{t("easy.listing_image.preset_note")}</p> : null}
          {value.own ? <p className="-mt-2 text-sm text-muted-foreground" data-listing-image-own>{t("easy.listing_image.own_note")}</p> : null}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" size="lg" className="text-base" onClick={() => create({ unique: true })} data-listing-image-again>
              <RefreshCw className="size-5" aria-hidden /> {t("easy.listing_image.again")}
            </Button>
            <Button type="button" variant="outline" size="lg" className="text-base" onClick={pick} data-listing-image-upload>
              <Camera className="size-5" aria-hidden /> {t("easy.listing_image.upload_short")}
            </Button>
          </div>
          <Button type="button" variant="ghost" size="lg" fullWidth className="text-base" onClick={remove} data-listing-image-remove>
            <ImageOff className="size-5" aria-hidden /> {t("easy.listing_image.remove")}
          </Button>
          {/* Google Play: AI natijasi haqida ilova ichidan xabar berish (0092) — o'zi yuklagan suratda emas */}
          {value.own ? null : <AiReportButton kind="listing_image" content={value.url} />}
        </div>
      ) : null}

      {phase.step === "error" ? (
        <div className="space-y-3">
          <p className="text-base">{t(`easy.listing_image.error_${KNOWN.has(phase.code) ? phase.code : "generic"}`)}</p>
          <div className="flex flex-wrap gap-2">
            {phase.upload ? (
              <Button type="button" variant="outline" className="h-11 text-base" onClick={pick} data-listing-image-upload>
                <Camera className="size-5" aria-hidden /> {t("easy.listing_image.upload_other")}
              </Button>
            ) : RETRY.has(phase.code) ? (
              <Button type="button" variant="outline" className="h-11 text-base" onClick={() => create({ retry: true })} data-listing-image-retry>
                <RotateCcw className="size-5" aria-hidden /> {t("easy.listing_image.retry")}
              </Button>
            ) : phase.code === "moderation" ? (
              <Button type="button" variant="outline" className="h-11 text-base" onClick={() => create({ unique: true })} data-listing-image-again>
                <RefreshCw className="size-5" aria-hidden /> {t("easy.listing_image.again")}
              </Button>
            ) : null}
            <Button type="button" variant="ghost" className="h-11 text-base" onClick={() => setPhase({ step: "idle" })}>
              {value ? t("easy.listing_image.keep") : t("easy.listing_image.skip")}
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
