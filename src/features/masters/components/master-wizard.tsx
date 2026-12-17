"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Clock3, Phone, Plus, RefreshCw, Search, Sparkles, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { formatMoneyShort } from "@/lib/format/core";
import { callAction } from "@/lib/action-call";
import { normalizePhone } from "@/lib/format/phone";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { District, Region } from "@/lib/reference";
import { PhoneInput } from "@/features/post/components/inputs";
import { publishMasterQuick } from "../actions";
import { draftMasterListing } from "../draft-actions";
import type { MasterDraft } from "../draft";
import { DictationPanel, MicButton } from "@/features/voice/voice-button";
import { useDictation } from "@/features/voice/use-dictation";
import { understandMasterQuery } from "../understand";
import { suggestServices, type Suggestion } from "../suggest";
import { groupByCatalog, type CatalogGroup, type CatalogService } from "../catalog";
import { MASTER_SERVICES_MAX, type MasterCategory } from "../types";
import { CategoryIcon } from "./category-icon";
import { PhotosUpload } from "./photos-upload";
import { ListingImageDraft, type DraftImage } from "@/features/listing-image/components/listing-image-draft";

/**
 * Xizmat e'loni — oynama-oyna. 2026-12-16 (ega: "qanaqa qilib qidiradi, qanaqa topadi, tushunmaydi hech kim… ketma-ketlikda,
 * joy-joyida, maksimal udobno; hamma xizmatlar kirsin"): 1-oyna — bitta katta "Xizmatingizni yozing" maydoni: yozayotganda
 * pastda aniq xizmatlar chiqadi ("print" → «Printer ta'miri · Kompyuter va orgtexnika») — bittasini bosadi; ro'yxatda yo'q
 * bo'lsa — «"…" — shu nom bilan joylash». Yozmasa — turlar mavzu guruhlarida (Ta'mir, Texnika, Uy xizmatlari…), har birida
 * misollar. Har oyna tepasida — qadam nomi ("1/5 · Xizmat turi").
 * Avval (2026-11-17): 1) kategoriya (katta plitkalar) → 2) xizmat(lar) → 3) ism-familiya →
 * 4) hudud va telefon → 5) ish namunalari (rasm) → "E'lon joylash". Narx va ish vaqti so'ralmaydi. Joylash — darhol
 * avtomatik tekshiruv bilan; toza bo'lsa — kategoriya sahifasiga ("E'loningiz joylandi").
 */

const TOTAL = 5;

type Errors = Partial<Record<"category" | "services" | "firstName" | "region" | "phone" | "form", string>>;

export function MasterWizard({
  userId,
  categories,
  groups,
  catalog: serviceCatalog,
  regions,
  districts,
  defaults,
  imageEnabled = false,
}: {
  userId: string;
  categories: MasterCategory[];
  /** 0111: bo'limlar va aniq xizmatlar (bazadan — admin o'zgartiradi) */
  groups: CatalogGroup[];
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
  const { t, name, locale } = useT();
  const router = useRouter();
  const preset = categories.find((c) => c.slug === defaults.category) ?? null;
  const [step, setStep] = useState(preset ? 2 : 1);
  const [categoryId, setCategoryId] = useState(preset?.id ?? "");
  const [services, setServices] = useState<string[]>([]);
  const [other, setOther] = useState("");
  const [firstName, setFirstName] = useState(defaults.firstName);
  const [lastName] = useState(defaults.lastName); // familiya so'ralmaydi (ega, 2026-12-01) — bor bo'lsa o'zgarmay saqlanadi
  const [regionId, setRegionId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [phone, setPhone] = useState(defaults.phone ?? "+998 ");
  const [photos, setPhotos] = useState<string[]>([]);
  const [image, setImage] = useState<DraftImage | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState(false);
  /** 1-qadam: kasbini o'zi yozadi (ega, 2026-11-23: "qanday ustaligini qanday yozmasin — tanib topsin") */
  const [typed, setTyped] = useState("");
  /**
   * AI bilan tayyorlangan e'lon (ega, 2026-12-17: master prompt 2-bosqich): usta o'z so'zi bilan yozadi yoki aytadi →
   * tur, xizmatlar, sarlavha, tavsif, tajriba, narx; 2-oynada tekshiradi, tahrirlaydi yoki «Boshqacha yozish».
   */
  const [draft, setDraft] = useState<MasterDraft | null>(null);
  const [drafting, setDrafting] = useState<"" | "make" | "rewrite">("");
  const [answers, setAnswers] = useState<string[]>([]);
  const dictation = useDictation({ onAutoStop: (v) => setTyped(v.slice(0, 600)) });

  const category = categories.find((c) => c.id === categoryId) ?? null;
  const servicesOf = (slug: string) => {
    const c = categories.find((x) => x.slug === slug);
    return c ? serviceCatalog.filter((s) => s.category_id === c.id).map((s) => name(s)) : [];
  };
  const catalog = category ? servicesOf(category.slug) : [];
  // ro'yxatda yo'q, o'zi yozgan xizmatlar ham tanlanganlar qatorida ko'rinadi
  const shown = [...catalog, ...services.filter((s) => !catalog.includes(s))];
  const regionDistricts = districts.filter((d) => d.region_id === regionId);

  const go = (n: number) => {
    setErrors({});
    setStep(n);
    window.scrollTo({ top: 0 });
  };

  const toggle = (s: string) => setServices((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : cur.length < MASTER_SERVICES_MAX ? [...cur, s] : cur));

  const addOther = () => {
    const s = other.replace(/\s+/g, " ").trim().slice(0, 40);
    if (s.length < 2) return;
    if (!services.includes(s) && services.length < MASTER_SERVICES_MAX) setServices([...services, s]);
    setOther("");
  };

  const check = (n: number): Errors => {
    const e: Errors = {};
    if (n === 1 && !categoryId) e.category = t("masters.wizard.need_category");
    if (n === 2 && !services.length && other.trim().length < 2) e.services = t("masters.wizard.need_service");
    if (n === 2 && draft && draft.categoryId === categoryId && (draft.title.trim().length < 3 || draft.description.trim().length < 10))
      e.services = t("masters.wizard.need_text");
    if (n === 3 && firstName.trim().length < 2) e.firstName = t("masters.wizard.need_name");
    if (n === 4) {
      if (!regionId) e.region = t("masters.wizard.need_region");
      if (!normalizePhone(phone)) e.phone = t("masters.wizard.need_phone");
    }
    return e;
  };

  const next = () => {
    if (step === 2 && other.trim().length >= 2) addOther();
    const e = check(step);
    if (Object.keys(e).length) return setErrors(e);
    go(step + 1);
  };

  const publish = async () => {
    for (const n of [1, 2, 3, 4]) {
      const e = check(n);
      if (Object.keys(e).length) {
        go(n);
        setErrors(e);
        return;
      }
    }
    setBusy(true);
    setErrors({});
    const res = await callAction(() =>
      publishMasterQuick({
        categoryId,
        services,
        firstName,
        lastName,
        regionId,
        districtId: districtId || null,
        phone: normalizePhone(phone),
        photos,
        imageDraft: image?.draft ?? null,
        ...(draft && draft.categoryId === categoryId
          ? {
              title: draft.title.trim() || null,
              description: draft.description.trim() || null,
              experienceYears: draft.experienceYears,
              priceFrom: draft.priceFrom,
              priceTo: draft.priceTo,
              workFrom: draft.workFrom,
              workTo: draft.workTo,
              serviceArea: draft.serviceArea,
            }
          : {}),
      }),
    );
    if (!res.ok || !res.data) {
      setBusy(false);
      const code = res.ok ? "generic" : res.error;
      const key =
        code === "prohibited"
          ? "masters.form.errors.prohibited"
          : code === "blocked"
            ? "masters.blocked"
            : code === "rate_limited"
              ? "masters.form.errors.rate_limited"
              : "masters.form.errors.generic";
      setErrors({ form: t(key) });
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

  const titles = [
    "",
    t("masters.wizard.q_category"),
    draft && draft.categoryId === categoryId ? t("masters.wizard.draft_ready") : t("masters.wizard.q_service"),
    t("masters.wizard.q_name"),
    t("masters.wizard.q_place"),
    t("masters.wizard.q_photos"),
  ];
  const withDraft = !!draft && draft.categoryId === categoryId;
  const descs = ["", t("masters.wizard.q_category_desc"), withDraft ? t("masters.wizard.draft_hint") : t("masters.wizard.q_service_desc"), "", "", t("masters.wizard.q_photos_desc")];
  const label = "text-base font-bold";
  const err = (m?: string) =>
    m ? (
      <p className="text-sm font-semibold text-destructive" role="alert">
        {m}
      </p>
    ) : null;

  // 1-oyna: yozilgan gapdan aniq xizmatlar va turlar (barcha turlar bo'yicha); yozmasa — guruhlangan turlar
  const query = typed.replace(/\s+/g, " ").trim();
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const suggestions =
    query.length >= 2
      ? suggestServices(
          query,
          categories.map((c) => ({
            slug: c.slug,
            name: name(c),
            services: servicesOf(c.slug),
          })),
        )
      : [];
  const choose = (c: MasterCategory, picked: string[]) => {
    if (draft && draft.categoryId !== c.id) setDraft(null);
    if (c.id !== categoryId) setServices(picked);
    else if (picked.length) setServices((cur) => [...new Set([...cur, ...picked])].slice(0, MASTER_SERVICES_MAX));
    setCategoryId(c.id);
    go(2);
  };
  const pickSuggestion = (sg: Suggestion) => {
    const c = bySlug.get(sg.slug);
    if (c) choose(c, sg.service ? [sg.service] : []);
  };
  /** ro'yxatda yo'q — yozgani xizmat nomi bo'ladi: kalit so'zdan tur topilsa — o'sha turda, aks holda «Boshqa xizmatlar» */
  const pickOwn = () => {
    if (query.length < 2) return;
    const own = (query.charAt(0).toLocaleUpperCase("uz") + query.slice(1)).slice(0, 40);
    const guess = understandMasterQuery(
      query,
      categories.map((c) => c.slug),
    ).category;
    const c = (guess && bySlug.get(guess)) || bySlug.get("other");
    if (!c) return setErrors({ category: t("masters.wizard.type_unknown") });
    choose(c, [own]);
  };
  const examples = (slug: string) => servicesOf(slug).slice(0, 3).join(", ");
  // uzun gap (yoki ovoz) — AI tayyorlaydi; qisqasi — pastdagi variantlardan tanlanadi
  const long = query.split(" ").filter((w) => w.length >= 2).length >= 4;
  const draftError = (code: string) =>
    setErrors({
      category: t(code === "prohibited" ? "masters.form.errors.prohibited" : code === "rate_limited" ? "masters.form.errors.rate_limited" : code === "blocked" ? "masters.blocked" : "masters.wizard.draft_failed"),
    });
  const makeDraft = async (raw: string = typed) => {
    const text = raw.replace(/\s+/g, " ").trim();
    if (text.length < 3 || drafting) return;
    setDrafting("make");
    setErrors({});
    const res = await callAction(() => draftMasterListing({ text, locale }));
    setDrafting("");
    if (!res.ok || !res.data) return draftError(res.ok ? "generic" : res.error);
    const d = res.data;
    const c = d.categoryId ? categories.find((x) => x.id === d.categoryId) : null;
    if (!c) return setErrors({ category: t("masters.wizard.draft_unknown") });
    setDraft(d);
    setAnswers([]);
    setCategoryId(c.id);
    setServices(d.services.slice(0, MASTER_SERVICES_MAX));
    if (d.regionId && !regionId) {
      setRegionId(d.regionId);
      setDistrictId(d.districtId ?? "");
    }
    if (d.firstName && firstName.trim().length < 2) setFirstName(d.firstName);
    go(2);
  };
  const rewriteDraft = async () => {
    if (!draft || drafting) return;
    setDrafting("rewrite");
    const res = await callAction(() =>
      draftMasterListing({ text: query || draft.description, locale, rewrite: { title: draft.title, description: draft.description, categoryId: draft.categoryId } }),
    );
    setDrafting("");
    if (!res.ok || !res.data) return setErrors({ services: t("masters.wizard.draft_rewrite_failed") });
    setDraft({ ...draft, title: res.data.title || draft.title, description: res.data.description || draft.description });
  };
  /** savolga javob — tayyor gap tavsifga qo'shiladi (qayta bosilsa — olib tashlanadi) */
  const answer = (o: string) => {
    if (!draft) return;
    const on = answers.includes(o);
    setAnswers(on ? answers.filter((x) => x !== o) : [...answers, o]);
    // gap sifatida: oldingi matn nuqta bilan tugaydi, javob ham
    const sentence = /[.!?]$/.test(o) ? o : `${o}.`;
    const base = draft.description.trim();
    const desc = on
      ? base.replace(` ${sentence}`, "").replace(sentence, "").trim()
      : `${base}${base && !/[.!?]$/.test(base) ? "." : ""} ${sentence}`.trim();
    setDraft({ ...draft, description: desc.slice(0, 3000) });
  };
  const facts = draft
    ? ([
        draft.experienceYears ? ["exp", t("masters.card.experience", { years: draft.experienceYears })] : null,
        draft.priceFrom !== null || draft.priceTo !== null
          ? [
              "price",
              draft.priceFrom !== null && draft.priceTo !== null
                ? t("masters.card.price_range", { from: formatMoneyShort(draft.priceFrom, locale), to: formatMoneyShort(draft.priceTo, locale) })
                : draft.priceFrom !== null
                  ? t("masters.card.price_from", { amount: formatMoneyShort(draft.priceFrom, locale) })
                  : t("masters.card.price_to", { amount: formatMoneyShort(draft.priceTo, locale) }),
            ]
          : null,
        draft.workFrom && draft.workTo ? ["hours", `${draft.workFrom}–${draft.workTo}`] : null,
        draft.serviceArea ? ["area", draft.serviceArea] : null,
      ].filter(Boolean) as [string, string][])
    : [];
  const dropFact = (k: string) => {
    if (!draft) return;
    if (k === "exp") setDraft({ ...draft, experienceYears: null });
    if (k === "price") setDraft({ ...draft, priceFrom: null, priceTo: null });
    if (k === "hours") setDraft({ ...draft, workFrom: null, workTo: null });
    if (k === "area") setDraft({ ...draft, serviceArea: null });
  };

  let body: ReactNode = null;
  if (step === 1) {
    body = (
      <div className="space-y-5">
        <form
          className="space-y-3"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (long) void makeDraft();
            else if (suggestions[0]) pickSuggestion(suggestions[0]);
            else pickOwn();
          }}
          data-master-wizard-type
        >
          <label htmlFor="master-type" className="block text-base font-bold">
            {t("masters.wizard.search_label")}
          </label>
          {dictation.phase !== "idle" ? (
            <DictationPanel
              dictation={dictation}
              attr="master"
              onStop={(v) => setTyped(v.slice(0, 600))}
              onSend={(v) => {
                setTyped(v.slice(0, 600));
                void makeDraft(v);
              }}
            />
          ) : null}
          {/* o'z so'zi bilan (yoki ovoz bilan): uzun gap — AI e'lonni tayyorlaydi; qisqasi — pastda aniq xizmatlar */}
          <div
            className={cn(
              "flex items-start gap-1 rounded-2xl border border-input bg-card p-1.5 shadow-sm transition-colors focus-within:border-primary",
              dictation.phase !== "idle" && "hidden",
            )}
          >
            <Search className="ml-2 mt-3.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
            <Textarea
              id="master-type"
              rows={3}
              value={typed}
              onChange={(e) => setTyped(e.target.value.slice(0, 600))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder={t("masters.wizard.search_placeholder")}
              className="min-h-24 flex-1 resize-none border-0 bg-transparent px-2 py-2.5 shadow-none focus-visible:ring-0"
              maxLength={600}
              enterKeyHint="go"
              autoComplete="off"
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
              <MicButton dictation={dictation} attr="master" disabled={!!drafting} />
            )}
          </div>
          {long ? (
            <Button
              type="submit"
              size="xl"
              fullWidth
              className="h-14 text-lg"
              loading={drafting === "make"}
              disabled={!!drafting}
              data-master-ai-make
            >
              <Sparkles className="size-5" aria-hidden /> {drafting === "make" ? t("masters.wizard.ai_making") : t("masters.wizard.ai_make")}
            </Button>
          ) : null}
        </form>

        {query.length >= 2 ? (
          <section id="master-type-results" aria-live="polite" className="space-y-2" data-master-suggest>
            <p className="text-sm font-semibold text-muted-foreground">
              {long ? t("masters.wizard.ai_or_pick") : suggestions.length ? t("masters.wizard.suggest_title") : t("masters.wizard.none_found")}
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
                        <span className="block truncate text-sm text-muted-foreground">{sg.service ? name(c) : examples(c.slug)}</span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                    </button>
                  </li>
                );
              })}
              {/* uzun gap nom bo'la olmaydi — «shu nom bilan» faqat qisqa yozilganda */}
              {!long ? (
                <li>
                  <button
                    type="button"
                    onClick={pickOwn}
                    className="press flex min-h-16 w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-secondary/60"
                    data-suggest-own
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl border-2 border-dashed border-primary/40 text-primary-ink" aria-hidden>
                      <Plus className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-bold leading-snug [overflow-wrap:anywhere]">
                        {t("masters.wizard.suggest_own", {
                          text: query.slice(0, 40),
                        })}
                      </span>
                      <span className="block text-sm text-muted-foreground">{t("masters.wizard.suggest_own_hint")}</span>
                    </span>
                  </button>
                </li>
              ) : null}
            </ul>
          </section>
        ) : (
          <section className="space-y-4" aria-label={titles[1]} data-master-wizard-categories>
            <p className="text-sm font-semibold text-muted-foreground">{t("masters.wizard.browse_title")}</p>
            {groupByCatalog(groups, categories).map((g) => (
              <div key={g.group.id} className="space-y-2" data-master-group={g.group.slug}>
                <h2 className="px-1 text-base font-extrabold">{name(g.group)}</h2>
                <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                  {g.items.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => choose(c, [])}
                        aria-current={c.id === categoryId || undefined}
                        className={cn(
                          "press flex min-h-16 w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-secondary/60",
                          c.id === categoryId && "bg-primary-soft/60",
                        )}
                        data-category={c.slug}
                      >
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-ink" aria-hidden>
                          <CategoryIcon icon={c.icon} className="size-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-bold leading-snug [overflow-wrap:anywhere]">{name(c)}</span>
                          {examples(c.slug) ? <span className="block truncate text-sm text-muted-foreground">{examples(c.slug)}</span> : null}
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        )}
      </div>
    );
  } else if (step === 2) {
    body = (
      <div className="space-y-5">
        {category ? (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-card p-2 pl-3 shadow-sm" data-master-wizard-chosen>
            <span className="flex min-w-0 items-center gap-2 text-base font-bold text-primary-ink">
              <CategoryIcon icon={category.icon} className="size-5 shrink-0" /> <span className="[overflow-wrap:anywhere]">{name(category)}</span>
            </span>
            <Button type="button" variant="ghost" className="h-11 shrink-0 text-base" onClick={() => go(1)} data-master-wizard-change>
              {t("masters.wizard.change")}
            </Button>
          </div>
        ) : null}
        {draft && withDraft ? (
          <section className="space-y-4 rounded-2xl border-2 border-primary/30 bg-card p-4 shadow-sm" data-master-draft={draft.source}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-base font-bold text-primary-ink">
                <Sparkles className="size-5" aria-hidden /> {draft.source === "ai" ? t("masters.wizard.draft_ai") : t("masters.wizard.draft_title")}
              </p>
              {draft.source === "ai" ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 text-base"
                  onClick={rewriteDraft}
                  loading={drafting === "rewrite"}
                  disabled={!!drafting}
                  data-master-draft-rewrite
                >
                  <RefreshCw className="size-4" aria-hidden /> {t("masters.wizard.draft_rewrite")}
                </Button>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="mw-title" className={label}>
                {t("masters.wizard.draft_heading")}
              </label>
              <Input
                id="mw-title"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value.slice(0, 120) })}
                invalid={!!errors.services && draft.title.trim().length < 3}
                data-master-draft-title
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="mw-desc" className={label}>
                {t("masters.wizard.draft_desc")}
              </label>
              <Textarea
                id="mw-desc"
                rows={5}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value.slice(0, 3000) })}
                invalid={!!errors.services && draft.description.trim().length < 10}
                data-master-draft-desc
              />
            </div>
            {facts.length ? (
              <ul className="flex flex-wrap gap-2" data-master-draft-facts>
                {facts.map(([k, v]) => (
                  <li key={k}>
                    <span className="inline-flex min-h-11 items-center rounded-full bg-secondary pl-3.5 text-sm font-semibold" data-fact={k}>
                      {v}
                      <button
                        type="button"
                        onClick={() => dropFact(k)}
                        aria-label={t("masters.wizard.draft_remove", { item: v })}
                        className="press grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground"
                      >
                        <X className="size-4" aria-hidden />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            {draft.questions.map((q) => (
              <div key={q.question} className="space-y-2 border-t border-border pt-3" data-master-draft-question>
                <p className="text-base font-bold">{q.question}</p>
                <div className="flex flex-wrap gap-2">
                  {q.options.map((o) => {
                    const on = answers.includes(o);
                    return (
                      <button
                        key={o}
                        type="button"
                        aria-pressed={on}
                        onClick={() => answer(o)}
                        className={cn(
                          "press inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3.5 text-left text-sm font-semibold",
                          on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/50",
                        )}
                      >
                        {on ? <Check className="size-4 shrink-0" aria-hidden /> : null}
                        {o}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
        ) : null}
        {withDraft ? <p className={label}>{t("masters.wizard.services_title")}</p> : null}
        {shown.length ? (
          <div className="flex flex-wrap gap-2" role="group" aria-label={titles[2]} data-master-wizard-services>
            {shown.map((s) => {
              const on = services.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(s)}
                  className={cn(
                    "press inline-flex min-h-12 items-center gap-2 rounded-full border-2 px-4 text-base font-semibold",
                    on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/50",
                  )}
                  data-service
                >
                  {on ? <Check className="size-4" aria-hidden /> : null}
                  {s}
                </button>
              );
            })}
          </div>
        ) : null}
        <div className="space-y-1.5">
          <label htmlFor="mw-other" className={label}>
            {t("masters.wizard.other_service")}
          </label>
          <div className="flex gap-2">
            <Input
              id="mw-other"
              value={other}
              onChange={(e) => setOther(e.target.value.slice(0, 40))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addOther();
                }
              }}
              placeholder={t("masters.wizard.other_placeholder")}
              className="min-w-0 flex-1"
              data-master-wizard-other
            />
            <Button type="button" variant="outline" className="h-11 shrink-0 text-base" onClick={addOther} data-master-wizard-add>
              <Plus className="size-5" aria-hidden /> {t("masters.wizard.add")}
            </Button>
          </div>
        </div>
        {err(errors.services)}
      </div>
    );
  } else if (step === 3) {
    body = (
      <div className="grid gap-4">
        <div className="space-y-1.5">
          <label htmlFor="mw-first" className={label}>
            {t("masters.wizard.first_name")}
          </label>
          <Input
            id="mw-first"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value.slice(0, 40))}
            autoComplete="given-name"
            invalid={!!errors.firstName}
          />
          {err(errors.firstName)}
        </div>
      </div>
    );
  } else if (step === 4) {
    body = (
      <div className="space-y-5">
        <div className="space-y-1.5">
          <label htmlFor="mw-region" className={label}>
            {t("masters.wizard.region")}
          </label>
          <Select
            id="mw-region"
            value={regionId}
            onChange={(e) => {
              setRegionId(e.target.value);
              setDistrictId("");
            }}
            options={regions.map((r) => ({ value: r.id, label: name(r) }))}
            placeholder={t("masters.wizard.region_pick")}
            invalid={!!errors.region}
          />
          {err(errors.region)}
        </div>
        {regionDistricts.length ? (
          <div className="space-y-1.5">
            <label htmlFor="mw-district" className={label}>
              {t("masters.wizard.district")}
            </label>
            <Select
              id="mw-district"
              value={districtId}
              onChange={(e) => setDistrictId(e.target.value)}
              options={[
                { value: "", label: t("masters.wizard.district_any") },
                ...regionDistricts.map((d) => ({
                  value: d.id,
                  label: name(d),
                })),
              ]}
            />
          </div>
        ) : null}
        <div className="space-y-1.5">
          <label htmlFor="mw-phone" className={label}>
            {t("masters.wizard.phone")}
          </label>
          <PhoneInput id="mw-phone" value={phone} onChange={setPhone} invalid={!!errors.phone} describedBy="mw-phone-note" />
          <p id="mw-phone-note" className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Phone className="size-4 shrink-0" aria-hidden /> {t("masters.wizard.phone_note")}
          </p>
          {err(errors.phone)}
        </div>
      </div>
    );
  } else {
    // e'lon surati (AI, ixtiyoriy) — ish namunalaridan alohida: namunalar — faqat ustaning haqiqiy ishlari
    body = (
      <div className="space-y-5">
        {imageEnabled ? (
          <ListingImageDraft
            entity="master"
            professionId={null}
            masterCategory={category?.slug ?? null}
            title={[category ? name(category) : "", services.join(", ")].filter(Boolean).join(": ")}
            value={image}
            onChange={setImage}
          />
        ) : null}
        <PhotosUpload userId={userId} value={photos} onChange={setPhotos} />
      </div>
    );
  }

  return (
    <div className="space-y-5" data-master-wizard data-step={step}>
      <div className="flex items-center gap-3">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => go(step - 1)}
            disabled={busy}
            aria-label={t("masters.wizard.back")}
            className="press flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card hover:bg-secondary"
            data-master-wizard-back
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
        ) : null}
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden>
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(step / TOTAL) * 100}%` }} />
        </div>
        <span className="shrink-0 text-sm font-bold text-muted-foreground" data-master-wizard-step-name>
          {t("masters.wizard.step", { current: step, total: TOTAL })} · {t("masters.wizard.step_names").split("|")[step - 1]}
        </span>
      </div>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{titles[step]}</h1>
        {descs[step] ? <p className="mt-1 text-base text-muted-foreground">{descs[step]}</p> : null}
      </div>
      {body}
      {err(errors.category)}
      {err(errors.form)}
      {step > 1 ? (
        step < TOTAL ? (
          <Button type="button" size="xl" fullWidth className="h-14 text-lg" onClick={next} data-master-wizard-next>
            {t("masters.wizard.next")}
          </Button>
        ) : (
          <Button type="button" size="xl" fullWidth className="h-14 text-lg" onClick={publish} loading={busy} disabled={busy} data-master-wizard-publish>
            {busy ? t("masters.wizard.publishing") : t("masters.wizard.publish")}
          </Button>
        )
      ) : null}
    </div>
  );
}
