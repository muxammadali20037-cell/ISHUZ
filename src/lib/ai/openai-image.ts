import "server-only";

import { getServerEnv } from "@/lib/env";

/**
 * OpenAI Images (gpt-image): e'lon rasmi (0087) va kasb rasmi (0047/0093) — bitta kalit, bitta model, bitta format
 * (landshaft 3:2, JPEG). Kalit sozlanmagan bo'lsa hech qachon tashqi so'rov yuborilmaydi.
 *
 * Model (2026-12-10): OpenAI gpt-image-1.5 ni 2026-12-01 da yopdi — shundan beri har so'rov
 * "400 invalid_value (param: model)" qaytarib, yangi kasb va e'lonlar rasmsiz qolardi. Endi gpt-image-2.6-flare
 * (rasmiy almashtiruvchi, tez). Model yana yopilsa — FALLBACK_MODELS dagisi bilan bir marta qayta urinadi; bunday xato
 * foydalanuvchi urinishi sanalmaydi (isProviderOutage). LISTING_IMAGE_MODEL — Vercel'da qo'lda almashtirish uchun.
 */
const DEFAULT_MODEL = "gpt-image-2.6-flare";
const FALLBACK_MODELS = ["gpt-image-2.5-flare"];

export type OpenAiImageConfig = { apiKey: string; model: string; quality: "low" | "medium" | "high"; baseUrl: string };

/** OpenAI rasm modeli sozlanganmi (kalit + service role). Sozlanmagan bo'lsa — "Rasm yaratilsinmi?" savoli chiqmaydi */
export function openAiImageConfig(): OpenAiImageConfig | null {
  const env = getServerEnv();
  if (!env.OPENAI_API_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
  return {
    apiKey: env.OPENAI_API_KEY,
    model: env.LISTING_IMAGE_MODEL || DEFAULT_MODEL,
    quality: env.LISTING_IMAGE_QUALITY ?? "medium",
    baseUrl: (env.OPENAI_BASE_URL || "https://api.openai.com").replace(/\/$/, ""),
  };
}

/**
 * Provayder xatosi kodi (kalitsiz, jurnal va bazadagi last_error uchun qisqa): provider_http_<status>[_<code>][_<param>].
 * param faqat "model" bo'lsa qo'shiladi — model yopilgani shundan bilinadi (boshqa param — avvalgidek, kod o'zgarmaydi).
 */
export function providerErrorCode(status: number, body: string): string {
  let code: string | undefined;
  let param: string | undefined;
  try {
    const e = (JSON.parse(body) as { error?: { code?: unknown; param?: unknown } }).error;
    if (typeof e?.code === "string") code = e.code;
    if (typeof e?.param === "string") param = e.param;
  } catch {
    code = /"code"\s*:\s*"([^"]{1,60})"/.exec(body)?.[1];
  }
  const safe = (x: string | undefined) => (x ? x.replace(/[^a-z0-9_]/gi, "").slice(0, 60) : "");
  return ["provider_http_" + status, safe(code), param === "model" ? "model" : ""].filter(Boolean).join("_");
}

/** Model yopilgan yoki topilmadi (OpenAI eski modellarni yopadi) — keyingi model bilan urinish mumkin */
export function isModelUnavailable(msg: string): boolean {
  return /^provider_http_4\d\d_.*_model$|^provider_http_4\d\d_(model_not_found|model_retired|model_deprecated)|^provider_http_410/.test(msg);
}

async function requestImage(cfg: OpenAiImageConfig, model: string, prompt: string): Promise<{ bytes: Buffer; mime: string }> {
  const res = await fetch(`${cfg.baseUrl}/v1/images/generations`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({ model, prompt, n: 1, size: "1536x1024", quality: cfg.quality, output_format: "jpeg", output_compression: 85 }),
    signal: AbortSignal.timeout(100_000),
  });
  if (!res.ok) throw new Error(providerErrorCode(res.status, await res.text().catch(() => "")));
  const json = (await res.json()) as { data?: { b64_json?: string }[] };
  const b64 = json.data?.[0]?.b64_json;
  if (!b64) throw new Error("provider_no_image");
  return { bytes: Buffer.from(b64, "base64"), mime: "image/jpeg" };
}

/** OpenAI Images API (gpt-image): bitta landshaft rasm, JPEG. Model yopilgan bo'lsa — zaxira model bilan bir marta */
export async function openAiImage(cfg: OpenAiImageConfig, prompt: string): Promise<{ bytes: Buffer; mime: string }> {
  const models = [cfg.model, ...FALLBACK_MODELS.filter((m) => m !== cfg.model)];
  let last: unknown;
  for (const model of models) {
    try {
      return await requestImage(cfg, model, prompt);
    } catch (e) {
      last = e;
      const msg = e instanceof Error ? e.message : String(e);
      if (!isModelUnavailable(msg)) throw e;
      // model yopilgan: ogohlantirish (har kasb uchun alohida xato guruhi ochilmasin) — LISTING_IMAGE_MODEL ni yangilash kerak
      console.warn("[openai-image] model_unavailable", model, msg);
    }
  }
  throw last;
}

/**
 * Provayder tomonidagi xato (balans tugagan, chegara, OpenAI ishlamayapti, javob yo'q): foydalanuvchining aybi emas —
 * urinish sanalmaydi (aks holda e'lon "3 marta urinildi" deb qulflanib qoladi) va tushunarli kod qaytadi.
 */
export function isProviderOutage(msg: string): boolean {
  return isModelUnavailable(msg) || /^provider_http_(429|5\d\d|401|403)|^provider_http_400_(billing|insufficient|credit)|^provider_no_image|timeout|aborted|fetch failed/i.test(msg);
}
