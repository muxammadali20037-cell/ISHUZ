"use client";

import { ListingImageDraft } from "@/features/listing-image/components/listing-image-draft";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Briefcase, Check, ChevronLeft, FileText, MapPin, Pencil, Phone, Plus, RotateCcw, Sparkles, UserRound } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { callAction } from "@/lib/action-call";
import { formatMoneyShort, formatPhone } from "@/lib/format/core";
import { normalizePhone } from "@/lib/format/phone";
import { isCityRegion } from "@/lib/geo/city";
import type { Category, District, Region } from "@/lib/reference";
import type { PickedProfession } from "@/features/professions/types";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { AiAvatar } from "@/components/shared/ai-avatar";
import { cn } from "@/lib/utils";
import { track } from "@/features/analytics/client";
import type { ProfessionOption } from "../chat-actions";
import { vacancyGuideTurn, type GuideParse } from "../guide-actions";
import { REQUIRED_STEPS, SALARY_PRESETS, composeDescription, extraKeyOf, guideProgress, guideRelevant, nextGuideStep, optionalSteps, type GuideStep } from "../guide-logic";
import {
  AGE_MAX,
  AGE_MIN,
  AGE_PRESETS,
  HOURS_PRESETS,
  TIME_RE,
  ageLabel,
  extraKeysFor,
  extraLines,
  extraOptionsFor,
  extrasFromName,
  hoursLabel,
  pickExtras,
  type ExtraKey,
  type ProfessionContext,
} from "../requirements";
import { VACANCY_NOTE_PRESETS, formatNotes, stripNotes, withNotes } from "../notes";
import { parseMoney } from "../money";
import { EMPTY_PLACE, SCHEDULES, SIMPLE_EMPLOYER_TYPES, VACANCY_EXPERIENCE, type PostViewer, type VacancyDraft } from "../types";
import { MoneyInput, PhoneInput, bigInput } from "./inputs";
import { Select } from "@/components/ui/select";
import { DictationPanel, MicButton } from "@/features/voice/voice-button";
import { useDictation } from "@/features/voice/use-dictation";
import { PhonePublicNote } from "./phone-public-note";
import { placeLabel } from "./region-picker";
import { FieldError } from "./wizard-frame";

/** Kasb variantlari uzun bo'lsa ("menejer" — 77 ta) birinchi ko'rinadigani; qolgani "Hammasi" tugmasi ortida */
const OPTIONS_FIRST = 12;

/**
 * "AI bilan oson joylash" (ish beruvchi, 2026-11-16). Ega: "menga shunaqa kerak desa — ekranga savol chiqsin, tanlab-tanlab
 * sen bergan variantni o'tkazsin, yozuvlar kam va tushunarli bo'lsin".
 *  1) bitta gap ("Chilonzordagi kafega oshpaz kerak, 5 mln") yoki tayyor misol bosiladi;
 *  2) tushunilmagan narsa ekranda BITTADAN so'raladi — katta variant tugmalari bilan (kasb, joy, maosh, grafik, tajriba…);
 *  3) oxirida hammasi bir ekranda: "O'zgartirish" yoki "E'lonni joylash". Hech narsa o'zi joylanmaydi.
 * Javoblar oddiy vakansiya qoralamasiga yoziladi (useDraft) — "Oddiy forma"ga o'tilsa ham yo'qolmaydi.
 */

/** ovoz bilan aytilgani: maydonda matn bo'lsa — uning davomiga (bo'sh joy bilan), bo'lmasa — o'zi; 800 belgigacha */
function withSpoken(prev: string, spoken: string): string {
  const a = prev.trim();
  const b = spoken.trim();
  return (a && b ? `${a} ${b}` : a || b).slice(0, 800);
}
export function VacancyGuide({
  regions,
  districts,
  categories,
  quick,
  draft,
  update,
  viewer,
  dailyAllowed,
  busy,
  pending,
  error,
  onPublish,
  onClassic,
  initialSentence = "",
  imageEnabled = false,
}: {
  /** AI e'lon rasmi sozlangan — oxirgi ekranda joylashdan oldin rasm (kirgan foydalanuvchiga) */
  imageEnabled?: boolean;
  /** asosiy chatda yozilgan birinchi gap ("Oshpaz kerak, Yunusobod") — darhol shu bilan boshlanadi */
  initialSentence?: string;
  regions: Region[];
  districts: District[];
  /** kasb sohasi (kategoriya slug) — kasbga xos savollar uchun (haydovchi, kuryer, usta…) */
  categories: Category[];
  /** kasb savolidagi tez variantlar (sotuvchi, oshpaz, haydovchi…) */
  quick: ProfessionOption[];
  draft: VacancyDraft;
  update: (patch: Partial<VacancyDraft>) => void;
  viewer: PostViewer;
  dailyAllowed: boolean;
  busy: boolean;
  pending: boolean;
  error: string | null;
  onPublish: () => void;
  onClassic: () => void;
}) {
  const { t, name, tEnum, locale } = useT();
  const [started, setStarted] = useState(false);
  const [sentence, setSentence] = useState("");
  const [asked, setAsked] = useState<ReadonlySet<GuideStep>>(new Set());
  /** javob berilgan savollar ketma-ketligi — "Orqaga" shu bo'yicha */
  const [history, setHistory] = useState<GuideStep[]>([]);
  const [options, setOptions] = useState<ProfessionOption[]>([]);
  /** variantlar bitta so'z oilasidan ("menejer") — savol "Qanday menejer kerak?"; uzun ro'yxat avval qisqa, "Hammasi" — to'liq */
  const [family, setFamily] = useState<"manager" | null>(null);
  const [allOptions, setAllOptions] = useState(false);
  /** shu savolda matn kiritish ochiq ("Boshqa kasb", "Boshqa summa", tavsifni o'zgartirish) */
  const [typing, setTyping] = useState<GuideStep | null>(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  /** "Izoh" savolida belgilangan tayyor variantlar */
  const [notePicks, setNotePicks] = useState<string[]>([]);
  /** "Boshqa yosh" / "Boshqa vaqt" — ikki maydon */
  const [pair, setPair] = useState<[string, string]>(["", ""]);
  const [thinking, start] = useTransition();
  /**
   * Tekshirish ekranidan (yoki "Orqaga" bilan) ochilgan savol — javobdan keyin yana navbatdagi majburiy savol yoki tekshirish
   * ekrani (2026-12-16: 3 majburiy qadam, qolgani ixtiyoriy)
   */
  const [editing, setEditing] = useState<GuideStep | null>(null);
  /** e'lon matnini o'zi tahrirlagan — avtomatik yangilanmaydi (faqat ✅ qatorlari) */
  const [descEdited, setDescEdited] = useState(false);
  /** AI bergan matn (bo'lsa) — avtomatik matn shu asosda */
  const [aiDesc, setAiDesc] = useState("");
  /**
   * 1-qadam: ovoz bilan aytish (2026-12-16) — so'zlar shu zahoti ko'rinadi; ↑ — darhol boshlanadi.
   * 2026-12-18: mikrofon matn yozilgandan keyin ham turadi — aytilgani yozilganining davomiga qo'shiladi
   */
  const dictation = useDictation({ onAutoStop: (v) => setText((prev) => withSpoken(prev, v)) });
  /** "Qayerda va qancha?" ekranida summa yozish maydoni */
  const [amount, setAmount] = useState("");
  /**
   * Rasm qaysi kasb uchun boshlangan/tanlangan: tekshirish ekrani qayta ochilganda (qo'shimcha savoldan keyin) rasm qayta
   * yaratilmaydi, «Rasmsiz» va o'z rasmi saqlanadi; kasb o'zgarsa — yangi kasbga qaytadan (2026-12-16)
   */
  const [imageFor, setImageFor] = useState<string | null>(null);

  /** kasb sohasi va nomlari → shu kasbga xos savollar (ega, 2026-11-24: "kasbga qarab nima kerak bo'lsa — shu so'ralsin") */
  const contextOf = (p: PickedProfession | null, custom = draft.custom): ProfessionContext => {
    const last = p?.trail.at(-1);
    const categoryId = p?.categoryId ?? custom?.categoryId ?? null;
    return {
      category: categories.find((c) => c.id === categoryId)?.slug ?? null,
      names: last ? [last.name_uz, last.name_ru, last.name_en ?? ""].filter(Boolean) : custom ? [custom.text] : [],
    };
  };
  const keys: ExtraKey[] = extraKeysFor(contextOf(draft.profession));
  /** kasb tanlandi: nomidan ("C toifa haydovchi") va birinchi gapdan ("o'z mashinasi bilan") tushunilgan javoblar */
  const professionPatch = (p: PickedProfession, said: string): Partial<VacancyDraft> => {
    const ctx = contextOf(p, null);
    return { profession: p, custom: null, extras: { ...pickExtras(said, extraKeysFor(ctx)), ...extrasFromName(ctx) } };
  };

  const required = started ? nextGuideStep(draft, asked) : null;
  const step = started ? (editing ?? required) : null;
  const progress = guideProgress(draft, asked);
  // voronka (2026-12-12, ega: "soddalashtirish kerak"): 7 kunda 20 kishi vakansiya boshlagan, 2 tasi joylagan — qaysi
  // savolda to'xtashini bilish uchun har ko'rsatilgan savol bir marta yoziladi (step, nechanchi/jami). Shaxsiy ma'lumotsiz.
  const seenSteps = useRef(new Set<string>());
  useEffect(() => {
    const key = step ?? (started ? "review" : null);
    if (!key || seenSteps.current.has(key)) return;
    seenSteps.current.add(key);
    track("vacancy_step", { step: key, n: progress.done + 1, of: progress.total });
  }, [step, started, progress.done, progress.total]);
  const professionName = draft.profession ? name(draft.profession.trail.at(-1)!) : (draft.custom?.text ?? "");
  const viewerName = [viewer.firstName, viewer.lastName].filter(Boolean).join(" ").trim();
  const region = regions.find((r) => r.id === draft.place.regionId) ?? null;
  const daily = draft.salaryType === "daily";
  const isPerson = draft.employerType === "person";

  const errorText = (code: string) => {
    const k = `easy.errors.${code}`;
    const v = t(k);
    return v === k ? t("easy.errors.generic") : v;
  };

  const mark = (s: GuideStep) => {
    setAsked((a) => new Set(a).add(s));
    // "Orqaga" tarixi — faqat 3 majburiy qadam; tekshirish ekranidan ochilgan qo'shimcha savoldan keyin yana tekshirish ekrani
    if ((REQUIRED_STEPS as readonly string[]).includes(s)) setHistory((h) => (h.includes(s) ? h : [...h, s]));
    // kasb o'zgardi — AI yozgan matn eski kasb haqida, endi shablondan tuziladi
    if (s === "profession" && editing) setAiDesc("");
    setEditing(null);
    setTyping(null);
    setText("");
    setPair(["", ""]);
    setErr(null);
    setOptions([]);
  };
  const answer = (s: GuideStep, patch: Partial<VacancyDraft>) => {
    update(patch);
    mark(s);
  };

  /**
   * "Orqaga": oldingi majburiy qadam javobi bilan qayta ochiladi (o'chirilmaydi). Tekshirish ekranidan ochilgan qo'shimcha
   * savoldan — tekshirish ekraniga; 1-qadamdan — boshiga
   */
  const back = () => {
    setTyping(null);
    setText("");
    setPair(["", ""]);
    setErr(null);
    const at = editing ? history.indexOf(editing) : history.length;
    if (editing && at === -1) {
      setEditing(null);
      return;
    }
    const prev = history[at - 1];
    if (prev) setEditing(prev);
    else if (started) {
      setEditing(null);
      setStarted(false);
      setOptions([]);
    }
  };

  /** birinchi gap: avvalgi tushunilganlar tozalanadi, keyin yangisi qo'yiladi (ish beruvchi turi, nomi, telefon — profildan qoladi) */
  const begin = (raw: string) => {
    const value = raw.replace(/\s+/g, " ").trim();
    if (value.length < 2 || thinking) return;
    setErr(null);
    start(async () => {
      const res = await callAction(() => vacancyGuideTurn({ field: "start", text: value, locale }));
      if (!res.ok || !res.data) {
        setErr(errorText(res.ok ? "generic" : res.error));
        return;
      }
      const p: GuideParse = res.data;
      const pay = p.daily && dailyAllowed ? "daily" : "monthly";
      update({
        ...(p.profession ? professionPatch(p.profession, value) : { profession: null, extras: undefined }),
        custom: null,
        title: p.title ?? "",
        place: p.place ?? EMPTY_PLACE,
        salaryFrom: p.salaryFrom ? String(p.salaryFrom) : "",
        salaryTo: p.salaryTo ? String(p.salaryTo) : "",
        negotiable: !!p.negotiable,
        ...(dailyAllowed ? { salaryType: pay } : {}),
        schedule: p.schedule ?? "",
        experienceMonths: p.experienceMonths ?? 0,
        description: p.description ?? "",
        // ish beruvchi — sukut bo'yicha o'zi (ismi profildan); kompaniya bo'lsa tekshirish ekranida o'zgartiradi
        ...(!draft.employerType && !p.employerType ? { employerType: "person" as const, ...(draft.orgName.trim().length < 2 ? { orgName: viewerName } : {}) } : {}),
        // jinsi, yosh, ish vaqti — gapda aytilgan bo'lsa qayta so'ralmaydi
        gender: p.gender,
        age: p.age,
        hours: p.hours,
        ...(p.employerType && !draft.employerType ? { employerType: p.employerType } : {}),
        ...(p.orgName && draft.orgName.trim().length < 2 ? { orgName: p.orgName } : {}),
        source: "ai",
      });
      const known = new Set<GuideStep>();
      if (p.experienceMonths !== undefined) known.add("experience");
      // joy va maosh gapda aytilgan — "Qayerda va qancha?" so'ralmaydi (tekshirish ekranida o'zgartiriladi)
      if ((p.place?.remote || p.place?.regionId) && (p.negotiable || p.salaryFrom || p.salaryTo)) known.add("where");
      setAsked(known);
      setHistory([]);
      setOptions(p.professionOptions ?? []);
      setFamily(p.professionFamily ?? null);
      setAllOptions(false);
      setSentence(value);
      setAiDesc(p.description ?? "");
      setDescEdited(false);
      setEditing(null);
      setTyping(null);
      setText("");
      setStarted(true);
    });
  };

  // asosiy chatdan kelgan gap (?q=): qoralama tiklangach bir marta boshlanadi; manzildan olib tashlanadi
  const auto = useRef(false);
  useEffect(() => {
    if (auto.current || busy || started || initialSentence.trim().length < 2) return;
    auto.current = true;
    window.history.replaceState(null, "", `${window.location.pathname}?ai=1`);
    begin(initialSentence);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- faqat birinchi marta
  }, [busy, started, initialSentence]);

  const pickProfession = (o: ProfessionOption) => {
    if (thinking) return;
    setErr(null);
    start(async () => {
      const res = await callAction(() => vacancyGuideTurn({ field: "profession", text: o.name_uz, nodeId: o.id, locale }));
      if (!res.ok || !res.data?.profession) {
        setErr(errorText(res.ok ? "generic" : res.error));
        return;
      }
      // 1-qadamdagi tez kasb tugmasi — gapsiz boshlanadi (ish beruvchi — sukut bo'yicha o'zi)
      if (!started) {
        update({ ...(!draft.employerType ? { employerType: "person" as const, ...(draft.orgName.trim().length < 2 ? { orgName: viewerName } : {}) } : {}), source: "ai" });
        setSentence("");
        setAiDesc("");
        setDescEdited(false);
        setAsked(new Set());
        setHistory([]);
        setStarted(true);
      }
      answer("profession", professionPatch(res.data.profession, sentence));
    });
  };

  const typeProfession = (raw: string) => {
    const value = raw.trim();
    if (value.length < 2 || thinking) return;
    setErr(null);
    start(async () => {
      const res = await callAction(() => vacancyGuideTurn({ field: "profession", text: value, locale }));
      if (!res.ok || !res.data) {
        setErr(errorText(res.ok ? "generic" : res.error));
        return;
      }
      if (res.data.profession) answer("profession", professionPatch(res.data.profession, `${sentence} ${value}`));
      else if (res.data.professionOptions?.length) {
        setOptions(res.data.professionOptions);
        setFamily(res.data.professionFamily ?? null);
        setAllOptions(false);
        setTyping(null);
        setText("");
      } else setErr(t("easy.vguide.not_understood"));
    });
  };

  // ---------------------------------------------------------------------------------------------------- ekranlar

  /** kasbga xos javob matni ("C toifa", "Piyoda", "Bir martalik ish") */
  const extraOption = (k: ExtraKey, v: string) => (k === "license" ? t("easy.vguide.x.license.option", { value: v }) : t(`easy.vguide.x.${k}.${v}`));
  const genderText = (g: NonNullable<VacancyDraft["gender"]>) => (g === "any" ? t("easy.vguide.any") : t(`easy.vguide.${g}`));
  const ageText = (a: NonNullable<VacancyDraft["age"]>) => ageLabel(a, t) ?? t("easy.vguide.any");
  const hoursText = (h: VacancyDraft["hours"]) => (h ? hoursLabel(h) : t("easy.vacancy.negotiable"));
  const piece = keys.includes("pay") && draft.extras?.pay === "piece";

  const understood = [
    professionName,
    draft.place.regionId || draft.place.remote ? placeLabel(draft.place, regions, districts, name, t) : null,
    draft.negotiable ? t("easy.vacancy.negotiable") : parseMoney(draft.salaryFrom) ? `${formatMoneyShort(parseMoney(draft.salaryFrom), locale)}${daily ? ` · ${t("easy.vacancy.pay_daily").toLowerCase()}` : ""}` : null,
    draft.schedule ? tEnum("work_schedule", draft.schedule) : null,
    ...keys.map((k) => {
      const v = draft.extras?.[k];
      return v && v !== "any" ? extraOption(k, v) : null;
    }),
    draft.hours ? hoursLabel(draft.hours) : null,
    draft.gender && draft.gender !== "any" ? t(`easy.vguide.${draft.gender}`) : null,
    draft.age ? ageLabel(draft.age, t) : null,
  ].filter((x): x is string => !!x);

  const choices = (items: { key: string; label: string; run: () => void; on?: boolean; wide?: boolean }[]) => (
    <ul className="grid grid-cols-2 gap-2" data-guide-choices>
      {items.map((c) => (
        <li key={c.key} className={cn("flex", c.wide && "col-span-2")}>
          <button
            type="button"
            onClick={c.run}
            disabled={thinking}
            data-guide-choice={c.key}
            className={cn(
              "press flex min-h-14 w-full items-center justify-center rounded-2xl border-2 px-3 py-2 text-center text-base font-semibold leading-snug [overflow-wrap:anywhere] disabled:opacity-60",
              c.on ? "border-primary bg-primary-soft text-primary-ink" : "border-border bg-card hover:border-primary/60",
            )}
          >
            {c.label}
          </button>
        </li>
      ))}
    </ul>
  );

  const textStep = (opts: { label: string; value: string; onChange: (v: string) => void; onSubmit: () => void; disabled?: boolean; input?: ReactNode }) => (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!opts.disabled) opts.onSubmit();
      }}
    >
      {opts.input ?? <Input value={opts.value} onChange={(e) => opts.onChange(e.target.value.slice(0, 120))} aria-label={opts.label} placeholder={opts.label} autoFocus className={bigInput} data-guide-input />}
      <Button type="submit" size="xl" fullWidth loading={thinking} disabled={opts.disabled} data-guide-next>
        {t("easy.vguide.next")} {!thinking ? <ArrowRight className="size-5" aria-hidden /> : null}
      </Button>
    </form>
  );

  // e'lon matni o'zi tuziladi (AI matni yoki shablon), kasbga xos javoblar va izoh oxirida ✅ bilan. O'zi tahrirlagan
  // bo'lsa — uning matni qoladi, faqat ✅ qatorlari yangilanadi (2026-12-16: matn alohida savol emas)
  const noteItems = [...extraLines(draft.extras, keys, t), ...(draft.notes ?? [])];
  const autoBase =
    aiDesc.trim().length >= 10
      ? aiDesc
      : composeDescription({
          sentence,
          need: t("easy.vguide.tpl.need", { profession: professionName }),
          place: draft.place.regionId || draft.place.remote ? t("easy.vguide.tpl.place", { place: placeLabel(draft.place, regions, districts, name, t) }) : null,
          schedule: draft.schedule ? t("easy.vguide.tpl.schedule", { schedule: tEnum("work_schedule", draft.schedule) }) : null,
          experience: t(`easy.vguide.tpl.exp_${draft.experienceMonths}`),
        });
  const wantDesc = withNotes(stripNotes(descEdited ? draft.description : autoBase), noteItems);
  const onReview = started && !step;
  useEffect(() => {
    if (!onReview || draft.description === wantDesc) return;
    const id = setTimeout(() => update({ description: wantDesc }), 0);
    return () => clearTimeout(id);
  }, [onReview, wantDesc, draft.description, update]);

  let title = "";
  /** savol ostidagi qisqa izoh (bo'lsa) */
  let hint: string | null = null;
  let body: ReactNode = null;

  if (!started) {
    title = t("easy.vguide.intro_title");
    body = (
      <div className="space-y-4">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            begin(text);
          }}
        >
          <div className="relative">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 800))}
              placeholder={t("easy.vguide.intro_placeholder")}
              aria-label={t("easy.vguide.intro_hint")}
              autoFocus
              rows={3}
              className="min-h-[120px] rounded-2xl pr-16 text-lg"
              data-guide-sentence
            />
            {/* ovoz bilan: aytgan gapi matnga aylanib o'zi boshlanadi (ega, 2026-12-16) */}
            <MicButton dictation={dictation} attr="guide" className="absolute bottom-3 right-3" disabled={thinking} />
            {dictation.phase !== "idle" ? (
              <DictationPanel
                dictation={dictation}
                attr="guide"
                className="absolute inset-0 z-10"
                onStop={(v) => setText((prev) => withSpoken(prev, v))}
                onSend={(v) => {
                  const all = withSpoken(text, v);
                  setText(all);
                  begin(all);
                }}
              />
            ) : null}
          </div>
          <Button type="submit" size="xl" fullWidth loading={thinking} disabled={text.trim().length < 2} data-guide-start>
            {!thinking ? <Sparkles className="size-5" aria-hidden /> : null} {thinking ? t("easy.vguide.thinking") : t("easy.vguide.start")}
          </Button>
        </form>
        {/* yoki bitta bosish — ko'p so'raladigan kasb (2026-12-16: "qisqartirish, soddalashtirish") */}
        {quick.length ? (
          <div className="space-y-2" data-guide-quick>
            <p className="text-sm font-semibold text-muted-foreground">{t("easy.vguide.quick_title")}</p>
            {choices(quick.slice(0, 8).map((o) => ({ key: `q-${o.id}`, label: name(o), run: () => pickProfession(o) })))}
          </div>
        ) : null}
      </div>
    );
  } else if (step === "profession") {
    title =
      options.length && family
        ? t("easy.vguide.q.profession_which", { name: t(`easy.family.${family}`) })
        : options.length
          ? t("easy.vguide.q.profession_pick")
          : t("easy.vguide.q.profession");
    const list = options.length ? options : quick;
    // "menejer" — 77 ta: avval 12 tasi (ko'p so'raladiganlari), "Hammasi" — qolgani (ega, 2026-11-24)
    const cut = !allOptions && list.length > OPTIONS_FIRST + 1;
    const shown = cut ? list.slice(0, OPTIONS_FIRST) : list;
    body =
      typing === "profession" ? (
        textStep({ label: t("easy.vguide.profession_input"), value: text, onChange: setText, onSubmit: () => typeProfession(text), disabled: text.trim().length < 2 })
      ) : (
        choices([
          ...shown.map((o) => ({ key: o.id, label: name(o), run: () => pickProfession(o) })),
          ...(cut ? [{ key: "all", label: t("easy.vguide.all_options", { count: list.length }), run: () => setAllOptions(true), wide: true }] : []),
          { key: "other", label: t("easy.vguide.other_profession"), run: () => (setTyping("profession"), setText(""), setErr(null)), wide: shown.length % 2 === 0 },
        ])
      );
  } else if (step && extraKeyOf(step)) {
    // kasbga xos savol (haydovchi — guvohnoma, mashina; kuryer — transport; IT — format; usta — doimiy/bir martalik; tikuvchi — ishbay)
    const k = extraKeyOf(step)!;
    title = t(`easy.vguide.q.${step}`);
    const opts = extraOptionsFor(k, contextOf(draft.profession));
    body = choices(
      opts.map((v, i) => ({
        key: v,
        label: extraOption(k, v),
        run: () => answer(step, { extras: { ...draft.extras, [k]: v }, ...(k === "format" && v === "remote" ? { place: { regionId: null, districtId: null, districtChosen: true, remote: true } } : {}) }),
        wide: opts.length % 2 === 1 && i === opts.length - 1,
      })),
    );
  } else if (step === "where") {
    // 2-qadam: joy va maosh bitta ekranda (ega, 2026-12-16 — "qayerda va qancha?"); tuman — ixtiyoriy
    title = t("easy.vguide.q.where");
    const pay = dailyAllowed ? { salaryType: daily ? ("daily" as const) : ("monthly" as const) } : {};
    const regionDistricts = districts.filter((d) => d.region_id === draft.place.regionId);
    const regionValue = draft.place.remote ? "remote" : (draft.place.regionId ?? "");
    const typedAmount = parseMoney(amount);
    const salaryOk = draft.negotiable || parseMoney(draft.salaryFrom) !== null || (typedAmount ?? 0) >= 10_000;
    const placeOk = draft.place.remote || !!draft.place.regionId;
    body = (
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!placeOk || !salaryOk) return;
          const patch: Partial<VacancyDraft> =
            typedAmount && typedAmount >= 10_000 ? { salaryFrom: String(typedAmount), salaryTo: "", negotiable: false, ...pay } : {};
          setAmount("");
          answer("where", patch);
        }}
        data-guide-where
      >
        <div className="space-y-2">
          <label htmlFor="guide-region" className="block text-lg font-bold">
            {t("easy.vguide.where_place")}
          </label>
          <Select
            id="guide-region"
            value={regionValue}
            onChange={(e) => {
              const v = e.target.value;
              update({
                place:
                  v === "remote"
                    ? { regionId: null, districtId: null, districtChosen: true, remote: true }
                    : { regionId: v || null, districtId: null, districtChosen: false, remote: false },
              });
            }}
            options={[...regions.map((r) => ({ value: r.id, label: name(r) })), { value: "remote", label: t("easy.location.remote") }]}
            placeholder={t("easy.vguide.where_place_pick")}
            className={bigInput}
            data-guide-region
          />
          {regionDistricts.length ? (
            <Select
              id="guide-district"
              aria-label={t("easy.vguide.q.district")}
              value={draft.place.districtId ?? ""}
              onChange={(e) => update({ place: { ...draft.place, districtId: e.target.value || null, districtChosen: true } })}
              options={[
                { value: "", label: t(region && isCityRegion(region) ? "easy.location.whole_city" : "easy.location.whole_region") },
                ...regionDistricts.map((d) => ({ value: d.id, label: name(d) })),
              ]}
              className={bigInput}
              data-guide-district
            />
          ) : null}
        </div>
        <div className="space-y-2">
          <p className="text-lg font-bold">{daily ? t("easy.vguide.q.salary_daily") : piece ? t("easy.vguide.q.salary_piece") : t("easy.vguide.q.salary")}</p>
          <ul className="grid grid-cols-3 gap-2" data-guide-salary>
            {[
              ...SALARY_PRESETS[daily ? "daily" : "monthly"].map((n) => ({
                key: String(n),
                label: formatMoneyShort(n, locale),
                on: !draft.negotiable && parseMoney(draft.salaryFrom) === n,
                run: () => (setAmount(""), update({ salaryFrom: String(n), salaryTo: "", negotiable: false, ...pay })),
              })),
              {
                key: "negotiable",
                label: t("easy.vacancy.negotiable"),
                on: draft.negotiable,
                run: () => (setAmount(""), update({ salaryFrom: "", salaryTo: "", negotiable: true, ...pay })),
              },
            ].map((c) => (
              <li key={c.key} className={cn("flex", c.key === "negotiable" && "col-span-3")}>
                <button
                  type="button"
                  aria-pressed={c.on}
                  onClick={c.run}
                  data-guide-choice={c.key}
                  className={cn(
                    "press flex min-h-12 w-full items-center justify-center rounded-2xl border-2 px-2 text-base font-semibold",
                    c.on ? "border-primary bg-primary-soft text-primary-ink" : "border-border bg-card hover:border-primary/60",
                  )}
                >
                  {c.label}
                </button>
              </li>
            ))}
          </ul>
          <MoneyInput
            id="guide-amount"
            value={amount}
            onChange={(v) => {
              setAmount(v);
              if (v.trim()) update({ salaryFrom: "", salaryTo: "", negotiable: false });
            }}
            placeholder={t("easy.vguide.other_amount")}
            label={t("easy.vguide.amount_label")}
          />
          {dailyAllowed ? (
            <button
              type="button"
              onClick={() => update({ salaryType: daily ? "monthly" : "daily", salaryFrom: "", salaryTo: "" })}
              className="inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-primary-ink hover:underline"
              data-guide-pay-switch
            >
              <RotateCcw className="size-4" aria-hidden /> {daily ? t("easy.vguide.pay_monthly") : t("easy.vguide.pay_daily")}
            </button>
          ) : null}
        </div>
        <Button type="submit" size="xl" fullWidth disabled={!placeOk || !salaryOk} data-guide-next>
          {t("easy.vguide.next")} <ArrowRight className="size-5" aria-hidden />
        </Button>
      </form>
    );
  } else if (step === "region") {
    title = t("easy.vguide.q.region");
    body = choices([
      ...regions.map((r) => ({ key: r.id, label: name(r), run: () => answer("region", { place: { regionId: r.id, districtId: null, districtChosen: false, remote: false } }) })),
      { key: "remote", label: t("easy.location.remote"), run: () => answer("region", { place: { regionId: null, districtId: null, districtChosen: true, remote: true } }), wide: true },
    ]);
  } else if (step === "district") {
    title = t("easy.vguide.q.district");
    body = choices([
      { key: "whole", label: t(region && isCityRegion(region) ? "easy.location.whole_city" : "easy.location.whole_region"), run: () => answer("district", { place: { ...draft.place, districtId: null, districtChosen: true } }), wide: true },
      ...districts
        .filter((d) => d.region_id === region?.id)
        .map((d) => ({ key: d.id, label: name(d), run: () => answer("district", { place: { ...draft.place, districtId: d.id, districtChosen: true } }) })),
    ]);
  } else if (step === "salary") {
    title = daily ? t("easy.vguide.q.salary_daily") : piece ? t("easy.vguide.q.salary_piece") : t("easy.vguide.q.salary");
    const pay = dailyAllowed ? { salaryType: daily ? ("daily" as const) : ("monthly" as const) } : {};
    body =
      typing === "salary" ? (
        textStep({
          label: t("easy.vguide.amount_label"),
          value: text,
          onChange: setText,
          disabled: (parseMoney(text) ?? 0) < 10_000,
          onSubmit: () => answer("salary", { salaryFrom: String(parseMoney(text)), salaryTo: "", negotiable: false, ...pay }),
          input: <MoneyInput id="guide-amount" value={text} onChange={setText} placeholder={daily ? "200 000" : "5 000 000"} label={t("easy.vguide.amount_label")} />,
        })
      ) : (
        <div className="space-y-3">
          {choices([
            ...SALARY_PRESETS[daily ? "daily" : "monthly"].map((n) => ({ key: String(n), label: formatMoneyShort(n, locale), run: () => answer("salary", { salaryFrom: String(n), salaryTo: "", negotiable: false, ...pay }) })),
            { key: "negotiable", label: t("easy.vacancy.negotiable"), run: () => answer("salary", { salaryFrom: "", salaryTo: "", negotiable: true, ...pay }) },
            { key: "other", label: t("easy.vguide.other_amount"), run: () => (setTyping("salary"), setText("")) },
          ])}
          {dailyAllowed ? (
            <button
              type="button"
              onClick={() => update({ salaryType: daily ? "monthly" : "daily" })}
              className="inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-primary-ink hover:underline"
              data-guide-pay-switch
            >
              <RotateCcw className="size-4" aria-hidden /> {daily ? t("easy.vguide.pay_monthly") : t("easy.vguide.pay_daily")}
            </button>
          ) : null}
        </div>
      );
  } else if (step === "schedule") {
    title = t("easy.vguide.q.schedule");
    body = choices([
      ...SCHEDULES.map((s) => ({ key: s, label: tEnum("work_schedule", s), run: () => answer("schedule", { schedule: s }) })),
      { key: "any", label: t("easy.vguide.any"), run: () => answer("schedule", { schedule: "" }) },
    ]);
  } else if (step === "hours") {
    // ish vaqti — faqat kerak joyda (masofaviy, bir martalik, smenali ishda so'ralmaydi)
    title = t("easy.vguide.q.hours");
    const [from, to] = pair;
    body =
      typing === "hours" ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (TIME_RE.test(from) && TIME_RE.test(to) && from !== to) answer("hours", { hours: { from, to } });
          }}
          data-guide-hours-custom
        >
          <div className="grid grid-cols-2 gap-3">
            {([0, 1] as const).map((i) => (
              <label key={i} className="block">
                <span className="mb-1 block text-base font-semibold">{t(i === 0 ? "easy.vguide.time_from" : "easy.vguide.time_to")}</span>
                <Input type="time" step={900} value={pair[i]} onChange={(e) => setPair((p) => (i === 0 ? [e.target.value, p[1]] : [p[0], e.target.value]))} className={bigInput} data-guide-time={i === 0 ? "from" : "to"} />
              </label>
            ))}
          </div>
          <Button type="submit" size="xl" fullWidth disabled={!TIME_RE.test(from) || !TIME_RE.test(to) || from === to} data-guide-next>
            {t("easy.vguide.next")} <ArrowRight className="size-5" aria-hidden />
          </Button>
        </form>
      ) : (
        choices([
          ...HOURS_PRESETS.map((h) => ({ key: h.from, label: hoursLabel(h), run: () => answer("hours", { hours: h }) })),
          { key: "other", label: t("easy.vguide.other_time"), run: () => (setTyping("hours"), setPair(["09:00", "18:00"])) },
          { key: "negotiable", label: t("easy.vacancy.negotiable"), run: () => answer("hours", { hours: null }), wide: true },
        ])
      );
  } else if (step === "gender") {
    // Mehnat kodeksi: jinsi bo'yicha cheklov — faqat ish talab qilsa; shuning uchun "Farqi yo'q" birinchi (ega, 2026-11-27)
    title = t("easy.vguide.q.gender");
    hint = t("easy.vguide.fair_hint");
    body = choices([
      { key: "any", label: t("easy.vguide.any"), run: () => answer("gender", { gender: "any" }), wide: true },
      { key: "male", label: t("easy.vguide.male"), run: () => answer("gender", { gender: "male" }) },
      { key: "female", label: t("easy.vguide.female"), run: () => answer("gender", { gender: "female" }) },
    ]);
  } else if (step === "age") {
    // aniq yosh emas — chegaralar (ega, 2026-11-24); yosh cheklovi ham faqat ish talab qilsa — "Farqi yo'q" birinchi
    title = t("easy.vguide.q.age");
    hint = t("easy.vguide.fair_hint");
    const lo = pair[0].trim() ? Number(pair[0]) : null;
    const hi = pair[1].trim() ? Number(pair[1]) : null;
    const ok = (n: number | null) => n === null || (Number.isInteger(n) && n >= AGE_MIN && n <= AGE_MAX);
    const valid = (lo !== null || hi !== null) && ok(lo) && ok(hi) && (lo === null || hi === null || hi >= lo);
    body =
      typing === "age" ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) answer("age", { age: { min: lo, max: hi } });
          }}
          data-guide-age-custom
        >
          <div className="grid grid-cols-2 gap-3">
            {([0, 1] as const).map((i) => (
              <label key={i} className="block">
                <span className="mb-1 block text-base font-semibold">{t(i === 0 ? "easy.vguide.age_from_input" : "easy.vguide.age_to_input")}</span>
                <Input
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={2}
                  value={pair[i]}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, "").slice(0, 2);
                    setPair((p) => (i === 0 ? [v, p[1]] : [p[0], v]));
                  }}
                  placeholder={i === 0 ? "18" : "35"}
                  className={bigInput}
                  data-guide-age={i === 0 ? "from" : "to"}
                />
              </label>
            ))}
          </div>
          {(pair[0].length === 2 || pair[1].length === 2) && !valid ? <p className="text-base text-destructive">{t("easy.vguide.age_invalid")}</p> : null}
          <Button type="submit" size="xl" fullWidth disabled={!valid} data-guide-next>
            {t("easy.vguide.next")} <ArrowRight className="size-5" aria-hidden />
          </Button>
        </form>
      ) : (
        choices([
          { key: "any", label: t("easy.vguide.any"), run: () => answer("age", { age: { min: null, max: null } }), wide: true },
          ...AGE_PRESETS.map((a) => ({ key: `${a.min}-${a.max}`, label: ageLabel(a, t)!, run: () => answer("age", { age: a }) })),
          { key: "other", label: t("easy.vguide.other_age"), run: () => (setTyping("age"), setPair(["", ""])), wide: AGE_PRESETS.length % 2 === 0 },
        ])
      );
  } else if (step === "experience") {
    title = t("easy.vguide.q.experience");
    body = choices(VACANCY_EXPERIENCE.map((m) => ({ key: String(m), label: t(`easy.vacancy.exp.${m}`), run: () => answer("experience", { experienceMonths: m }), wide: m === 0 })));
  } else if (step === "employerType") {
    title = t("easy.vguide.q.employer_type");
    body = choices(
      SIMPLE_EMPLOYER_TYPES.map((v) => ({
        key: v,
        label: t(`easy.vacancy.types.${v}`),
        // o'zi uchun — ismi profildan taklif qilinadi (nomi so'ralganda tayyor turadi)
        run: () => {
          const org = v === "person" && draft.orgName.trim().length < 2 ? viewerName : draft.orgName;
          answer("employerType", { employerType: v, orgName: v === "person" ? org : draft.employerType === "person" ? "" : draft.orgName });
          // kompaniya nomi (yoki ismi) — darhol keyingi savol
          setEditing("orgName");
        },
      })),
    );
  } else if (step === "orgName") {
    title = isPerson ? t("easy.vguide.q.person_name") : t("easy.vguide.q.org_name");
    const value = typing === "orgName" ? text : draft.orgName;
    body = textStep({
      label: isPerson ? t("easy.vacancy.person_name") : t("easy.vacancy.org_name"),
      value,
      onChange: (v) => (setTyping("orgName"), setText(v)),
      disabled: value.trim().length < 2,
      onSubmit: () => answer("orgName", { orgName: value.trim().replace(/\s+/g, " ") }),
    });
  } else if (step === "phone") {
    title = t("easy.vguide.q.phone");
    const value = typing === "phone" ? text : draft.phone;
    // profildagi raqam oldindan qo'yilgan — faqat tasdiqlaydi (ega: "telefon 100% so'ralsin")
    if (typing !== "phone" && normalizePhone(draft.phone)) hint = t("easy.vguide.phone_confirm");
    body = textStep({
      label: t("easy.vacancy.phone"),
      value,
      onChange: (v) => (setTyping("phone"), setText(v)),
      disabled: !normalizePhone(value),
      onSubmit: () => answer("phone", { phone: value }),
      input: <PhoneInput id="guide-phone" value={value} onChange={(v) => (setTyping("phone"), setText(v))} />,
    });
  } else if (step === "notes") {
    // ixtiyoriy izoh (ega, 2026-11-22): tayyor variantlar (bir nechtasi) va/yoki o'z so'zi bilan; e'lon matniga ✅ bilan
    title = t("easy.vguide.q.notes");
    const picks = VACANCY_NOTE_PRESETS.filter((k) => notePicks.includes(k)).map((k) => t(`easy.notes.vacancy.${k}`));
    body = (
      <div className="space-y-3" data-guide-notes>
        <p className="text-base text-muted-foreground">{t("easy.vguide.notes_hint")}</p>
        <ul className="flex flex-wrap gap-2">
          {VACANCY_NOTE_PRESETS.map((k) => {
            const on = notePicks.includes(k);
            return (
              <li key={k}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setNotePicks((p) => (on ? p.filter((x) => x !== k) : [...p, k]))}
                  className={cn("press inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3.5 text-base font-semibold", on ? "border-primary bg-primary-soft text-primary-ink" : "border-border bg-card hover:border-primary/60")}
                  data-guide-note={k}
                >
                  {on ? <Check className="size-4" aria-hidden /> : null} {t(`easy.notes.vacancy.${k}`)}
                </button>
              </li>
            );
          })}
        </ul>
        <Textarea value={typing === "notes" ? text : ""} onChange={(e) => (setTyping("notes"), setText(e.target.value.slice(0, 300)))} placeholder={t("easy.vguide.notes_placeholder")} aria-label={t("easy.vguide.q.notes")} className="min-h-24 rounded-2xl text-lg" data-guide-input />
        <Button type="button" size="xl" fullWidth disabled={!picks.length && !(typing === "notes" && text.trim())} onClick={() => answer("notes", { notes: formatNotes(typing === "notes" ? text : "", picks) })} data-guide-next>
          {t("easy.vguide.next")} <ArrowRight className="size-5" aria-hidden />
        </Button>
        <Button type="button" variant="ghost" size="lg" fullWidth className="text-base" onClick={() => answer("notes", { notes: [] })} data-guide-notes-skip>
          {t("easy.vguide.notes_skip")}
        </Button>
      </div>
    );
  } else if (step === "description") {
    title = t("easy.vguide.q.description");
    const proposed = wantDesc;
    body =
      typing === "description" ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim().length >= 10) {
              setDescEdited(true);
              answer("description", { description: text.trim() });
            }
          }}
        >
          <Textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 4000))} aria-label={t("easy.vacancy.description")} autoFocus className="min-h-[160px] rounded-2xl text-lg" data-guide-input />
          <Button type="submit" size="xl" fullWidth disabled={text.trim().length < 10} data-guide-next>
            {t("easy.vguide.next")} <ArrowRight className="size-5" aria-hidden />
          </Button>
        </form>
      ) : (
        <div className="space-y-3">
          <p className="whitespace-pre-line rounded-2xl border border-border bg-card p-4 text-lg leading-relaxed" data-guide-description>
            {proposed}
          </p>
          {choices([
            { key: "ok", label: t("easy.vguide.desc_ok"), run: () => (setDescEdited(true), answer("description", { description: proposed })), on: true },
            { key: "edit", label: t("easy.vguide.desc_edit"), run: () => (setTyping("description"), setText(proposed)) },
          ])}
        </div>
      );
  } else {
    // hammasi tayyor: bir ekranda tekshirish va joylash. Majburiylari — tepada; ixtiyoriylari — «Qo'shimcha» (2026-12-16)
    title = t("easy.vguide.done_title");
    const open = (s: GuideStep) => () => {
      setTyping(null);
      setText("");
      setErr(null);
      if (s === "where") setAmount("");
      setEditing(s);
    };
    /** ixcham qator: belgi, qiymat, qalamcha — butun qator bosilsa o'sha savol (2026-12-16, ega: "tekshirish juda uzun — qisqa qil") */
    const line = (s: GuideStep, label: string, icon: ReactNode, value: ReactNode) => (
      <li key={`${s}-${label}`}>
        <button
          type="button"
          onClick={open(s)}
          aria-label={`${label}: ${t("easy.wizard.change")}`}
          className="press flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-secondary/60"
          data-guide-edit={s}
        >
          <span className="shrink-0 text-muted-foreground" aria-hidden>
            {icon}
          </span>
          <span className="min-w-0 flex-1 text-base leading-snug">{value}</span>
          <Pencil className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </li>
    );
    const salary = draft.negotiable
      ? t("easy.vacancy.negotiable")
      : `${formatMoneyShort(parseMoney(draft.salaryFrom), locale)}${parseMoney(draft.salaryTo) ? ` – ${formatMoneyShort(parseMoney(draft.salaryTo), locale)}` : ""} · ${daily ? t("easy.vacancy.pay_daily") : t("easy.vacancy.pay_monthly")}`;
    const employerKnown = !!draft.employerType && draft.orgName.trim().length >= 2;
    // ixtiyoriy qo'shimchalar: javob bo'lsa — qiymati, bo'lmasa — «Qo'shish»
    const extraValue = (s: GuideStep): string | null => {
      const x = extraKeyOf(s);
      if (x) return draft.extras?.[x] ? extraOption(x, draft.extras[x]!) : null;
      if (s === "schedule") return draft.schedule ? tEnum("work_schedule", draft.schedule) : asked.has("schedule") ? t("easy.vguide.any") : null;
      if (s === "hours") return draft.hours !== undefined ? hoursText(draft.hours) : null;
      if (s === "gender") return draft.gender ? genderText(draft.gender) : null;
      if (s === "age") return draft.age ? ageText(draft.age) : null;
      // tajriba — sukut bo'yicha "shart emas" (e'lon matnida ham shunday)
      if (s === "experience") return t(`easy.vacancy.exp.${draft.experienceMonths}`);
      if (s === "notes") return draft.notes?.length ? draft.notes.join(", ") : asked.has("notes") ? t("easy.vguide.notes_none") : null;
      return null;
    };
    const extraLabel = (s: GuideStep): string => {
      const x = extraKeyOf(s);
      if (x) return t(`easy.vguide.x.${x}.label`);
      const map: Record<string, string> = {
        schedule: t("easy.vacancy.schedule"),
        hours: t("easy.vguide.hours_label"),
        gender: t("easy.vguide.gender_label"),
        age: t("easy.vguide.age_label"),
        experience: t("easy.vacancy.experience"),
        notes: t("easy.vguide.notes_label"),
      };
      return map[s] ?? s;
    };
    const imageKey = draft.profession?.id ?? `own:${professionName}`;
    const optional = optionalSteps(keys).filter((s) => s !== "employerType" && s !== "orgName" && guideRelevant(s, draft, keys));
    body = (
      <div className="space-y-4" data-guide-done>
        {/* e'lon — bitta ixcham karta: kasb, joy va maosh, telefon, kim beradi, matn (2 qator) */}
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card" data-guide-summary>
          {line("profession", t("easy.wizard.steps.specialist"), <Briefcase className="size-5" />, <span className="text-lg font-bold">{professionName}</span>)}
          {line(
            "where",
            t("easy.wizard.steps.location"),
            <MapPin className="size-5" />,
            <>
              {placeLabel(draft.place, regions, districts, name, t)} · <span className="font-semibold">{salary}</span>
            </>,
          )}
          {line("phone", t("easy.vacancy.phone"), <Phone className="size-5" />, <span className="tabular">{formatPhone(normalizePhone(draft.phone))}</span>)}
          {line(
            "employerType",
            t("easy.vacancy.employer_type"),
            <UserRound className="size-5" />,
            employerKnown ? (
              <>
                {draft.orgName} <span className="text-muted-foreground">· {t(`easy.vacancy.types.${draft.employerType}`)}</span>
              </>
            ) : (
              <span className="text-destructive" data-guide-employer-missing>
                {t("easy.vguide.employer_missing")}
              </span>
            ),
          )}
          {line("description", t("easy.vacancy.description"), <FileText className="size-5" />, <span className="line-clamp-2 whitespace-pre-line text-muted-foreground" data-guide-desc-preview>{draft.description}</span>)}
        </ul>

        {/* ixtiyoriy: kichik tugmalar — bosilsa o'sha savol, keyin yana shu ekran; javob berilgani — qiymati bilan */}
        {optional.length ? (
          <section className="space-y-2" data-guide-optional>
            <h2 className="text-base font-bold">
              {t("easy.vguide.optional_title")} <span className="font-normal text-muted-foreground">— {t("easy.vguide.optional_hint")}</span>
            </h2>
            <ul className="flex flex-wrap gap-2">
              {optional.map((s) => {
                const v = extraValue(s);
                return (
                  <li key={s} className="min-w-0 max-w-full">
                    <button
                      type="button"
                      onClick={open(s)}
                      className={cn(
                        "press inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold",
                        v ? "border-primary/40 bg-primary-soft text-primary-ink" : "border-border bg-card hover:border-primary/60",
                      )}
                      data-guide-optional-item={s}
                    >
                      {v ? <Check className="size-4 shrink-0" aria-hidden /> : <Plus className="size-4 shrink-0 text-primary-ink" aria-hidden />}
                      <span className="truncate">{v ? `${extraLabel(s)}: ${v}` : extraLabel(s)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {/* e'lon rasmi — joylashdan OLDIN, o'zi yaratiladi (2026-12-16) */}
        {imageEnabled && viewer.loggedIn ? (
          <ListingImageDraft
            entity="vacancy"
            professionId={draft.profession?.id ?? null}
            title={draft.title.trim() || professionName}
            gender={draft.gender === "male" || draft.gender === "female" ? draft.gender : null}
            value={draft.image ?? null}
            onChange={(image) => (setImageFor(imageKey), update({ image }))}
            auto={imageFor !== imageKey}
            onAuto={() => setImageFor(imageKey)}
            compact
          />
        ) : null}
        {/* 2026-11-18 (ega): raqam majburiy va hammaga ko'rinadi */}
        <PhonePublicNote kind="vacancy" compact />
        <FieldError message={error} />
        <Button
          type="button"
          size="xl"
          fullWidth
          className="h-14 text-lg"
          loading={pending}
          onClick={() => (employerKnown ? onPublish() : open(draft.employerType ? "orgName" : "employerType")())}
          data-guide-publish
        >
          {!pending ? <Check className="size-5" aria-hidden /> : null} {viewer.loggedIn ? t("easy.wizard.publish") : t("easy.wizard.login_to_publish")}
        </Button>
      </div>
    );
  }

  return (
    <div className="container-narrow pb-16 pt-3 sm:pt-6" inert={busy || undefined} aria-busy={busy || undefined} data-vacancy-guide data-guide-step={started ? (step ?? "done") : "intro"}>
      <header className="mb-5 space-y-3">
        <div className="flex items-center gap-2">
          {started ? (
            <button type="button" onClick={back} disabled={thinking} aria-label={t("easy.vguide.back")} className="press -ml-2 flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-secondary" data-guide-back>
              <ChevronLeft className="size-6" aria-hidden />
            </button>
          ) : (
            <Link href="/" aria-label={t("easy.vguide.back")} className="press -ml-2 flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-secondary">
              <ChevronLeft className="size-6" aria-hidden />
            </Link>
          )}
          <AiAvatar size="sm" busy={thinking} />
          <p className="min-w-0 flex-1 truncate text-base font-bold text-ai">{t("easy.vguide.title")}</p>
          {started ? (
            <span className="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground" data-guide-progress>
              {t("easy.vguide.progress", { done: progress.done, total: progress.total })}
            </span>
          ) : null}
        </div>
        {started ? (
          <div className="h-2 overflow-hidden rounded-full bg-border" aria-hidden>
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }} />
          </div>
        ) : null}
      </header>

      {started && understood.length && step ? (
        <p className="mb-4 flex flex-wrap items-center gap-1.5 text-sm font-semibold text-muted-foreground" data-guide-understood>
          {t("easy.vguide.understood")}
          {understood.map((u) => (
            <span key={u} className="inline-flex min-h-7 items-center rounded-full border border-primary/25 bg-card px-2.5 text-sm font-semibold text-primary-ink">
              {u}
            </span>
          ))}
        </p>
      ) : null}

      <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl" aria-live="polite">
        {title}
      </h1>
      {!started ? (
        <p className="mt-1 text-base text-muted-foreground">{t("easy.vguide.intro_hint")}</p>
      ) : step === null ? (
        <p className="mt-1 text-base text-muted-foreground">{t("easy.vguide.done_hint")}</p>
      ) : hint ? (
        <p className="mt-1 text-base text-muted-foreground" data-guide-hint>
          {hint}
        </p>
      ) : null}

      <div key={`${started ? step : "intro"}:${typing ?? ""}:${options.length}`} className="step-forward mt-5">
        {body}
      </div>
      <FieldError message={err} />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border pt-3">
        <button type="button" onClick={onClassic} className="inline-flex min-h-11 items-center text-sm font-semibold text-muted-foreground hover:text-foreground" data-guide-classic>
          {t("easy.vguide.classic")}
        </button>
        {started ? (
          <button
            type="button"
            onClick={() => (setStarted(false), setHistory([]), setAsked(new Set()), setOptions([]), setTyping(null), setText(""), setErr(null))}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
            data-guide-restart
          >
            <RotateCcw className="size-4" aria-hidden /> {t("easy.vguide.restart")}
          </button>
        ) : null}
      </div>
    </div>
  );
}
