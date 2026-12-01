import { safeInternalPath } from "@/lib/security/safe-path";
import type { AppMode } from "@/features/mode/mode";

/**
 * Kirish oqimi (2.0): yangi foydalanuvchi — BITTA xush kelibsiz ekrani (til + rol, rasmlar bilan) → o'z rolining bosh sahifasi.
 * Kirish — faqat kerak bo'lganda (e'lon berish, ariza): rol → kirish usuli → telefon/kod → profil → "Profilingiz tayyor!".
 * Tanishtiruv slaydlari (/start/tanishtiruv) ixtiyoriy — xush kelibsiz ekranidagi "Qanday ishlaydi?" havolasi. Qaysi qadam kerakligini faqat shu funksiya hal qiladi (bosh sahifa, /start, kirishdan keyin):
 * redirect sikli va qayta-qayta tanishtiruv bo'lmasligi uchun bitta joyda.
 *
 * - Qaytgan foydalanuvchi (kamida bitta roli tayyor) — hech qanday qadamsiz bosh sahifaga.
 * - Qidiruv robotlari — hech qachon (sahifa mazmuni darhol).
 * - Mehmon kirishga majburlanmaydi: bosh sahifa va e'lonlar ochiq; kirish — o'zi xohlaganda.
 * - Kirgan, lekin profili hali yo'q foydalanuvchi oqimga faqat uni boshlagan bo'lsa qaytariladi (ENTRY_COOKIE) — masalan,
 *   vakansiyadan tezkor ariza bergan odamni bosh sahifada profil to'ldirishga majburlamaymiz.
 */

/** Oqim boshlangan (til yoki rol tanlangan), "Profilingiz tayyor!" ekranida o'chiriladi */
export const ENTRY_COOKIE = "ib_entry";

/** Qidiruv robotlari va havola ko'rib chiquvchilar */
export const BOT_UA = /bot|crawl|spider|slurp|lighthouse|facebookexternalhit|preview|embedly|whatsapp|vkshare/i;

/**
 * "welcome" (2.0, 2026-11): til va rol — BITTA ekranda (/start/til); tanishtiruv slaydlari ixtiyoriy ("Qanday ishlaydi?").
 * "hello" (2026-12-01, ega: "kirish juda qiyin, 1 ta oynada kichik amaliyot bilan qil; familiya shartmas, nomer ham majburiy
 * emas — majburiy e'lon joylashda"): kirgandan keyin anketa YO'Q — ism yoki rol noma'lum bo'lsa bitta oyna (/start/salom),
 * aks holda darhol asosiy ekran. Telefon, kasb va boshqalar — faqat e'lon joylaganda.
 */
export type EntryStep = "welcome" | "login" | "hello" | "done";

export interface EntryState {
  bot: boolean;
  /** til cookie'si bor (foydalanuvchi tanlagan yoki kirishda profildan yozilgan) */
  localeChosen: boolean;
  /** xush kelibsiz ekrani o'tilgan (rol tanlangan) yoki tanishtiruv ko'rilgan / o'tkazib yuborilgan */
  introDone: boolean;
  mode: AppMode | null;
  /** named — profilda ism bor (Google/Telegram'dan keladi; bo'lmasa "hello" oynasida so'raladi) */
  session: { workerOnboarded: boolean; employerOnboarded: boolean; named?: boolean } | null;
  /** oqim boshlangan (ENTRY_COOKIE) */
  inFlow: boolean;
}

/** Ism bor deb hisoblanadi (kamida 2 harf) — "hello" oynasi va uning tekshiruvi bir xil qoida bilan */
export function hasName(firstName: string | null | undefined): boolean {
  return (firstName ?? "").trim().length >= 2;
}

/** Hali birorta roli tayyor emas — oqim faqat shunday foydalanuvchi uchun */
export function isNewcomer(s: Pick<EntryState, "session">): boolean {
  return !s.session || (!s.session.workerOnboarded && !s.session.employerOnboarded);
}

export function nextEntryStep(s: EntryState): EntryStep {
  if (s.bot || !isNewcomer(s)) return "done";
  // mehmon: birinchi ochilishda til + rol bitta ekranda, so'ng kirish
  if (!s.session) return s.introDone ? "login" : "welcome";
  // kirgan yangi foydalanuvchi: ism yoki rol noma'lum — bitta oyna; ikkalasi ma'lum — hech qanday qadam yo'q
  if (s.session.named === false || !s.mode) return "hello";
  return "done";
}

/**
 * Bosh sahifa ("/") ochilganda: oqimning qaysi qadamiga o'tkazish kerak (null — bosh sahifaning o'zi).
 * Til va tanishtiruv — faqat birinchi ochilishda; kirgan, oqimni boshlagan, lekin tugatmagan — to'xtagan qadamiga.
 */
export function homeEntryStep(s: EntryState): EntryStep | null {
  const step = nextEntryStep(s);
  // 2026-11-21 (ega, master prompt): birinchi ochilishda ham darhol chat — rol so'ralmaydi (AI yozilgan matndan aniqlaydi),
  // til — yuqori paneldagi tanlagichda. Xush kelibsiz ekrani (/start/til) faqat kirish oqimida (kirgan, profili yo'q)
  if (s.session && s.inFlow && step === "hello") return step;
  return null;
}

/** Asosiy ekran — chat (ega, 2026-11-20: "kirish oynasidan kirgandan keyin chatga kirsin; chatda tanlansin: ish qidirish yoki e'lon berish") */
export const CHAT_PATH = "/chat";

/** Oqim tugagach (yoki kerak bo'lmasa) — asosiy ekran (chat) yoki kelgan manzil. Ikkala rol uchun bir xil */
export function dashboardPath(mode: AppMode | null, employerOnboarded: boolean): string {
  void mode;
  void employerOnboarded;
  return CHAT_PATH;
}

/** Profil tugagach ko'rsatiladigan ekran (bir marta — faqat profil yaratish yakunidan) */
export const SUCCESS_PATH = "/start/tayyor";

/** Qadam → manzil. `next` — oqim tugagach qaytiladigan joy (faqat shu saytdagi yo'l) */
export function entryPath(step: EntryStep, ctx: { mode: AppMode | null; employerOnboarded?: boolean; next?: string | null }): string {
  const next = safeInternalPath(ctx.next ?? null, "") || null;
  const resume = next ? `/start?next=${encodeURIComponent(next)}` : "/start";
  switch (step) {
    case "welcome":
      return "/start/til";
    case "login":
      return `/auth?next=${encodeURIComponent(resume)}`;
    case "hello":
      return next ? `/start/salom?next=${encodeURIComponent(next)}` : "/start/salom";
    case "done":
      return next ?? dashboardPath(ctx.mode, ctx.employerOnboarded ?? false);
  }
}
