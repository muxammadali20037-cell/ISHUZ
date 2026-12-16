import "server-only";

import { getServerEnv } from "@/lib/env";
import { VOICE_LANGUAGES, voiceKeywords, voicePrompt } from "./transcribe";

/**
 * Jonli ovoz → matn (ega, 2026-12-16, video bilan: "gapirayotganda tepasida yozuv chiqib tursin — Claude'dagidek").
 * OpenAI Realtime, `gpt-live-transcribe` ($0.017 / daqiqa; 15 soniya ≈ $0.004): brauzer mikrofoni WebRTC bilan to'g'ridan-
 * to'g'ri OpenAI'ga ketadi, so'zlar aytilgan zahoti "delta" bo'lib qaytadi. Kalit brauzerga berilmaydi: brauzerning SDP
 * taklifi bizning server orqali (POST /v1/realtime/calls — "unified interface") yuboriladi, sessiya sozlamasi serverda.
 * Qo'ng'iroq LIVE_MAX_MS dan keyin server tomonidan uziladi (xarajat chegarasi — brauzer to'xtatmasa ham).
 */
export const LIVE_DEFAULT_MODEL = "gpt-live-transcribe";
/** brauzer 45 soniyada o'zi to'xtaydi; server — 55 soniyada majburan uzadi */
export const LIVE_MAX_MS = 55_000;

function config() {
  const env = getServerEnv();
  if (!env.OPENAI_API_KEY) return null;
  return {
    key: env.OPENAI_API_KEY,
    base: (env.OPENAI_BASE_URL || "https://api.openai.com").replace(/\/$/, ""),
    model: process.env.OPENAI_LIVE_TRANSCRIBE_MODEL?.trim() || LIVE_DEFAULT_MODEL,
  };
}

/** Transkripsiya sessiyasi: 3 til ishorasi, kontekst, kalit so'zlar; kechikish — "low" (so'z tez chiqsin) */
export function liveSession(locale: string, model = LIVE_DEFAULT_MODEL) {
  return {
    type: "transcription",
    audio: {
      input: {
        transcription: {
          model,
          languages: [...VOICE_LANGUAGES],
          prompt: voicePrompt(locale),
          keywords: voiceKeywords(),
          delay: "low",
        },
      },
    },
  } as const;
}

export type LiveCall = { ok: true; answer: string; callId: string | null } | { ok: false; error: "not_configured" | "failed"; status?: number; detail?: string };

export async function createLiveCall(sdp: string, locale: string, safetyId: string): Promise<LiveCall> {
  const cfg = config();
  if (!cfg) return { ok: false, error: "not_configured" };
  const form = new FormData();
  form.set("sdp", sdp);
  form.set("session", JSON.stringify(liveSession(locale, cfg.model)));
  try {
    const res = await fetch(`${cfg.base}/v1/realtime/calls`, {
      method: "POST",
      headers: { authorization: `Bearer ${cfg.key}`, "OpenAI-Safety-Identifier": safetyId },
      body: form,
      signal: AbortSignal.timeout(15_000),
    });
    const text = await res.text();
    if (!res.ok || !text.startsWith("v=")) return { ok: false, error: "failed", status: res.status, detail: text.slice(0, 300) };
    const location = res.headers.get("location") ?? "";
    const callId = /\/calls\/([^/?#]+)/.exec(location)?.[1] ?? (/^[\w-]+$/.test(location) ? location : null);
    return { ok: true, answer: text, callId };
  } catch (e) {
    return { ok: false, error: "failed", detail: e instanceof Error ? e.message.slice(0, 200) : "network" };
  }
}

/** Qo'ng'iroqni uzish (tugagan bo'lsa ham zarari yo'q) */
export async function hangupLiveCall(callId: string): Promise<void> {
  const cfg = config();
  if (!cfg) return;
  await fetch(`${cfg.base}/v1/realtime/calls/${encodeURIComponent(callId)}/hangup`, {
    method: "POST",
    headers: { authorization: `Bearer ${cfg.key}` },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
}

/**
 * Tekshiruv (faqat /api/voice/probe, bazadagi bir martalik kalit bilan): sessiya sozlamasi qabul qilinadimi (client_secrets —
 * ovozsiz, bepul) va tayyor SDP bilan qo'ng'iroq ochiladimi (ochilsa — darhol uziladi). Kalit va javob SDP'si qaytarilmaydi.
 */
export async function probeLive(sdp: string | null): Promise<Record<string, unknown>> {
  const cfg = config();
  if (!cfg) return { configured: false };
  const out: Record<string, unknown> = { configured: true, model: cfg.model };
  const secret = await fetch(`${cfg.base}/v1/realtime/client_secrets`, {
    method: "POST",
    headers: { authorization: `Bearer ${cfg.key}`, "content-type": "application/json" },
    body: JSON.stringify({ expires_after: { anchor: "created_at", seconds: 10 }, session: liveSession("uz", cfg.model) }),
    signal: AbortSignal.timeout(15_000),
  }).catch((e: unknown) => e);
  if (secret instanceof Response) {
    const body = await secret.text();
    out.session = { status: secret.status, error: secret.ok ? null : body.slice(0, 400) };
  } else out.session = { error: secret instanceof Error ? secret.message : "network" };
  if (sdp) {
    const call = await createLiveCall(sdp, "uz", "probe");
    out.call = call.ok ? { ok: true, callId: !!call.callId, answerBytes: call.answer.length } : { ok: false, status: call.status, detail: call.detail };
    if (call.ok && call.callId) await hangupLiveCall(call.callId);
  }
  return out;
}
