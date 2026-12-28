import type { AppMode } from "@/features/mode/mode";
import { NO_FILTERS, type QuickFilters, type QuickForm, type QuickMode, type QuickOption, type QuickResult } from "@/features/find/quick-types";
import type { FamilyCategory } from "@/features/find/families";
import { normalizeText } from "@/features/search/understand";
import type { PostChoiceGroup, PostOutcome, PostPreview } from "@/features/find/quick-post-types";
import type { PostAsk, PostDraft } from "./post-logic";

/** Asosiy ekrandagi chat — sof qismlar (turlar va qaror qoidalari): mijoz komponenti va unit test uchun */

export type Role = QuickMode;
export type Ask = "role" | "profession" | "place";

/** Hozir qidirilayotgan narsa (savollarga javob bilan to'ladi) */
export interface Draft {
  text: string;
  profession: string;
  nodeId: string | null;
  place: string;
  placeKnown: boolean;
  /** hudud foydalanuvchining o'z gapida aytilgan (eslab qolingan yoki qatorda tanlangan emas) */
  placeSaid?: boolean;
  filters: QuickFilters;
  places: QuickOption[];
  /** prepareQuick qaysi rejimda tushungan (filtrlar shu rejimniki) */
  formMode: Role;
  /** kasb bir marta so'raldi — ikkinchi marta so'ralmaydi (tushunilmasa ham yozilgan so'z bilan qidiriladi) */
  askedProfession: boolean;
  /** kamida bitta savol berildi (rol, kasb yoki hudud) — oxirida "Endi nima qilamiz?" tanlovi (ega, 2026-11-22) */
  guided?: boolean;
  /** "Mavjud e'lonlarni ko'rish" tanlangan — keyingi qidiruvlarda (boshqa viloyat) tanlov qayta so'ralmaydi */
  see?: boolean;
  /** butun soha ("kuryer", "IT") — kasb so'ralmaydi, shu sohaning hamma vakansiyalari (families.ts) */
  category?: FamilyCategory | null;
  /** "Hamma ishlar" / "Hamma ishchilar" tanlandi (yoki "farqi yo'q" deb yozildi) — kasbsiz qidiruv */
  anyProfession?: boolean;
}

export type AiPart =
  | { kind: "thinking"; text?: string }
  | { kind: "searching"; mode: Role }
  | { kind: "reply"; text: string }
  | { kind: "ask"; ask: Ask; mode: Role | null; word?: string; profession?: string; options?: QuickOption[] }
  | { kind: "post"; who: "worker" | "employer" | null; query: string }
  /**
   * Chatda ishchi e'loni (3-bosqich): bittadan savol. `word` — tushunilmagan kasb; `retry` — javob tushunilmadi (qayta
   * so'ralmoqda); `question`/`groups` — "aynan qaysi biri?" variantlari; `options` — viloyat tugmalari
   */
  /**
   * draft — savol berilgan paytdagi e'lon; back — «Orqaga» bosilsa qaytadigan qadam (oldingi savol yoki karta, o'z «back»i
   * bilan — zanjir; ega, 2026-12-28)
   */
  | { kind: "post-ask"; ask: PostAsk; intro?: boolean; word?: string; retry?: boolean; question?: string; groups?: PostChoiceGroup[]; options?: QuickOption[]; draft?: PostDraft; back?: AiPart }
  /** "E'loningiz shunday ko'rinadi" — "Joylash" tugmasi va rozilik yozuvi bilan */
  | { kind: "post-preview"; preview: PostPreview; back?: AiPart }
  /** joylash natijasi (haqiqiy holat) */
  | { kind: "post-done"; outcome: PostOutcome }
  /**
   * Kasb va hudud tayyor, savol-javob bilan kelindi — "Endi nima qilamiz?": ish izlovchi — mavjud e'lonlar yoki o'zi haqida
   * e'lon; ish beruvchi — mavjud ishchilar yoki vakansiya joylash (ega, 2026-11-22)
   */
  | { kind: "next"; mode: Role; draft: Draft; label: string }
  | { kind: "results"; mode: Role; result: QuickResult; query: string; draft: Draft }
  | { kind: "error"; message: string };

export interface Msg {
  id: number;
  /** foydalanuvchi yozgani yoki tanlagani */
  you?: string;
  ai?: AiPart;
  /** savolga javob berildi — tugmalari endi ko'rinmaydi */
  answered?: boolean;
  /** yaratilgan vaqt (ms) — pufakchada soat:daqiqa (Telegram kabi, 2026-12-12) */
  at?: number;
  /**
   * paydo bo'lish animatsiyasisiz: server oldindan chizgan birinchi qadamning o'rnini bosuvchi xabarlar (tezlik, 2026-12-12) —
   * ekranda allaqachon turgan narsa qayta "uchib kirmasin"
   */
  still?: boolean;
}

/**
 * Kasb aytilmagan, lekin turi aytilgan ("kunlik ish", "masofaviy ish", "tajriba talab qilinmaydigan ish") — odam istalgan
 * kasbdagi shunday ishni so'rayapti: kasb so'ralmaydi
 */
function broadAsk(d: Pick<Draft, "filters" | "place">): boolean {
  const f = d.filters ?? NO_FILTERS;
  return f.pay === "daily" || f.noexp || f.exp || f.schedule !== null || d.place === "remote";
}

/** Keyingi savol (yoki null — qidirishga tayyor). Sof funksiya — unit testda */
export function nextAsk(
  d: Pick<Draft, "nodeId" | "profession" | "placeKnown" | "askedProfession"> & Partial<Pick<Draft, "filters" | "place" | "category" | "anyProfession">>,
  role: Role | null,
): Ask | null {
  if (!role) return "role";
  const prof = d.profession.trim();
  const skip = (!prof && broadAsk({ filters: d.filters ?? NO_FILTERS, place: d.place ?? "" })) || !!d.anyProfession || (role === "jobs" && !!d.category);
  if (!d.nodeId && !skip && (!prof || !d.askedProfession)) return "profession";
  if (!d.placeKnown) return "place";
  return null;
}

/**
 * Tushunilmagan so'z — odam qanday yozgan bo'lsa shunday (katta-kichik harfi bilan): "Kosmonavt" → «Kosmonavt»
 * ("kosmonavt" emas). Matnda topilmasa — tushunilgan shakli.
 */
export function shownWord(word: string, text: string): string {
  const w = word.trim();
  const i = w ? text.toLowerCase().indexOf(w.toLowerCase()) : -1;
  return i >= 0 ? text.slice(i, i + w.length) : w;
}

/**
 * «X degan kasbni tushunmadim» — faqat qisqa so'rovda (kasbni o'zi yozgan: "kosmonavt kerak"). Uzun gapda (o'zini
 * tanishtirish: ism, sana, qayerda ishlagani) tasodifiy so'z ko'rsatilmaydi — oddiy savol "Qanday ish qidiryapsiz?"
 * (ega, 2026-12-09: "…tortlar пиширганман нима" — «пиширганман» degan kasbni tushunmadim, deb javob berilgan)
 */
export const UNKNOWN_WORD_MAX_WORDS = 6;
export function unknownWord(d: Pick<Draft, "nodeId" | "profession" | "text">): string | undefined {
  if (d.nodeId || !d.profession.trim()) return undefined;
  if (normalizeText(d.text).split(" ").filter(Boolean).length > UNKNOWN_WORD_MAX_WORDS) return undefined;
  return shownWord(d.profession, d.text);
}

export function draftFromForm(form: QuickForm): Draft {
  return {
    text: form.text,
    profession: form.profession,
    nodeId: form.nodeId,
    place: form.place,
    placeKnown: !!form.placeKnown,
    placeSaid: !!form.placeSaid,
    filters: form.filters ?? NO_FILTERS,
    places: form.places,
    formMode: form.mode,
    askedProfession: false,
    category: form.category ?? null,
  };
}

/**
 * Bosh sahifadagi qidiruv qatorida tanlangan hudud — shu qurilmada eslab qolingan viloyatdan ustun (qatorda "Butun O'zbekiston"
 * tanlansa — butun O'zbekiston); matnda hudud aytilgan bo'lsa — o'shanisi qoladi. "Masofaviy" — faqat ish qidirishda (ishchi
 * qidirilsa — eslab qolingani yoki savol)
 */
export function withPlace(d: Draft, r: Role | null, place?: QuickOption): Draft {
  if (!place || d.placeSaid) return d;
  if (place.value === "remote" && r === "workers") return d;
  return { ...d, place: place.value, placeKnown: true };
}

/**
 * "Kasbingiz qanday?" savoliga javobda hudud ham aytilgan bo'lsa ("Toshkentda sotuvchi") — o'sha (oldin tanlangan yoki eslab
 * qolingandan ustun); aytilmagan bo'lsa — avvalgi hudud saqlanadi (yo'q bo'lsa — eslab qolingani)
 */
export function answerPlace(d: Pick<Draft, "place" | "placeKnown" | "placeSaid">, f: Pick<QuickForm, "place" | "placeKnown" | "placeSaid">): Pick<Draft, "place" | "placeKnown" | "placeSaid"> {
  if (f.placeSaid || (f.placeKnown && !d.placeKnown)) return { place: f.place, placeKnown: true, placeSaid: !!f.placeSaid };
  return { place: d.place, placeKnown: d.placeKnown, placeSaid: d.placeSaid };
}

/**
 * "Kasbingiz qanday?" savoliga "farqi yo'q", "hammasi", "любая" deb yozildi — kasbsiz qidiruv ("Hamma ishlar" tugmasi bilan bir xil).
 * Ega, 2026-11-22: "«ish kerak», «работа» deb yozsa ham natija topilsin".
 */
const ANY_PROFESSION = new Set(
  [
    "hammasi", "hamma", "hamma ishlar", "hamma ish", "hamma ishchilar", "barchasi", "barcha", "barcha ishlar", "farqi yoq", "farqi yo'q", "farq qilmaydi",
    "istalgan", "istalgan ish", "har qanday", "har qanday ish", "bari bir", "baribir", "nima bolsa ham", "nima bo'lsa ham", "boshqasi",
    "lyubaya", "lyuboy", "lyubaya rabota", "vse", "vsyo", "bez raznitsy", "bez raznitsi", "nevajno", "ne vajno", "any", "all", "anything", "whatever",
  ].map((w) => normalizeText(w)),
);

export function isAnyProfession(text: string): boolean {
  return ANY_PROFESSION.has(normalizeText(text).replace(/[.!?,]+$/g, "").trim());
}

/**
 * Hudud tanlovi: "Butun O'zbekiston", keyin viloyatlar (bazadagi tartibda: Toshkent shahri, Toshkent viloyati, …); masofaviy —
 * faqat ish qidirishda, oxirida. Chatda avval birinchi 3 tasi, qolgani "Hammasi" yoki qidiruv bilan (ega, 2026-11-22).
 */
export function placeChoices(places: QuickOption[], mode: Role): QuickOption[] {
  const regions = places.filter((p) => p.value !== "all" && p.value !== "remote" && !p.value.includes("~"));
  const all = places.find((p) => p.value === "all");
  const remote = mode === "jobs" ? places.find((p) => p.value === "remote") : undefined;
  return [...(all ? [all] : []), ...regions, ...(remote ? [remote] : [])];
}

/** Hamma narsa tayyor: savol-javob bilan kelingan bo'lsa — avval tanlov, aks holda (bitta to'liq gap) — darhol qidiruv */
/**
 * Kasb va hudud tayyor — darhol qidiruv. Ega (2026-12-12): «Endi nima qilamiz?» oralig'i olib tashlandi — "mavjud e'lonlarni
 * chiqarib, tagiga «Barchasini ko'rish», keyin «E'lon berish» alohida ajralib tursin" (natija ostida, start-chat Results).
 * `d` — eski chaqiruvlar bilan moslik uchun (savol-javob yoki bitta gap — farqi yo'q).
 */
export function readyStep(d: Pick<Draft, "guided" | "see">): "next" | "search" {
  void d;
  return "search";
}

/** Tanlovdan keyingi e'lon uchun hudud: viloyat tanlangan bo'lsa — o'sha (slug), "Butun O'zbekiston"/masofaviy — yo'q */
export function regionSlugOf(place: string): string | null {
  return place && place !== "all" && place !== "remote" ? (place.split("~")[0] ?? null) : null;
}

export function roleOfMode(mode: AppMode | null): Role | null {
  return mode === "employer" ? "workers" : mode === "worker" ? "jobs" : null;
}

/**
 * Chat qadamining nomi — statistika uchun (2026-12-10, ega: "odamlar qayerda qolib ketyapti"): har savol, natija va
 * joylash holati alohida yoziladi, shunda qaysi savoldan keyin suhbat to'xtagani ko'rinadi. Matn yozilmaydi.
 */
export function chatStepName(ai: AiPart): string | null {
  switch (ai.kind) {
    case "ask":
      return `ask_${ai.ask}`;
    case "post-ask":
      return ai.retry ? `${ai.ask}_retry` : ai.ask;
    case "post-preview":
      return "post_preview";
    case "post-done":
      return `post_done_${ai.outcome.info.state}`;
    case "results":
      return ai.result.total > 0 ? "results" : ai.result.similar ? "results_similar" : "results_none";
    case "next":
      return "next";
    case "post":
      return "post_choice";
    case "error":
      return "error";
    default:
      return null;
  }
}


/**
 * Bo'sh natija, mehmon (kirmagan) — "Xabar olish" havolasi (2026-12-12, ega: "odamlarni olib qolishimiz kerak").
 * 7 kunda ish qidiruvlarining 77 % i bo'sh chiqdi, ularning 87 % i kirmagan mehmonniki: kirgan ish izlovchining bo'sh
 * qidiruvi o'zi saqlanadi va mos ish chiqsa ertalab xabar keladi (runQuick → saved_searches, 0021), mehmonniki esa
 * yo'qolardi. Havola kirish oynasini ochadi, kirgach /chat?q=…&region=… shu qidiruvni qayta bajaradi — endi saqlanadi.
 * Kasbsiz ("hamma ishlar") yoki bo'sh qidiruvda — null (saqlanadigan narsa yo'q).
 */
export function alertLoginHref(d: Pick<Draft, "profession" | "text" | "place" | "anyProfession">, query = ""): string | null {
  if (d.anyProfession) return null;
  const what = (d.profession || query || d.text).replace(/\s+/g, " ").trim().slice(0, 200);
  if (!what) return null;
  const q = new URLSearchParams({ q: what });
  if (d.place) q.set("region", d.place);
  return `/auth?next=${encodeURIComponent(`/chat?${q.toString()}`)}`;
}

/** «Orqaga» qayerga olib boradi: oldingi savol (o'sha paytdagi e'lon bilan) yoki tayyor karta */
export type PostBackPart = Extract<AiPart, { kind: "post-ask" }> | Extract<AiPart, { kind: "post-preview" }>;

/** Ochiq (javob berilmagan) savol yoki karta — suhbatdagi oxirgi yordamchi xabari bo'lsa */
export function openPostPart(msgs: readonly { ai?: AiPart; answered?: boolean }[]): PostBackPart | null {
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i]!;
    if (!m.ai) continue;
    return (m.ai.kind === "post-ask" || m.ai.kind === "post-preview") && !m.answered ? m.ai : null;
  }
  return null;
}

/**
 * Yangi qadam uchun «Orqaga» manzili (ega, 2026-12-28: "nimanidir xato belgilab qo'ysa orqaga qaytib tahrirlashi uchun"):
 * javob berilayotgan savol — agar keyingi qadam boshqa savol yoki karta bo'lsa; shu savol qayta so'ralsa — uning o'z manzili.
 * Qadamlar ketma-ketligi suhbat tarixidan emas, shu zanjirdan olinadi (orqaga qaytilgandan keyin ham to'g'ri).
 */
export function postBackFor(prev: PostBackPart | null, next: PostAsk | "preview"): AiPart | undefined {
  if (!prev) return undefined;
  if (prev.kind === "post-ask" && prev.ask === next) return prev.back;
  return prev;
}

/** Ochiq qadamdagi «Orqaga» manzili; yo'q bo'lsa (birinchi savol, javob berilgan, e'lon tugagan) — null */
export function postBackTarget(msgs: readonly { ai?: AiPart; answered?: boolean }[]): PostBackPart | null {
  const back = openPostPart(msgs)?.back;
  if (!back || (back.kind !== "post-ask" && back.kind !== "post-preview")) return null;
  return back.kind === "post-ask" && !back.draft ? null : back;
}
