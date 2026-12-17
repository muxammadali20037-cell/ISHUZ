import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { getServerEnv } from "@/lib/env";
import { AI_FAST_MODEL, AI_MODEL, getAiClient } from "./client";
import { AiBusyError, geminiJson, type AiCallOptions } from "./gemini";
import { logAiUsage } from "./usage";
import { OpenAiError, openAiJson, openAiTextConfigured } from "./openai-json";
import { hitRate } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/security/events";

/** AI sozlanmagan (kalit yo'q) */
export class AiUnavailableError extends Error {}
/** Javob sxemaga mos emas yoki model rad etdi — natija ishlatilmaydi */
export class AiInvalidOutputError extends Error {}

export function aiProviderConfigured(): boolean {
  const env = getServerEnv();
  return !!(env.GEMINI_API_KEY || env.ANTHROPIC_API_KEY) || openAiTextConfigured();
}

/**
 * Claude kaliti/hisobi ishlamayapti (401 kalit noto'g'ri, 403 ruxsat yo'q, 404 model yo'q, hisobda pul tugagan): shu vaqtgacha
 * Claude chaqirilmaydi — to'g'ri OpenAI'ga (har so'rovda behuda xato va jurnal yozuvi bo'lmasin). Bitta server nusxasi xotirasida.
 */
let claudeDownUntil = 0;
const CLAUDE_DOWN_MS = 10 * 60_000;

function isClaudeAccountError(e: unknown): boolean {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.NotFoundError) return true;
  return e instanceof Anthropic.BadRequestError && /credit balance/i.test(e.message);
}

/** testlar uchun */
export function resetClaudeCircuit(): void {
  claudeDownUntil = 0;
}

/**
 * Kunlik umumiy AI byudjeti (xarajat hujumi / bot spam): foydalanuvchi boshlaydigan funksiyalar uchun.
 * Moderatsiya va rasm generatsiyasi — o'z kunlik limitlari bilan. Fail-closed: hisoblagich ishlamasa AI chaqirilmaydi.
 */
const AI_DAILY_BUDGET: Record<string, number> = {
  draft_vacancy: 3000,
  draft_worker: 3000,
  // usta e'loni (AI bilan tayyorlash va «Qayta yozish»)
  draft_master: 2000,
  search_parse: 8000,
  verification_review: 500,
  // AI yordamchi (suhbat): bitta javob 1–3 model chaqiruvi; chegaradan oshsa yordamchi lug'at va shablon bilan javob beradi
  assistant_chat: 6000,
  other: 2000,
};
const AI_DAILY_BUDGET_TOTAL = 12000;
const BUDGET_EXEMPT = new Set(["moderation_text", "moderation_image", "moderation_generated_image", "profession_image", "ai_probe"]);

async function withinDailyBudget(feature: string): Promise<boolean> {
  if (BUDGET_EXEMPT.has(feature)) return true;
  const limit = AI_DAILY_BUDGET[feature] ?? AI_DAILY_BUDGET.other!;
  const [one, all] = await Promise.all([hitRate(`ai:day:${feature}`, limit, 86400), hitRate("ai:day:user_total", AI_DAILY_BUDGET_TOTAL, 86400)]);
  for (const [r, lim] of [[one, limit], [all, AI_DAILY_BUDGET_TOTAL]] as const) {
    if (!r.ok && r.reason === "limited" && r.count === lim + 1) {
      await logSecurityEvent({ type: "cost.ai_budget_exhausted", severity: "high", reason: feature, action: "throttled", details: { limit: lim } });
    }
  }
  return one.ok && all.ok;
}

/** aiJson'dan tashqari AI chaqiruvlari (oqimli suhbat) uchun o'sha kunlik byudjet: false — AI chaqirilmasin */
export function aiBudgetAllows(feature: string): Promise<boolean> {
  return withinDailyBudget(feature);
}

export function isAiBusy(error: unknown): boolean {
  if (error instanceof OpenAiError) return error.status === 0 || error.status === 429 || error.status >= 500;
  return error instanceof Anthropic.RateLimitError || error instanceof AiBusyError;
}

/**
 * Qat'iy sxemali AI chaqiruvi: Gemini (kaliti bo'lsa) → Claude → OpenAI. Oldingisi ishlamasa (kalit, tarmoq, band, vaqt) —
 * keyingisi; OpenAI — zaxira (ega, 2026-12-13: Claude kaliti o'chib, e'lonlar tekshiruvda tiqilib qolgan edi). Natija zod bilan
 * tekshiriladi; mos kelmasa AiInvalidOutputError — chaqiruvchi natijani "ruxsat" deb QABUL QILMAYDI (boshqa modelda qayta
 * so'ralmaydi). Rasm (vision) qo'llab-quvvatlanadi. Har chaqiruv ai_usage_log ga yoziladi.
 */
export async function aiJson<T extends z.ZodType>(schema: T, system: string, user: string, opts: AiCallOptions = {}): Promise<z.infer<T>> {
  const env = getServerEnv();
  if (!(await withinDailyBudget(opts.feature ?? "other"))) throw new AiUnavailableError("ai_budget_exhausted");
  const openai = openAiTextConfigured();
  const deadline = Date.now() + (opts.timeoutMs ?? 90_000);
  if (env.GEMINI_API_KEY) {
    try {
      const out = await geminiJson(schema, system, user, opts);
      if (out == null) throw new AiInvalidOutputError("invalid_output");
      return out;
    } catch (e) {
      // Gemini band yoki ishlamadi — Claude yoki OpenAI kaliti bo'lsa, unga o'tiladi (noto'g'ri javob esa qabul qilinmaydi)
      if (e instanceof AiInvalidOutputError || !(getAiClient() || openai)) throw e;
    }
  }
  const client = Date.now() < claudeDownUntil ? null : getAiClient();
  if (client) {
    try {
      return await claudeJson(client, schema, system, user, opts);
    } catch (e) {
      if (e instanceof AiInvalidOutputError || !openai) throw e;
      if (isClaudeAccountError(e)) claudeDownUntil = Date.now() + CLAUDE_DOWN_MS;
    }
  }
  if (!openai) throw new AiUnavailableError("ai_disabled");
  // Claude'dan qolgan vaqt (kamida 3 s): qidiruvni tushunish kabi tezkor ishlarda foydalanuvchi ikki baravar kutmasin
  const out = await openAiJson(schema, system, user, { ...opts, timeoutMs: Math.max(3_000, deadline - Date.now()) });
  if (out == null) throw new AiInvalidOutputError("invalid_output");
  return out;
}

async function claudeJson<T extends z.ZodType>(client: Anthropic, schema: T, system: string, user: string, opts: AiCallOptions): Promise<z.infer<T>> {
  const started = Date.now();
  const images = opts.images ?? [];
  const feature = opts.feature ?? "other";
  const model = opts.fast ? AI_FAST_MODEL : AI_MODEL;
  try {
    const response = await client.beta.messages.parse(
      {
        model,
        max_tokens: opts.maxOutputTokens ?? 4000,
        // tezkor modelda "effort" berilmaydi (standart qiymati — u qo'llamasa ham so'rov yiqilmasin)
        output_config: opts.fast ? { format: betaZodOutputFormat(schema) } : { effort: "low", format: betaZodOutputFormat(schema) },
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        messages: [
          {
            role: "user",
            content: [
              ...images.map((im) => ({
                type: "image" as const,
                source: { type: "base64" as const, media_type: im.mimeType as "image/png" | "image/jpeg" | "image/webp" | "image/gif", data: im.data },
              })),
              { type: "text" as const, text: user },
            ],
          },
        ],
      },
      // tezkor (foydalanuvchi kutib turgan) chaqiruvda qayta urinish yo'q: aks holda 4 s chegarasi 8 s+ bo'lib ketadi
      { timeout: opts.timeoutMs ?? 90_000, ...(opts.fast ? { maxRetries: 0 } : {}) },
    );
    const parsed = response.stop_reason === "refusal" ? null : ((response.parsed_output as z.infer<T> | null) ?? null);
    await logAiUsage({
      feature, provider: "anthropic", model, ok: parsed != null, latencyMs: Date.now() - started,
      inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens, images: images.length,
      error: parsed == null ? (response.stop_reason === "refusal" ? "refusal" : "invalid_output") : null,
    });
    if (parsed == null) throw new AiInvalidOutputError(response.stop_reason === "refusal" ? "refusal" : "invalid_output");
    return parsed;
  } catch (e) {
    if (!(e instanceof AiInvalidOutputError)) {
      await logAiUsage({ feature, provider: "anthropic", model, ok: false, latencyMs: Date.now() - started, images: images.length, error: e instanceof Error ? e.message : "error" });
    }
    throw e;
  }
}
