import "server-only";

import { getServerEnv } from "@/lib/env";
import { logAiUsage } from "./usage";

/**
 * Ovoz → matn (ega, 2026-12-16: "gapirsa matnga xatosiz tushunib yo'naltirib bersin, 3 tilda"). OpenAI `gpt-transcribe`
 * ($0.0045 / daqiqa; 15 soniyalik gap ≈ $0.001): o'zbek, rus va ingliz tili, bir gapda aralash ham. Kontekst va kalit so'zlar
 * (kasb, shahar) aniqlikni oshiradi; o'zbekcha — saytdagi kabi lotin (o', g') yoki tanlangan til kirill bo'lsa — kirill.
 * Ovoz bizda saqlanmaydi: faqat shu so'rovda OpenAI'ga uzatiladi. Boshqa model: Vercel'da OPENAI_TRANSCRIBE_MODEL.
 */
export const TRANSCRIBE_DEFAULT_MODEL = "gpt-transcribe";
/**
 * 2026-12-17 tekshiruvi: OpenAI'ning ikkala modeli ham "languages" ishorasida 'uz'ni rad etadi (400) — til ishorasi
 * yuborilmaydi (til o'zi aniqlanadi), o'zbekcha kontekst va kalit so'zlar yetarli.
 */
export const VOICE_LANGUAGES = [] as readonly string[];

/** Tez-tez aytiladigan joy va kasb nomlari — faqat ishora (aytilmagan so'z matnga qo'shilmaydi) */
const KEYWORDS = [
  "Ish topdim",
  "vakansiya",
  "Toshkent",
  "Chilonzor",
  "Yunusobod",
  "Yakkasaroy",
  "Mirzo Ulug'bek",
  "Sergeli",
  "Samarqand",
  "Buxoro",
  "Farg'ona",
  "Andijon",
  "Namangan",
  "Qarshi",
  "Nukus",
  "Urganch",
  "Termiz",
  "Navoiy",
  "Jizzax",
  "Guliston",
  "oshpaz",
  "ofitsiant",
  "sotuvchi",
  "haydovchi",
  "farrosh",
  "kuryer",
  "buxgalter",
  "santexnik",
  "elektrik",
  "qorovul",
];

/** Kalit so'zlar (joy va kasb nomlari) — jonli tanish ham shulardan */
export function voiceKeywords(): string[] {
  return [...KEYWORDS];
}

/** Kontekst: sayt nima haqida; o'zbekcha qaysi yozuvda (tanlangan tilga qarab) */
export function voicePrompt(locale: string): string {
  if (locale === "oz")
    return "Иш топдим — иш ва ишчи топиш сайти. Одамлар иш қидиради ёки эълон беради: касб, вилоят, туман, маош. Ўзбекча — кирилл ёзувида.";
  if (locale === "ru") return "Ish topdim — сайт поиска работы и работников в Узбекистане: профессия, город, район, зарплата. Узбекскую речь писать латиницей (o', g').";
  if (locale === "en") return "Ish topdim — a job site in Uzbekistan: profession, region, district, salary. Write Uzbek speech in Latin script (o', g').";
  return "Ish topdim — ish va ishchi topish sayti. Odamlar ish qidiradi yoki e'lon beradi: kasb, viloyat, tuman, maosh. O'zbekcha — lotin yozuvida: o', g', sh, ch.";
}

/** o‘ g‘ ʻ ʼ ’ → saytdagi oddiy apostrof; ortiqcha bo'shliqlar */
export function cleanTranscript(text: string): string {
  return text
    .replace(/[‘’ʻʼ`´]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
}

/** So'rov shakli (tekshiruv ham aynan shuni yuboradi) */
export function transcribeForm(audio: Blob, filename: string, locale: string, model: string, hints = true): FormData {
  const form = new FormData();
  form.set("file", audio, filename);
  form.set("model", model);
  form.set("prompt", voicePrompt(locale));
  form.set("response_format", "json");
  if (hints) {
    for (const l of VOICE_LANGUAGES) form.append("languages[]", l);
    for (const k of KEYWORDS) form.append("keywords[]", k);
  }
  return form;
}

export type TranscribeResult = { ok: true; text: string; language: string | null } | { ok: false; error: "not_configured" | "empty" | "failed" };

export async function transcribeAudio(audio: Blob, filename: string, locale: string): Promise<TranscribeResult> {
  const env = getServerEnv();
  if (!env.OPENAI_API_KEY) return { ok: false, error: "not_configured" };
  const model = process.env.OPENAI_TRANSCRIBE_MODEL?.trim() || TRANSCRIBE_DEFAULT_MODEL;
  const base = (env.OPENAI_BASE_URL || "https://api.openai.com").replace(/\/$/, "");
  const started = Date.now();

  const send = async (hints: boolean) => {
    const form = transcribeForm(audio, filename, locale, model, hints);
    return fetch(`${base}/v1/audio/transcriptions`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
  };

  let error: string | null = null;
  try {
    let res = await send(true);
    // kalit so'z ishoralari qabul qilinmasa — ularsiz bir marta (jurnalda ko'rinadi)
    if (res.status === 400) {
      console.warn(`[voice] hints rejected: ${(await res.text().catch(() => "")).slice(0, 200)}`);
      res = await send(false);
    }
    if (!res.ok) {
      error = `http_${res.status}`;
      return { ok: false, error: "failed" };
    }
    const data = (await res.json().catch(() => null)) as { text?: string; languages?: { code?: string }[] } | null;
    const text = cleanTranscript(data?.text ?? "");
    if (!text) {
      error = "empty";
      return { ok: false, error: "empty" };
    }
    return { ok: true, text, language: data?.languages?.[0]?.code ?? null };
  } catch (e) {
    error = e instanceof Error ? e.message : "network";
    return { ok: false, error: "failed" };
  } finally {
    await logAiUsage({ feature: "voice", provider: "openai", model, ok: !error, latencyMs: Date.now() - started, error });
  }
}
