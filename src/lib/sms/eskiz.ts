import "server-only";

import { getServerEnv } from "@/lib/env";

/**
 * Eskiz.uz orqali SMS (ega, 2026-12-23: «telefon raqam orqali kirish — telefonga SMS kelsin»).
 * API: POST /api/auth/login (email, parol) → token (~30 kun); POST /api/message/sms/send (Bearer) → { id, status }.
 * Matn Eskiz'da tasdiqlangan shablon bilan aynan bir xil bo'lishi kerak (aks holda Eskiz rad etadi — jurnalda ko'rinadi).
 * Token jarayon xotirasida saqlanadi; 401 kelsa — bir marta qayta kiriladi.
 */
const DEFAULT_BASE = "https://notify.eskiz.uz";
const DEFAULT_FROM = "4546";
const TOKEN_TTL_MS = 25 * 24 * 3600 * 1000;
const TIMEOUT_MS = 10_000;

let cached: { token: string; at: number; key: string } | null = null;

export type SmsResult =
  | { ok: true; id: string | null }
  | {
      ok: false;
      error: "not_configured" | "auth_failed" | "rejected" | "network";
      detail?: string;
    };

export function eskizConfigured(): boolean {
  const env = getServerEnv();
  return !!(env.ESKIZ_EMAIL && env.ESKIZ_PASSWORD);
}

/** Javobdagi xato matni (qisqa; parol/token javobda qaytmaydi) */
function shortError(status: number, body: string): string {
  let msg = body;
  try {
    const j = JSON.parse(body) as { message?: unknown; error?: unknown };
    const m = j.message ?? j.error;
    if (m) msg = typeof m === "string" ? m : JSON.stringify(m);
  } catch {
    /* matn o'zi */
  }
  const s = msg.replace(/\s+/g, " ").trim().slice(0, 160);
  return s ? `http_${status}: ${s}` : `http_${status}`;
}

async function login(
  base: string,
  email: string,
  password: string,
): Promise<string | null> {
  const form = new FormData();
  form.set("email", email);
  form.set("password", password);
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    console.warn(
      `[sms] eskiz login failed: ${shortError(res.status, (await res.text().catch(() => "")).slice(0, 400))}`,
    );
    return null;
  }
  const j = (await res.json().catch(() => null)) as {
    data?: { token?: string };
  } | null;
  return j?.data?.token ?? null;
}

/** phone — E.164 (+998…); Eskiz «998…» ko'rinishini kutadi */
export async function sendSms(
  phone: string,
  message: string,
): Promise<SmsResult> {
  const env = getServerEnv();
  if (!env.ESKIZ_EMAIL || !env.ESKIZ_PASSWORD)
    return { ok: false, error: "not_configured" };
  const base = (env.ESKIZ_BASE_URL ?? DEFAULT_BASE).replace(/\/$/, "");
  const key = `${base}|${env.ESKIZ_EMAIL}`;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      let token =
        cached && cached.key === key && Date.now() - cached.at < TOKEN_TTL_MS
          ? cached.token
          : null;
      if (!token) {
        token = await login(base, env.ESKIZ_EMAIL, env.ESKIZ_PASSWORD);
        if (!token) return { ok: false, error: "auth_failed" };
        cached = { token, at: Date.now(), key };
      }
      const form = new FormData();
      form.set("mobile_phone", phone.replace(/^\+/, ""));
      form.set("message", message);
      form.set("from", env.ESKIZ_FROM ?? DEFAULT_FROM);
      const res = await fetch(`${base}/api/message/sms/send`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
        body: form,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status === 401 && attempt === 0) {
        cached = null;
        continue;
      }
      const body = (await res.text().catch(() => "")).slice(0, 600);
      if (!res.ok)
        return {
          ok: false,
          error: res.status === 401 ? "auth_failed" : "rejected",
          detail: shortError(res.status, body),
        };
      let id: string | null = null;
      try {
        const j = JSON.parse(body) as { id?: unknown };
        id = j.id == null ? null : String(j.id);
      } catch {
        /* id bo'lmasa ham yuborilgan */
      }
      return { ok: true, id };
    }
    return { ok: false, error: "auth_failed" };
  } catch (e) {
    return {
      ok: false,
      error: "network",
      detail: e instanceof Error ? e.message : "network",
    };
  }
}

/** Faqat testlar uchun: xotiradagi tokenni tozalash */
export function resetEskizTokenForTests() {
  cached = null;
}
