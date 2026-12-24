"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Pencil, Plus, Search, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { callAction } from "@/lib/action-call";
import { formatPhone } from "@/lib/format/core";
import { normalizePhone } from "@/lib/format/phone";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import type { District, Region } from "@/lib/reference";
import { PhoneInput } from "@/features/post/components/inputs";
import { publishMasterQuick } from "../actions";
import { DictationPanel, MicButton } from "@/features/voice/voice-button";
import { useDictation } from "@/features/voice/use-dictation";
import { understandMasterQuery } from "../understand";
import { wantsJob, workerListingHref } from "../trade";
import { suggestServices, type Suggestion } from "../suggest";
import type { CatalogGroup, CatalogService } from "../catalog";
import type { MasterCategory } from "../types";
import { CategoryIcon } from "./category-icon";
import { PhotosUpload } from "./photos-upload";
import { ListingImageDraft, type DraftImage } from "@/features/listing-image/components/listing-image-draft";

/**
 * Xizmat e'loni — bittadan savol (ega, 2026-12-23: «xizmatlarni reklama qilish juda qiyin bo'lib ketgan, o'ta ortiqcha
 * narsalar bor — hammasini saralab, eng oson usulga keltir»). Vakansiya yo'riqchisi kabi:
 *  1) «Qanday xizmat ko'rsatasiz?» — yozadi yoki aytadi, pastda aniq xizmatlar (bittasini bosadi) yoki «shu nom bilan»;
 *     uzun ro'yxat (31 tur) va AI tayyorlash yo'q;
 *  2) «Qayerda ishlaysiz?» — katta tugmalar; 3) «Qaysi tumanda?» — tugmalar, «Hamma tumanlar»;
 *  4–5) ism va telefon — faqat profilda yo'q bo'lsa so'raladi;
 *  «Hammasi to'g'rimi?» — ixcham qatorlar (bosilsa o'zgartiriladi), e'lon rasmi o'zi, izoh va ish rasmlari — yig'ilgan
 *  «Qo'shimcha», sariq «E'lon joylash». Ilgari: 5 oyna, 31 turli ro'yxat, xizmat tugmalari, AI matn va savollar.
 */

type Step = "service" | "region" | "district" | "name" | "phone" | "done";

/** tayyor xizmatlar (bo'limdan kelganda) — ko'pi bilan shuncha tugma */
const PRESET_MAX = 6;
/** xizmat nomi shundan uzun bo'lmaydi; uzunroq gap (ko'pincha ovoz bilan) — izoh: ustaning o'z so'zi e'lon matniga */
const NAME_MAX = 40;
const LONG_WORDS = 6;

export function MasterWizard({
  userId,
  categories,
  catalog: serviceCatalog,
  regions,
  districts,
  defaults,
  fromWorker = false,
  workerHref = workerListingHref(),
  imageEnabled = false,
}: {
  /** «Ish qidiryapman»da usta kasbi tanlangan (trade.ts) — nima uchun bu yerdaligi va qaytish yo'li ko'rsatiladi */
  fromWorker?: boolean;
  /** «Ish qidiryapman» e'loniga qaytish havolasi */
  workerHref?: string;
  userId: string;
  categories: MasterCategory[];
  /** bo'limlar (endi oynada ro'yxat ko'rsatilmaydi — moslik uchun qabul qilinadi) */
  groups?: CatalogGroup[];
  catalog: CatalogService[];
  regions: Region[];
  districts: District[];
  defaults: {
    firstName: string;
    lastName: string;
    phone: string | null;
    category: string | null;
  };
  /** AI rasm modeli sozlangan (ega, 2026-11-23: "ustalarda ham rasm yaratish bo'lsin") */
  imageEnabled?: boolean;
}) {
  const { t, name } = useT();
  const router = useRouter();
  const preset = categories.find((c) => c.slug === defaults.category) ?? null;
  // ism va telefon profilda bo'lsa — so'ralmaydi (tekshirish ekranida ko'rinadi, o'zgartirsa bo'ladi)
  const [askName] = useState(defaults.firstName.trim().length < 2);
  const [askPhone] = useState(!normalizePhone(defaults.phone ?? ""));
  const [step, setStep] = useState<Step>("service");
  const [history, setHistory] = useState<Step[]>([]);
  /** tekshirish ekranidan bitta javobni o'zgartirish — javobdan keyin yana tekshirishga */
  const [editing, setEditing] = useState(false);
  const [categoryId, setCategoryId] = useState(preset?.id ?? "");
  const [service, setService] = useState("");
  const [about, setAbout] = useState("");
  const [typed, setTyped] = useState("");
  const [regionId, setRegionId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [firstName, setFirstName] = useState(defaults.firstName);
  const [lastName] = useState(defaults.lastName); // familiya so'ralmaydi (ega, 2026-12-01) — bor bo'lsa saqlanadi
  const [phone, setPhone] = useState(defaults.phone ?? "+998 ");
  const [photos, setPhotos] = useState<string[]>([]);
  const [image, setImage] = useState<DraftImage | null>(null);
  const [imageFor, setImageFor] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState(false);
  const dictation = useDictation({ onAutoStop: (v) => setTyped(v.slice(0, 600)) });

  const category = categories.find((c) => c.id === categoryId) ?? null;
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const servicesOf = (id: string) => serviceCatalog.filter((s) => s.category_id === id).map((s) => name(s));
  const hasDistricts = (rid: string) => districts.some((d) => d.region_id === rid);
  const region = regions.find((r) => r.id === regionId) ?? null;
  const district = districts.find((d) => d.id === districtId) ?? null;

  const order: Step[] = ["service", "region", ...(!regionId || hasDistricts(regionId) ? (["district"] as Step[]) : []), ...(askName ? (["name"] as Step[]) : []), ...(askPhone ? (["phone"] as Step[]) : [])];

  const move = (to: Step) => {
    setErr(null);
    setHistory((h) => [...h, step]);
    if (to === "done") setEditing(false);
    setStep(to);
    window.scrollTo({ top: 0 });
  };
  /** keyingi savol: tumani bo'lmagan hudud — tuman so'ralmaydi; o'zgartirishda — darhol tekshirishga */
  const advance = (from: Step, rid = regionId) => {
    if (editing) return move(from === "region" && hasDistricts(rid) ? "district" : "done");
    const all: Step[] = ["service", "region", "district", ...(askName ? (["name"] as Step[]) : []), ...(askPhone ? (["phone"] as Step[]) : [])];
    const nextStep = all.slice(all.indexOf(from) + 1).find((s) => s !== "district" || hasDistricts(rid));
    move(nextStep ?? "done");
  };
  const back = () => {
    setErr(null);
    const prev = history.at(-1);
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setStep(prev);
  };
  const edit = (s: Step) => () => {
    setEditing(true);
    move(s);
  };

  // 1-savol: yozilgani bo'yicha aniq xizmatlar
  const query = typed.replace(/\s+/g, " ").trim();
  const long = query.length > NAME_MAX || query.split(" ").filter((w) => w.length >= 2).length >= LONG_WORDS;
  const suggestions =
    query.length >= 2
      ? suggestServices(
          query,
          categories.map((c) => ({ slug: c.slug, name: name(c), services: servicesOf(c.id) })),
          4,
        )
      : [];
  const pick = (c: MasterCategory, s: string) => {
    setCategoryId(c.id);
    setService(s.slice(0, NAME_MAX));
    // uzun gap (ovoz bilan ko'pincha) — ustaning o'z so'zi: e'lon matniga
    if (long && !about.trim()) setAbout(query.slice(0, 3000));
    advance("service");
  };
  const pickSuggestion = (sg: Suggestion) => {
    const c = bySlug.get(sg.slug);
    if (c) pick(c, sg.service ?? name(c));
  };
  /** ro'yxatda yo'q — yozgani xizmat nomi: kalit so'zdan tur topilsa — o'sha turda, aks holda «Boshqa xizmatlar» */
  const pickOwn = () => {
    if (query.length < 2 || long) return;
    const own = query.charAt(0).toLocaleUpperCase("uz") + query.slice(1);
    const guess = understandMasterQuery(
      query,
      categories.map((c) => c.slug),
    ).category;
    const c = (guess && bySlug.get(guess)) || bySlug.get("other") || preset;
    if (!c) return setErr(t("masters.wizard.type_unknown"));
    pick(c, own);
  };

  const publish = async () => {
    if (!category || !service) return edit("service")();
    if (!regionId) return edit("region")();
    if (firstName.trim().length < 2) return edit("name")();
    if (!normalizePhone(phone)) return edit("phone")();
    setBusy(true);
    setErr(null);
    const res = await callAction(() =>
      publishMasterQuick({
        categoryId,
        services: [service],
        firstName,
        lastName,
        regionId,
        districtId: districtId || null,
        phone: normalizePhone(phone),
        photos,
        imageDraft: image?.draft ?? null,
        description: about.trim().length >= 10 ? about.trim() : null,
      }),
    );
    if (!res.ok || !res.data) {
      setBusy(false);
      const code = res.ok ? "generic" : res.error;
      setErr(
        t(
          code === "prohibited"
            ? "masters.form.errors.prohibited"
            : code === "blocked"
              ? "masters.blocked"
              : code === "rate_limited"
                ? "masters.form.errors.rate_limited"
                : "masters.form.errors.generic",
        ),
      );
      return;
    }
    if (res.data.status === "active") {
      router.push(`/ustalar/qidiruv?k=${encodeURIComponent(res.data.categorySlug)}&joylandi=1`);
      return;
    }
    setBusy(false);
    setReview(true);
  };

  if (review) {
    return (
      <div className="rounded-2xl border-2 border-primary/40 bg-primary-soft/60 p-6 text-center" role="status" data-master-wizard-review>
        <Clock3 className="mx-auto size-14 text-primary-ink" aria-hidden />
        <h2 className="mt-3 text-2xl font-extrabold">{t("masters.wizard.review_title")}</h2>
        <p className="mx-auto mt-2 max-w-md text-base text-foreground/80">{t("masters.wizard.review_desc")}</p>
        <Button className="mt-5 h-12 text-base" onClick={() => router.push("/ustalar/kabinet")}>
          {t("masters.wizard.to_cabinet")}
        </Button>
      </div>
    );
  }

  const choices = (items: { key: string; label: string; run: () => void; on?: boolean; wide?: boolean }[]) => (
    <ul className="grid grid-cols-2 gap-2" data-master-choices>
      {items.map((c) => (
        <li key={c.key} className={cn("flex", c.wide && "col-span-2")}>
          <button
            type="button"
            onClick={c.run}
            aria-pressed={!!c.on}
            data-master-choice={c.key}
            className={cn(
              "press flex min-h-14 w-full items-center justify-center rounded-2xl border-2 px-3 py-2 text-center text-base font-semibold leading-snug [overflow-wrap:anywhere]",
              c.on ? "border-primary bg-primary-soft text-primary-ink" : "border-border bg-card hover:border-primary/60",
            )}
          >
            {c.label}
          </button>
        </li>
      ))}
    </ul>
  );
  const nextButton = (disabled: boolean) => (
    <Button type="submit" size="xl" fullWidth className="h-14 text-lg" disabled={disabled} data-master-next>
      {t("masters.wizard.next")} <ArrowRight className="size-5" aria-hidden />
    </Button>
  );

  let title = "";
  let hint: string | null = null;
  let body: ReactNode = null;

  if (step === "service") {
    title = t("masters.wizard.q_category");
    hint = preset && !query ? t("masters.guide.preset_hint", { category: name(preset) }) : t("masters.guide.service_hint");
    const presetServices = preset && !query ? servicesOf(preset.id).slice(0, PRESET_MAX) : [];
    const jobHint = !fromWorker && wantsJob(query);
    body = (
      <div className="space-y-4">
        {fromWorker ? (
          <div className="rounded-2xl border border-primary/30 bg-primary-soft/40 p-4" role="note" data-master-from-worker>
            <p className="text-base font-bold leading-snug">{t("masters.guide.from_worker_title")}</p>
            <p className="mt-1 text-base text-foreground/80">{t("masters.guide.from_worker_desc")}</p>
            <Link href={workerHref} className="press mt-2 inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary-ink underline-offset-4 hover:underline" data-master-want-job>
              {t("masters.guide.want_job")} <ChevronRight className="size-4" aria-hidden />
            </Link>
          </div>
        ) : null}
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (suggestions[0]) pickSuggestion(suggestions[0]);
            else pickOwn();
          }}
          data-master-wizard-type
        >
          {dictation.phase !== "idle" ? <DictationPanel dictation={dictation} attr="master" onStop={(v) => setTyped(v.slice(0, 600))} onSend={(v) => setTyped(v.slice(0, 600))} /> : null}
          <div
            className={cn(
              "flex items-start gap-1 rounded-2xl border-2 border-input bg-card p-1.5 shadow-sm transition-colors focus-within:border-primary",
              dictation.phase !== "idle" && "hidden",
            )}
          >
            <Search className="ml-2 mt-3.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
            <Textarea
              id="master-type"
              rows={2}
              value={typed}
              onChange={(e) => setTyped(e.target.value.slice(0, 600))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              aria-label={t("masters.wizard.q_category")}
              placeholder={t("masters.guide.placeholder")}
              className="min-h-14 flex-1 resize-none border-0 bg-transparent px-2 py-2.5 text-lg shadow-none focus-visible:ring-0"
              maxLength={600}
              enterKeyHint="go"
              autoComplete="off"
              autoFocus
              aria-controls={query.length >= 2 ? "master-type-results" : undefined}
              data-master-type
            />
            {typed ? (
              <button
                type="button"
                onClick={() => setTyped("")}
                aria-label={t("common.actions.clear")}
                className="press grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-secondary"
                data-master-type-clear
              >
                <X className="size-5" aria-hidden />
              </button>
            ) : (
              <MicButton dictation={dictation} attr="master" />
            )}
          </div>
        </form>

        {jobHint ? (
          <div className="rounded-2xl border border-highlight/60 bg-highlight/15 p-4" role="note" data-master-job-hint>
            <p className="text-base font-bold leading-snug">{t("masters.guide.job_hint_title")}</p>
            <p className="mt-1 text-base text-foreground/80">{t("masters.guide.job_hint_desc")}</p>
            <Link href={workerHref} className="press mt-3 inline-flex min-h-12 items-center gap-2 rounded-xl bg-highlight px-4 text-base font-bold text-highlight-foreground hover:bg-highlight-hover" data-master-to-worker>
              {t("masters.guide.job_hint_button")} <ArrowRight className="size-5" aria-hidden />
            </Link>
          </div>
        ) : null}
        {query.length >= 2 ? (
          <section id="master-type-results" aria-live="polite" className="space-y-2" data-master-suggest>
            <p className="text-sm font-semibold text-muted-foreground">
              {suggestions.length ? t("masters.wizard.suggest_title") : long ? t("masters.guide.too_long") : t("masters.wizard.none_found")}
            </p>
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              {suggestions.map((sg) => {
                const c = bySlug.get(sg.slug);
                if (!c) return null;
                return (
                  <li key={`${sg.slug}|${sg.service ?? ""}`}>
                    <button
                      type="button"
                      onClick={() => pickSuggestion(sg)}
                      className="press flex min-h-16 w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-secondary/60"
                      data-suggest={sg.slug}
                      data-suggest-service={sg.service ?? ""}
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-ink" aria-hidden>
                        <CategoryIcon icon={c.icon} className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-bold leading-snug [overflow-wrap:anywhere]">{sg.service ?? name(c)}</span>
                        <span className="block truncate text-sm text-muted-foreground">{name(c)}</span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                    </button>
                  </li>
                );
              })}
              {/* uzun gap nom bo'la olmaydi — «shu nom bilan» faqat qisqa yozilganda */}
              {!long ? (
                <li>
                  <button type="button" onClick={pickOwn} className="press flex min-h-16 w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-secondary/60" data-suggest-own>
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl border-2 border-dashed border-primary/40 text-primary-ink" aria-hidden>
                      <Plus className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-bold leading-snug [overflow-wrap:anywhere]">{t("masters.wizard.suggest_own", { text: query.slice(0, NAME_MAX) })}</span>
                      <span className="block text-sm text-muted-foreground">{t("masters.wizard.suggest_own_hint")}</span>
                    </span>
                  </button>
                </li>
              ) : null}
            </ul>
          </section>
        ) : presetServices.length && preset ? (
          // bo'lim sahifasidan kelgan — shu bo'limning xizmatlari tugma bo'lib (yozish shart emas)
          choices(presetServices.map((s) => ({ key: s, label: s, run: () => pick(preset, s), on: s === service })))
        ) : null}
        {/* ikki e'lon bir-biriga bog'liq (ega, 2026-12-24): ish qidirayotgan — «Ish qidiryapman»ga */}
        {!fromWorker && !jobHint ? (
          <p className="pt-2 text-base text-muted-foreground" data-master-job-link>
            {t("masters.guide.job_link_q")}{" "}
            <Link href={workerHref} className="font-semibold text-primary-ink underline underline-offset-4">
              {t("masters.guide.job_link")}
            </Link>
          </p>
        ) : null}
      </div>
    );
  } else if (step === "region") {
    title = t("masters.wizard.q_place");
    body = choices(
      regions.map((r) => ({
        key: r.id,
        label: name(r),
        on: r.id === regionId,
        run: () => {
          if (r.id !== regionId) setDistrictId("");
          setRegionId(r.id);
          advance("region", r.id);
        },
      })),
    );
  } else if (step === "district") {
    title = t("masters.guide.q_district");
    hint = region ? name(region) : null;
    body = choices([
      { key: "any", label: t("masters.wizard.district_any"), on: !districtId, wide: true, run: () => (setDistrictId(""), advance("district")) },
      ...districts
        .filter((d) => d.region_id === regionId)
        .map((d) => ({ key: d.id, label: name(d), on: d.id === districtId, run: () => (setDistrictId(d.id), advance("district")) })),
    ]);
  } else if (step === "name") {
    title = t("masters.guide.q_name");
    hint = t("masters.guide.name_hint");
    body = (
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (firstName.trim().length >= 2) advance("name");
        }}
      >
        <Input
          value={firstName}
          onChange={(e) => setFirstName(e.target.value.slice(0, 40))}
          aria-label={t("masters.wizard.first_name")}
          placeholder={t("masters.wizard.first_name")}
          autoComplete="given-name"
          autoFocus
          className="h-14 text-lg"
          data-master-name
        />
        {nextButton(firstName.trim().length < 2)}
      </form>
    );
  } else if (step === "phone") {
    title = t("masters.wizard.phone");
    hint = t("masters.wizard.phone_note");
    body = (
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (normalizePhone(phone)) advance("phone");
        }}
      >
        <label htmlFor="mw-phone" className="sr-only">
          {t("masters.wizard.phone")}
        </label>
        <PhoneInput id="mw-phone" value={phone} onChange={setPhone} />
        {nextButton(!normalizePhone(phone))}
      </form>
    );
  } else {
    title = t("easy.vguide.done_title");
    hint = t("easy.vguide.done_hint");
    const row = (s: Step, label: string, value: ReactNode) => (
      <li data-master-row={s}>
        <button
          type="button"
          onClick={edit(s)}
          aria-label={`${label}: ${t("masters.wizard.change")}`}
          className="press flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left hover:bg-secondary/60"
          data-master-edit={s}
        >
          <span className="w-24 shrink-0 text-sm leading-tight text-muted-foreground">{label}</span>
          <span className="min-w-0 flex-1 text-base font-semibold leading-snug [overflow-wrap:anywhere]">{value}</span>
          <Pencil className="size-4 shrink-0 text-primary-ink" aria-hidden />
        </button>
      </li>
    );
    const place = [region ? name(region) : "", district ? name(district) : ""].filter(Boolean).join(", ");
    const imageKey = `${categoryId}:${service}`;
    const extras = [about.trim() ? t("masters.guide.more_about") : null, photos.length ? t("masters.guide.more_photos_n", { count: photos.length }) : null].filter(Boolean).join(" · ");
    body = (
      <div className="space-y-4" data-master-done>
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card" data-master-summary>
          {row(
            "service",
            t("masters.guide.row.service"),
            <>
              <span className="block text-lg font-extrabold">{service}</span>
              {category && name(category) !== service ? <span className="block text-sm font-normal text-muted-foreground">{name(category)}</span> : null}
            </>,
          )}
          {row("region", t("masters.guide.row.place"), place)}
          {row("name", t("masters.guide.row.name"), firstName.trim())}
          {row("phone", t("masters.guide.row.phone"), <span className="tabular">{formatPhone(normalizePhone(phone))}</span>)}
        </ul>

        {/* izoh va ish rasmlari — ixtiyoriy, yig'ilgan (shart emas, keraksiz bo'lsa ko'rinmaydi) */}
        <section className="overflow-hidden rounded-2xl border border-border bg-card" data-master-more-section>
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            className="press flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-secondary/60"
            data-master-more
          >
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold">{t("masters.guide.more")}</span>
              {!moreOpen ? <span className="block truncate text-sm text-muted-foreground">{extras || t("masters.guide.more_hint")}</span> : null}
            </span>
            <ChevronDown className={cn("size-5 shrink-0 text-primary-ink transition-transform", moreOpen && "rotate-180")} aria-hidden />
          </button>
          {moreOpen ? (
            <div className="space-y-4 border-t border-border p-4">
              <div className="space-y-1.5">
                <label htmlFor="mw-about" className="text-base font-bold">
                  {t("masters.guide.about_label")}
                </label>
                <Textarea
                  id="mw-about"
                  rows={4}
                  value={about}
                  onChange={(e) => setAbout(e.target.value.slice(0, 3000))}
                  placeholder={t("masters.guide.about_placeholder")}
                  data-master-about
                />
              </div>
              <PhotosUpload userId={userId} value={photos} onChange={setPhotos} />
            </div>
          ) : null}
        </section>

        {/* e'lon rasmi — o'zi qo'yiladi (vakansiyadagi kabi ixcham) */}
        {imageEnabled ? (
          <ListingImageDraft
            entity="master"
            professionId={null}
            masterCategory={category?.slug ?? null}
            title={service}
            value={image}
            onChange={(next) => (setImageFor(imageKey), setImage(next))}
            auto={imageFor !== imageKey}
            onAuto={() => setImageFor(imageKey)}
            compact
          />
        ) : null}

        {/* e'lon berish — hamma joyda sariq */}
        <Button
          type="button"
          size="xl"
          fullWidth
          className="h-auto min-h-16 whitespace-normal bg-highlight py-2 text-lg font-extrabold text-highlight-foreground hover:bg-highlight-hover"
          onClick={publish}
          loading={busy}
          disabled={busy}
          data-master-wizard-publish
        >
          {!busy ? <Check className="size-6" strokeWidth={3} aria-hidden /> : null} {busy ? t("masters.wizard.publishing") : t("masters.wizard.publish")}
        </Button>
      </div>
    );
  }

  const n = Math.max(1, order.indexOf(step) + 1);
  return (
    <div className="space-y-5" inert={busy || undefined} data-master-wizard data-step={step}>
      <header className="space-y-3">
        <div className="flex items-center gap-2">
          {history.length ? (
            <button
              type="button"
              onClick={back}
              aria-label={t("masters.wizard.back")}
              className="press -ml-2 flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-secondary"
              data-master-wizard-back
            >
              <ChevronLeft className="size-6" aria-hidden />
            </button>
          ) : (
            <Link href="/ustalar" aria-label={t("masters.wizard.back")} className="press -ml-2 flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-secondary">
              <ChevronLeft className="size-6" aria-hidden />
            </Link>
          )}
          <p className="min-w-0 flex-1 truncate text-base font-bold text-primary-ink">{t("masters.guide.title")}</p>
          {/* «2-savol, jami 4 ta» — vakansiyadagi kabi */}
          {step !== "done" ? (
            <span className="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground" data-master-progress>
              {t("easy.vguide.progress_q", { n, total: order.length })}
            </span>
          ) : null}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-border" aria-hidden>
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${step === "done" ? 100 : Math.round(((n - 1) / order.length) * 100) || 4}%` }} />
        </div>
      </header>
      <div>
        <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl" aria-live="polite">
          {title}
        </h1>
        {hint ? (
          <p className="mt-1 text-base text-muted-foreground" data-master-hint>
            {hint}
          </p>
        ) : null}
      </div>
      <div key={step} className="step-forward">
        {body}
      </div>
      {err ? (
        <p className="text-sm font-semibold text-destructive" role="alert">
          {err}
        </p>
      ) : null}
    </div>
  );
}
