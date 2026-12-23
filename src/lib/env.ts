import { z } from "zod";

/**
 * Muhit o'zgaruvchilari. Client'ga faqat NEXT_PUBLIC_* chiqadi — ular `@/lib/env-public` da (zod'siz, mijoz kodi o'shandan
 * import qiladi). Server o'zgaruvchilari `getServerEnv` orqali, faqat server kodida ishlatiladi.
 */
export { publicEnv } from "./env-public";

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(10).optional(),
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_BOT_USERNAME: z.string().optional(),
  /** "1" — BotFather'da asosiy Mini App yoqilgan: kanal tugmalari t.me/<bot>?startapp=… (ilova Telegram ichida ochiladi) */
  TELEGRAM_MAIN_APP: z.string().optional(),
  TELEGRAM_WEBHOOK_SECRET: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  /** Xato monitoringi (Sentry, faqat server). Bo'lmasa o'chiq — `src/lib/monitoring.ts` */
  SENTRY_DSN: z.string().url().optional(),
  /** Google Play (TWA): paket nomi va imzo sertifikati SHA-256 barmoq izlari (vergul bilan) */
  ANDROID_PACKAGE_NAME: z.string().default("uz.ishtopdim.app"),
  ANDROID_SHA256_CERT_FINGERPRINTS: z.string().optional(),
  APP_URL: z.string().url().default("http://localhost:3000"),
  /**
   * IndexNow (Yandex, Bing): yangi/yopilgan vakansiya manzillari darhol bildiriladi. Kalit ommaviy (saytda
   * /indexnow-key.txt), 8–128 harf/raqam. Bo'lmasa — o'chiq. `features/search-ping`
   */
  INDEXNOW_KEY: z.string().optional(),
  /**
   * Google Indexing API: Google Cloud xizmat hisobi kaliti (JSON, butunligicha; MAXFIY — Vercel'da Sensitive). Xizmat
   * hisobi emaili Search Console'da sayt egasi (Owner) qilib qo'shilishi kerak. Bo'lmasa — o'chiq.
   */
  GOOGLE_INDEXING_SA_JSON: z.string().optional(),
  /** Kalitsiz Google (Workload Identity Federation): provayder manzili va xizmat hisobi — maxfiy emas (search-ping/core.ts) */
  GOOGLE_WIF_AUDIENCE: z.string().optional(),
  GOOGLE_INDEXING_SA_EMAIL: z.string().optional(),
  /** Google Search Console / Yandex Webmaster: sayt egaligini tasdiqlash kodi (meta teg "content" qiymati) */
  GOOGLE_SITE_VERIFICATION: z.string().optional(),
  YANDEX_VERIFICATION: z.string().optional(),
  /** Maxfiylik siyosati va do'kon sahifasidagi aloqa uchun email (ixtiyoriy) */
  SUPPORT_EMAIL: z.string().email().optional(),
  /** Huquqiy sahifalardagi operator rekvizitlari, masalan: «"Topdim" MChJ, STIR 123456789, Toshkent sh., ...» (ixtiyoriy) */
  LEGAL_OPERATOR: z.string().optional(),
  /**
   * Do'kon tekshiruvchisi (Google Play / App Store) uchun test kirish: shu raqam + doimiy 6 xonali kod telefon formasida
   * faqat alohida demo hisobga kiritadi (Telegram kerak emas). Ikkalasi ham bo'lmasa — o'chiq. Kodni faqat do'kon
   * konsolidagi "App access" bo'limiga yozing. Raqam egasining (SUPER_ADMIN_PHONES) raqami bo'lsa — o'chiq.
   */
  STORE_REVIEW_PHONE: z.string().optional(),
  STORE_REVIEW_CODE: z.string().regex(/^\d{6}$/).optional(),
  /** Footer'dagi rasmiy ijtimoiy tarmoqlar (to'liq https havola; bo'lmasa ko'rsatilmaydi — soxta havola yo'q) */
  SOCIAL_TELEGRAM_URL: z.string().url().optional(),
  /** bot post yuboradigan kanal: @username yoki -100… (bo'lmasa — SOCIAL_TELEGRAM_URL dagi t.me/<username>) */
  TELEGRAM_CHANNEL_ID: z.string().optional(),
  SOCIAL_INSTAGRAM_URL: z.string().url().optional(),
  SOCIAL_FACEBOOK_URL: z.string().url().optional(),
  /** AI yordamchi (Claude). Bo'lmasa AI tugmalari ko'rinmaydi */
  ANTHROPIC_API_KEY: z.string().optional(),
  /** Claude modeli; bo'lmasa src/lib/ai/client.ts dagi standart (claude-sonnet-5-5) */
  ANTHROPIC_MODEL: z.string().optional(),
  /** Google Gemini (bepul limit): bo'lsa AI uchun birinchi navbatda shu ishlatiladi */
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().optional(),
  /** Faqat sinov uchun: Gemini API o'rniga boshqa manzil (lokal soxta server) */
  GEMINI_BASE_URL: z.string().url().optional(),
  /**
   * SMS orqali kirish kodi (Eskiz.uz; ega, 2026-12-23): ikkalasi bo'lsa — Telegram'ga ulanmagan raqamga kod SMS bilan
   * yuboriladi. Bo'lmasa — avvalgidek faqat Telegram. ESKIZ_FROM — jo'natuvchi (standart "4546").
   */
  ESKIZ_EMAIL: z.string().optional(),
  ESKIZ_PASSWORD: z.string().optional(),
  ESKIZ_FROM: z.string().optional(),
  /** Faqat sinov uchun: Eskiz API o'rniga lokal soxta server */
  ESKIZ_BASE_URL: z.string().url().optional(),
  /** Kuniga eng ko'pi bilan nechta kirish SMS'i (pulni botlardan himoya; standart 500) */
  SMS_DAILY_LIMIT: z.number().int().positive().optional(),
  /** SMS matni (Eskiz'da tasdiqlangan shablon bilan aynan bir xil bo'lishi kerak); {code} — kod o'rni */
  SMS_LOGIN_TEMPLATE: z.string().includes("{code}").optional(),
  /** Admin panel alohida domeni, masalan admin.ishtopdim.uz (bo'lmasa /admin asosiy domenda) */
  ADMIN_HOST: z.string().optional(),
  /** Loyiha egasi(lar)ning telefon raqami: shu raqam bilan (tasdiqlangan holda) kirgan foydalanuvchi /admin da super_admin bo'ladi */
  SUPER_ADMIN_PHONES: z.string().optional(),
  /** Egasining emaili (Telegram'siz zaxira kirish): /auth/admin/tiklash shu manzilga parol o'rnatish havolasini yuboradi */
  SUPER_ADMIN_EMAILS: z.string().optional(),
  /** Kasb rasmlari generatsiyasi — matnli AI dan ALOHIDA kalit (alohida vakolat va xarajat nazorati). Bo'lmasa rasm yaratilmaydi, ikonka chiqadi */
  IMAGE_GEN_API_KEY: z.string().optional(),
  /** Google Gemini rasm modeli (standart: gemini-2.5-flash-image) */
  IMAGE_GEN_MODEL: z.string().optional(),
  /** Faqat sinov uchun: boshqa manzil (masalan lokal soxta server) */
  IMAGE_GEN_BASE_URL: z.string().url().optional(),
  /**
   * E'lon rasmi (ega, 2026-11-20: "e'lon oxirida «rasm yaratilsinmi?» — ha bo'lsa, e'longa mos real rasm"): OpenAI rasm modeli.
   * Bo'lmasa savol umuman chiqmaydi. Har rasm pulli — kunlik cheklov bazada (listing_images_daily_limit).
   */
  OPENAI_API_KEY: z.string().optional(),
  /** standart: gpt-image-2.6-flare (1.5 — 2026-12-01 da yopilgan); sifat: LISTING_IMAGE_QUALITY — low | medium | high, standart medium */
  LISTING_IMAGE_MODEL: z.string().optional(),
  LISTING_IMAGE_QUALITY: z.enum(["low", "medium", "high"]).optional(),
  /** Faqat sinov uchun: OpenAI API o'rniga boshqa manzil (lokal soxta server) */
  OPENAI_BASE_URL: z.string().url().optional(),
  /**
   * OpenAI matn modellari — Claude ishlamasa zaxira (moderatsiya, qidiruvni tushunish va h.k., lib/ai/openai-json.ts).
   * Standart: gpt-6.2-sol va tezkor gpt-6-luna.
   */
  OPENAI_TEXT_MODEL: z.string().optional(),
  OPENAI_FAST_MODEL: z.string().optional(),
  /** "0" — OpenAI matn zaxirasi o'chiq (kalit faqat rasm uchun ishlatiladi; E2E stendida — AI'siz qoidalar sinaladi) */
  OPENAI_TEXT_ENABLED: z.string().optional(),
  /** Payme (Paycom) merchant: kassa ID va kalit; PAYME_TEST=1 — test kassa */
  PAYME_MERCHANT_ID: z.string().optional(),
  PAYME_KEY: z.string().optional(),
  PAYME_TEST: z.string().optional(),
  /**
   * Fiskal chek (Payme CheckPerformTransaction → detail): IKPU (MXIK) kodi, qadoq kodi, QQS foizi — buxgalter beradi
   * (tasnif.soliq.uz). Kod bo'lmasa detail yuborilmaydi (avvalgidek).
   */
  PAYME_FISCAL_CODE: z.string().optional(),
  PAYME_FISCAL_PACKAGE_CODE: z.string().optional(),
  PAYME_FISCAL_VAT: z.number().int().min(0).max(100).optional(),
  /** Click SHOP API */
  CLICK_SERVICE_ID: z.string().optional(),
  CLICK_MERCHANT_ID: z.string().optional(),
  CLICK_SECRET_KEY: z.string().optional(),
});

/**
 * Sinov uchun tashqi API manzilini almashtirish (mock serverlar). Vercel production'da e'tiborsiz —
 * env o'zgaruvchisi tasodifan/qasddan qo'yilsa ham kalitlar (bot tokeni, AI kaliti) begona serverga ketmaydi.
 */
export function testOnlyOverride(value: string | undefined): string | undefined {
  if (!value || process.env.VERCEL_ENV === "production") return undefined;
  return value;
}

export function getServerEnv() {
  return serverSchema.parse({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_BOT_USERNAME: process.env.TELEGRAM_BOT_USERNAME,
    TELEGRAM_MAIN_APP: process.env.TELEGRAM_MAIN_APP || undefined,
    TELEGRAM_WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET,
    CRON_SECRET: process.env.CRON_SECRET,
    SENTRY_DSN: process.env.SENTRY_DSN || undefined,
    ANDROID_PACKAGE_NAME: process.env.ANDROID_PACKAGE_NAME || undefined,
    ANDROID_SHA256_CERT_FINGERPRINTS: process.env.ANDROID_SHA256_CERT_FINGERPRINTS,
    APP_URL: process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL,
    INDEXNOW_KEY: process.env.INDEXNOW_KEY || undefined,
    GOOGLE_INDEXING_SA_JSON: process.env.GOOGLE_INDEXING_SA_JSON || undefined,
    GOOGLE_WIF_AUDIENCE: process.env.GOOGLE_WIF_AUDIENCE || undefined,
    GOOGLE_INDEXING_SA_EMAIL: process.env.GOOGLE_INDEXING_SA_EMAIL || undefined,
    GOOGLE_SITE_VERIFICATION: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    YANDEX_VERIFICATION: process.env.YANDEX_VERIFICATION || undefined,
    SUPPORT_EMAIL: process.env.SUPPORT_EMAIL || undefined,
    LEGAL_OPERATOR: process.env.LEGAL_OPERATOR || undefined,
    STORE_REVIEW_PHONE: process.env.STORE_REVIEW_PHONE || undefined,
    // noto'g'ri formatdagi kod butun muhitni yiqitmasin — funksiya o'chiq qoladi
    STORE_REVIEW_CODE: /^\d{6}$/.test(process.env.STORE_REVIEW_CODE ?? "") ? process.env.STORE_REVIEW_CODE : undefined,
    SOCIAL_TELEGRAM_URL: process.env.SOCIAL_TELEGRAM_URL || undefined,
    TELEGRAM_CHANNEL_ID: process.env.TELEGRAM_CHANNEL_ID || undefined,
    SOCIAL_INSTAGRAM_URL: process.env.SOCIAL_INSTAGRAM_URL || undefined,
    SOCIAL_FACEBOOK_URL: process.env.SOCIAL_FACEBOOK_URL || undefined,
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || undefined,
    ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL || undefined,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || undefined,
    GEMINI_MODEL: process.env.GEMINI_MODEL || undefined,
    GEMINI_BASE_URL: testOnlyOverride(process.env.GEMINI_BASE_URL),
    ESKIZ_EMAIL: process.env.ESKIZ_EMAIL?.trim() || undefined,
    ESKIZ_PASSWORD: process.env.ESKIZ_PASSWORD || undefined,
    ESKIZ_FROM: process.env.ESKIZ_FROM?.trim() || undefined,
    ESKIZ_BASE_URL: testOnlyOverride(process.env.ESKIZ_BASE_URL),
    // noto'g'ri qiymat butun muhitni yiqitmasin — standart chek
    SMS_DAILY_LIMIT: /^\d{1,6}$/.test(process.env.SMS_DAILY_LIMIT ?? "") && Number(process.env.SMS_DAILY_LIMIT) > 0 ? Number(process.env.SMS_DAILY_LIMIT) : undefined,
    SMS_LOGIN_TEMPLATE: process.env.SMS_LOGIN_TEMPLATE?.includes("{code}") ? process.env.SMS_LOGIN_TEMPLATE : undefined,
    ADMIN_HOST: process.env.ADMIN_HOST || undefined,
    SUPER_ADMIN_PHONES: process.env.SUPER_ADMIN_PHONES || undefined,
    SUPER_ADMIN_EMAILS: process.env.SUPER_ADMIN_EMAILS || undefined,
    IMAGE_GEN_API_KEY: process.env.IMAGE_GEN_API_KEY || undefined,
    IMAGE_GEN_MODEL: process.env.IMAGE_GEN_MODEL || undefined,
    IMAGE_GEN_BASE_URL: testOnlyOverride(process.env.IMAGE_GEN_BASE_URL),
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || undefined,
    LISTING_IMAGE_MODEL: process.env.LISTING_IMAGE_MODEL || undefined,
    LISTING_IMAGE_QUALITY: (["low", "medium", "high"] as const).find((q) => q === process.env.LISTING_IMAGE_QUALITY),
    OPENAI_BASE_URL: testOnlyOverride(process.env.OPENAI_BASE_URL),
    OPENAI_TEXT_MODEL: process.env.OPENAI_TEXT_MODEL || undefined,
    OPENAI_FAST_MODEL: process.env.OPENAI_FAST_MODEL || undefined,
    OPENAI_TEXT_ENABLED: process.env.OPENAI_TEXT_ENABLED || undefined,
    PAYME_MERCHANT_ID: process.env.PAYME_MERCHANT_ID || undefined,
    PAYME_KEY: process.env.PAYME_KEY || undefined,
    PAYME_TEST: process.env.PAYME_TEST || undefined,
    // noto'g'ri formatdagi fiskal kod butun muhitni yiqitmasin — detail yuborilmaydi (avvalgidek)
    PAYME_FISCAL_CODE: /^\d{17}$/.test(process.env.PAYME_FISCAL_CODE ?? "") ? process.env.PAYME_FISCAL_CODE : undefined,
    PAYME_FISCAL_PACKAGE_CODE: /^\d{1,20}$/.test(process.env.PAYME_FISCAL_PACKAGE_CODE ?? "") ? process.env.PAYME_FISCAL_PACKAGE_CODE : undefined,
    PAYME_FISCAL_VAT: /^\d{1,2}$/.test(process.env.PAYME_FISCAL_VAT ?? "") ? Number(process.env.PAYME_FISCAL_VAT) : undefined,
    CLICK_SERVICE_ID: process.env.CLICK_SERVICE_ID || undefined,
    CLICK_MERCHANT_ID: process.env.CLICK_MERCHANT_ID || undefined,
    CLICK_SECRET_KEY: process.env.CLICK_SECRET_KEY || undefined,
  });
}
