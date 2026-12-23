import "server-only";

import { getServerEnv } from "@/lib/env";
import { GEMINI_DEFAULT_MODEL } from "./gemini";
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

/** /api/voice'ning maxDuration'i 45 s — ikkala urinish shu ichida tugasin */
const TOTAL_BUDGET_MS = 40_000;
const OPENAI_TIMEOUT_MS = 30_000;

/**
 * Ovoz → matn: avval OpenAI; u ishlamasa (kalit eskirgan, pul tugagan, tarmoq) — Gemini (GEMINI_API_KEY bo'lsa).
 * Prod 2026-12-22: OpenAI kaliti muddati tugab, ovoz butunlay ishlamay qoldi — zaxira shuning uchun. Bo'sh gap («empty»)
 * zaxiraga yuborilmaydi: ovoz yetib kelgan, faqat gap yo'q.
 */
export async function transcribeAudio(audio: Blob, filename: string, locale: string): Promise<TranscribeResult> {
  const env = getServerEnv();
  if (!env.OPENAI_API_KEY && !env.GEMINI_API_KEY) return { ok: false, error: "not_configured" };
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  if (env.OPENAI_API_KEY) {
    const first = await openaiTranscribe(audio, filename, locale, env.OPENAI_API_KEY, env.OPENAI_BASE_URL);
    if (first.ok || first.error === "empty" || !env.GEMINI_API_KEY) return first;
  }
  const remaining = deadline - Date.now();
  if (remaining < 3_000) return { ok: false, error: "failed" };
  return geminiTranscribe(audio, locale, env.GEMINI_API_KEY!, env.GEMINI_MODEL, env.GEMINI_BASE_URL, remaining);
}

/** Xato javobidan qisqa matn (kalit javobda qaytmaydi) — jurnalda nima bo'lgani ko'rinsin ("kalit eskirgan" va h.k.) */
function errorText(status: number, body: string): string {
  let msg = body;
  try {
    msg = (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? body;
  } catch {
    /* matn o'zi */
  }
  const short = msg.replace(/\s+/g, " ").trim().slice(0, 160);
  return short ? `http_${status}: ${short}` : `http_${status}`;
}

async function openaiTranscribe(audio: Blob, filename: string, locale: string, apiKey: string, baseUrl: string | undefined): Promise<TranscribeResult> {
  const model = process.env.OPENAI_TRANSCRIBE_MODEL?.trim() || TRANSCRIBE_DEFAULT_MODEL;
  const base = (baseUrl || "https://api.openai.com").replace(/\/$/, "");
  const started = Date.now();

  const send = async (hints: boolean) => {
    const form = transcribeForm(audio, filename, locale, model, hints);
    return fetch(`${base}/v1/audio/transcriptions`, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(OPENAI_TIMEOUT_MS),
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
      error = errorText(res.status, (await res.text().catch(() => "")).slice(0, 600));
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
    if (error && error !== "empty") console.warn(`[voice] openai ${model} failed: ${error}`);
    await logAiUsage({ feature: "voice", provider: "openai", model, ok: !error, latencyMs: Date.now() - started, error });
  }
}

/** Gemini qabul qiladigan nomlar (m4a — mp4 konteyneri; boshqalari o'zicha) */
export function geminiAudioMime(mime: string): string {
  const m = mime.split(";")[0]!.trim().toLowerCase();
  if (m === "audio/x-m4a" || m === "audio/m4a") return "audio/mp4";
  if (m === "audio/mpeg") return "audio/mp3";
  if (m === "audio/x-wav") return "audio/wav";
  return m || "audio/webm";
}

/** Gemini uchun ko'rsatma: faqat aytilganini yozsin (javob — faqat matn, izohsiz) */
export function geminiVoiceInstruction(locale: string): string {
  return [
    "You transcribe a short voice message for a job website in Uzbekistan. Speech may be Uzbek, Russian or English, or mixed.",
    "Write exactly what was said, word for word. Do not translate, answer, summarize or add anything.",
    "Return only the transcript text: no quotes, no labels, no comments. If there is no speech, return an empty response.",
    `Context and spelling: ${voicePrompt(locale)}`,
    `Names that may be spoken (use only if actually said): ${KEYWORDS.join(", ")}.`,
  ].join("\n");
}

async function geminiTranscribe(audio: Blob, locale: string, apiKey: string, modelEnv: string | undefined, baseUrl: string | undefined, budgetMs: number): Promise<TranscribeResult> {
  const model = process.env.GEMINI_TRANSCRIBE_MODEL?.trim() || modelEnv || GEMINI_DEFAULT_MODEL;
  const base = (baseUrl ?? "https://generativelanguage.googleapis.com").replace(/\/$/, "");
  const started = Date.now();
  let error: string | null = null;
  try {
    const data = Buffer.from(await audio.arrayBuffer()).toString("base64");
    const res = await fetch(`${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: geminiVoiceInstruction(locale) }] },
        contents: [{ role: "user", parts: [{ inlineData: { mimeType: geminiAudioMime(audio.type), data } }, { text: "Transcribe this voice message." }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 400, thinkingConfig: { thinkingBudget: 0 } },
      }),
      signal: AbortSignal.timeout(budgetMs),
    });
    if (!res.ok) {
      error = errorText(res.status, (await res.text().catch(() => "")).slice(0, 600));
      return { ok: false, error: "failed" };
    }
    const json = (await res.json().catch(() => null)) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] } | null;
    const raw = json?.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("") ?? "";
    // model ba'zan gapni qo'shtirnoqqa oladi
    const text = cleanTranscript(raw.replace(/^\s*["«“]+|["»”]+\s*$/g, ""));
    if (!text) {
      error = "empty";
      return { ok: false, error: "empty" };
    }
    return { ok: true, text, language: null };
  } catch (e) {
    error = e instanceof Error ? e.message : "network";
    return { ok: false, error: "failed" };
  } finally {
    if (error && error !== "empty") console.warn(`[voice] gemini ${model} failed: ${error}`);
    await logAiUsage({ feature: "voice", provider: "gemini", model, ok: !error, latencyMs: Date.now() - started, error });
  }
}
