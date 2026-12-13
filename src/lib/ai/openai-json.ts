import "server-only";

import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import type { AiCallOptions } from "./gemini";
import { logAiUsage } from "./usage";

/**
 * OpenAI (Responses API) — matn va rasmni tushunish, qat'iy JSON javob. Claude ishlamay qolganda zaxira (ega, 2026-12-13:
 * "tekshiruvni OpenAI API'ga bog'lab qo'y" — Claude kaliti o'chib, e'lonlar tekshiruvda tiqilib qolgan edi). Kalit — rasm
 * yaratishdagi o'sha OPENAI_API_KEY.
 *
 * Modellar (2026-12, developers.openai.com/api/docs/models): asosiy — GPT-6.2 Sol ("everyday work", $2/$10 — Claude Sonnet
 * bilan bir xil narx), tezkori — GPT-6 Luna ("focused, high-volume", $0.10/$0.50). Vercel'da OPENAI_TEXT_MODEL /
 * OPENAI_FAST_MODEL bilan almashtiriladi — kod o'zgarmaydi.
 */
export const OPENAI_TEXT_DEFAULT_MODEL = "gpt-6.2-sol";
export const OPENAI_FAST_DEFAULT_MODEL = "gpt-6-luna";

export class OpenAiError extends Error {
  constructor(
    message: string,
    /** HTTP holati (tarmoq xatosi yoki vaqt tugashi — 0) */
    readonly status: number,
  ) {
    super(message);
  }
}

export function openAiTextConfigured(): boolean {
  const env = getServerEnv();
  return !!env.OPENAI_API_KEY && env.OPENAI_TEXT_ENABLED !== "0";
}

export function openAiTextModel(fast: boolean): string {
  const env = getServerEnv();
  return fast ? env.OPENAI_FAST_MODEL || OPENAI_FAST_DEFAULT_MODEL : env.OPENAI_TEXT_MODEL || OPENAI_TEXT_DEFAULT_MODEL;
}

interface ResponsesOutput {
  status?: string;
  output?: { type?: string; content?: { type?: string; text?: string; refusal?: string }[] }[];
  usage?: { input_tokens?: number; output_tokens?: number };
  error?: { message?: string } | null;
}

/** OpenAI xato javobidan qisqa matn (kalit javobda qaytmaydi) — jurnal va admin uchun */
export function openAiErrorText(status: number, body: string): string {
  let msg = body;
  try {
    msg = (JSON.parse(body) as { error?: { message?: string; code?: string } }).error?.message ?? body;
  } catch {
    /* matn o'zi */
  }
  return `openai_http_${status}: ${msg.replace(/\s+/g, " ").trim()}`.slice(0, 200);
}

/** Javobdagi matn (output_text) yoki rad etish (refusal) */
export function readResponsesOutput(data: ResponsesOutput): { text: string | null; refusal: boolean } {
  let text = "";
  let refusal = false;
  for (const item of data.output ?? []) {
    if (item.type !== "message") continue;
    for (const c of item.content ?? []) {
      if (c.type === "output_text" && typeof c.text === "string") text += c.text;
      else if (c.type === "refusal") refusal = true;
    }
  }
  return { text: text || null, refusal };
}

/**
 * Qat'iy sxemali OpenAI chaqiruvi. Javob JSON sxema bo'yicha so'raladi (strict emas: zod sxemalaridagi ixtiyoriy maydonlar
 * OpenAI'ning qat'iy rejimiga to'g'ri kelmaydi), so'ng zod bilan qayta tekshiriladi — mos kelmasa null (natija qabul
 * qilinmaydi). HTTP/tarmoq xatosi — OpenAiError. Har chaqiruv ai_usage_log ga yoziladi.
 */
export async function openAiJson<T extends z.ZodType>(schema: T, system: string, userText: string, opts: AiCallOptions = {}): Promise<z.infer<T> | null> {
  const env = getServerEnv();
  if (!env.OPENAI_API_KEY) throw new OpenAiError("openai_disabled", 0);
  const base = (env.OPENAI_BASE_URL || "https://api.openai.com").replace(/\/$/, "");
  const model = openAiTextModel(!!opts.fast);
  const feature = opts.feature ?? "other";
  const images = opts.images ?? [];
  // "$schema" kalit so'zi OpenAI sxemasida kerak emas
  const jsonSchema = z.toJSONSchema(schema) as Record<string, unknown>;
  delete jsonSchema.$schema;
  const started = Date.now();
  const log = (ok: boolean, usage?: ResponsesOutput["usage"], error?: string) =>
    logAiUsage({
      feature, provider: "openai", model, ok, latencyMs: Date.now() - started,
      inputTokens: usage?.input_tokens ?? null, outputTokens: usage?.output_tokens ?? null, images: images.length, error,
    });

  let res: Response;
  try {
    res = await fetch(`${base}/v1/responses`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model,
        instructions: system,
        input: [
          {
            role: "user",
            content: [
              ...images.map((im) => ({ type: "input_image", image_url: `data:${im.mimeType};base64,${im.data}` })),
              { type: "input_text", text: userText },
            ],
          },
        ],
        text: { format: { type: "json_schema", name: "result", schema: jsonSchema, strict: false } },
        // fikrlaydigan modellarda mulohaza ham shu chegaraga kiradi — javob uzilib qolmasin
        max_output_tokens: Math.max(opts.maxOutputTokens ?? 4000, 4000),
        store: false,
      }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 90_000),
    });
  } catch (e) {
    const msg = e instanceof Error && e.name === "TimeoutError" ? "openai_timeout" : `openai_network: ${e instanceof Error ? e.message : "error"}`.slice(0, 200);
    await log(false, undefined, msg);
    throw new OpenAiError(msg, 0);
  }
  const body = await res.text();
  if (!res.ok) {
    const msg = openAiErrorText(res.status, body);
    await log(false, undefined, msg);
    throw new OpenAiError(msg, res.status);
  }
  let data: ResponsesOutput;
  try {
    data = JSON.parse(body) as ResponsesOutput;
  } catch {
    await log(false, undefined, "invalid_output");
    return null;
  }
  const { text, refusal } = readResponsesOutput(data);
  let parsed: z.infer<T> | null = null;
  if (text && !refusal) {
    try {
      const r = schema.safeParse(JSON.parse(text));
      if (r.success) parsed = r.data;
    } catch {
      /* JSON emas */
    }
  }
  await log(parsed != null, data.usage, parsed == null ? (refusal ? "refusal" : data.status === "incomplete" ? "incomplete" : "invalid_output") : undefined);
  return parsed;
}
