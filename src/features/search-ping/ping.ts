import "server-only";

import type { Json } from "@/types/database.types";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerEnv } from "@/lib/env";
import {
  GOOGLE_DAILY_CAP,
  GOOGLE_TOKEN_URL,
  classifyChanges,
  impersonationRequest,
  indexNowRequest,
  jwtIssuer,
  parseFederated,
  parseServiceAccount,
  serviceAccountJwt,
  stsExchangeRequest,
  validIndexNowKey,
  type FederatedConfig,
  type PingChange,
  type ServiceAccount,
  type VacancyRow,
} from "./core";

/** Google'ga kirish: kalitsiz (Vercel OIDC → federatsiya; asosiy) yoki eski usul — xizmat hisobi JSON kaliti */
type GoogleAuth = { kind: "federated"; cfg: FederatedConfig } | { kind: "key"; sa: ServiceAccount };

/**
 * Vercel OIDC tokeni: so'rov konteksti sarlavhasi (`x-vercel-oidc-token`; after() ichida ham), aks holda `VERCEL_OIDC_TOKEN`
 * (build / lokal) — @vercel/oidc `getVercelOidcTokenSync` bilan bir xil manba, paketsiz. Cron marshrutlari sarlavhani o'zi uzatadi.
 */
function vercelOidcToken(explicit?: string | null): string | null {
  if (explicit) return explicit;
  const store = (globalThis as Record<symbol, unknown>)[Symbol.for("@vercel/request-context")] as
    | { get?: () => { headers?: Record<string, string | undefined> } | undefined }
    | undefined;
  return store?.get?.()?.headers?.["x-vercel-oidc-token"] ?? process.env.VERCEL_OIDC_TOKEN ?? null;
}

/** Holat (app_settings, ommaviy emas): qaysi vaqtgacha bildirilgan va Google kunlik hisoblagichi */
const STATE_KEY = "search_ping_state";
interface PingState {
  since: string | null;
  googleDay: string | null;
  googleCount: number;
}
export interface SearchPingResult {
  enabled: boolean;
  changes: number;
  indexNow: "sent" | "off" | "failed";
  google: { sent: number; failed: number; skipped: number } | "off";
}

const BATCH = 100;

function readState(v: Json | undefined): PingState {
  const o = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  return {
    since: typeof o.since === "string" ? o.since : null,
    googleDay: typeof o.googleDay === "string" ? o.googleDay : null,
    googleCount: typeof o.googleCount === "number" ? o.googleCount : 0,
  };
}

/** Sozlanganmi: kamida bitta tizim kaliti bor va sayt manzili haqiqiy (lokal stend / CI — hech qachon) */
export function searchPingConfig() {
  const env = getServerEnv();
  const base = env.APP_URL.replace(/\/$/, "");
  const host = new URL(base).hostname;
  const local = host === "localhost" || host === "127.0.0.1" || host.endsWith(".local") || host.endsWith(".test");
  const indexNowKey = validIndexNowKey(env.INDEXNOW_KEY) ? env.INDEXNOW_KEY : null;
  const sa = parseServiceAccount(env.GOOGLE_INDEXING_SA_JSON);
  const fed = parseFederated(env.GOOGLE_WIF_AUDIENCE, env.GOOGLE_INDEXING_SA_EMAIL);
  const google: GoogleAuth | null = fed ? { kind: "federated", cfg: fed } : sa ? { kind: "key", sa } : null;
  return { base, enabled: !local && !!(indexNowKey || google), indexNowKey, google };
}

/** Vaqtinchalik xato (tarmoq, 5xx) — keyin qayta urinish mumkin; 4xx (ruxsat, kalit) — sozlamani tuzatish kerak */
const transient = (res: Response | null) => !res || res.status >= 500;

type TokenResult = { token: string | null; transient: boolean };

/** Google xato javobining qisqa matni (tashxis uchun; tokenlar unda bo'lmaydi) */
async function errorText(res: Response | null): Promise<string> {
  if (!res) return "network";
  const body = await res.text().catch(() => "");
  return `${res.status} ${body.replace(/\s+/g, " ").slice(0, 300)}`;
}

/** Kalitsiz: Vercel OIDC → STS → xizmat hisobi nomidan Indexing API tokeni */
async function federatedToken(cfg: FederatedConfig, oidc: string | null): Promise<TokenResult> {
  if (!oidc) {
    console.error("[search-ping] google oidc", "no-token");
    return { token: null, transient: false };
  }
  const ex = stsExchangeRequest(cfg.audience, oidc);
  const sts = await fetch(ex.url, { ...ex.init, signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!sts?.ok) {
    // issuer mos kelmasa (Vercel "Global" rejimi) — Google'dagi provayder issuer'i tuzatiladi
    console.error("[search-ping] google sts", await errorText(sts), "iss:", jwtIssuer(oidc));
    return { token: null, transient: transient(sts) };
  }
  const federated = ((await sts.json()) as { access_token?: string }).access_token;
  if (!federated) return { token: null, transient: false };
  const im = impersonationRequest(cfg.serviceAccount, federated);
  const res = await fetch(im.url, { ...im.init, signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!res?.ok) {
    console.error("[search-ping] google impersonate", await errorText(res));
    return { token: null, transient: transient(res) };
  }
  return { token: ((await res.json()) as { accessToken?: string }).accessToken ?? null, transient: false };
}

async function googleToken(auth: GoogleAuth, oidc: string | null): Promise<TokenResult> {
  if (auth.kind === "federated") return federatedToken(auth.cfg, oidc);
  return keyToken(auth.sa);
}

async function keyToken(sa: ServiceAccount): Promise<TokenResult> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: serviceAccountJwt(sa, Math.floor(Date.now() / 1000)) }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) {
    console.error("[search-ping] google token", res?.status ?? "network");
    return { token: null, transient: transient(res) };
  }
  const data = (await res.json()) as { access_token?: string };
  return { token: data.access_token ?? null, transient: false };
}

async function sendGoogle(google: GoogleAuth, oidc: string | null, changes: PingChange[]): Promise<{ sent: number; failed: number; transient: boolean }> {
  const auth = await googleToken(google, oidc);
  if (!auth.token) return { sent: 0, failed: changes.length, transient: auth.transient };
  let sent = 0;
  let failed = 0;
  let allTransient = true;
  for (const c of changes) {
    const res = await fetch("https://indexing.googleapis.com/v3/urlNotifications:publish", {
      method: "POST",
      headers: { authorization: `Bearer ${auth.token}`, "content-type": "application/json" },
      body: JSON.stringify({ url: c.url, type: c.type }),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    if (res?.ok) sent += 1;
    else {
      failed += 1;
      if (!transient(res)) allTransient = false;
      // 403 — xizmat hisobi Search Console'da egasi emas; 429 — kvota
      console.error("[search-ping] google publish", res?.status ?? "network");
    }
  }
  return { sent, failed, transient: sent === 0 && failed > 0 && allTransient };
}

/**
 * Oxirgi yugurishdan beri o'zgargan vakansiyalarni qidiruv tizimlariga bildiradi. Fon tick'ida (yangi e'lon tasdiqlangan
 * zahoti) va kuniga bir marta (yopilganlar uchun) chaqiriladi. Hech qachon xato otmaydi. Tarmoq xatosida holat
 * oldinga surilmaydi — keyingi yugurish qayta urinadi.
 */
export async function runSearchPing(opts: { oidcToken?: string | null } = {}): Promise<SearchPingResult> {
  const cfg = searchPingConfig();
  const off: SearchPingResult = { enabled: false, changes: 0, indexNow: "off", google: "off" };
  if (!cfg.enabled || !process.env.SUPABASE_SERVICE_ROLE_KEY) return off;
  try {
    const db = createAdminClient();
    const { data: row } = await db.from("app_settings").select("value").eq("key", STATE_KEY).maybeSingle();
    const state = readState(row?.value);
    const now = new Date();
    const { data: rows, error } = await db
      .from("vacancies")
      .select("slug, status, updated_at, expires_at")
      .gt("updated_at", state.since ?? "1970-01-01T00:00:00Z")
      .order("updated_at", { ascending: true })
      .limit(BATCH);
    if (error) {
      console.error("[search-ping] read", error.message);
      return { ...off, enabled: true };
    }
    const { changes, until } = classifyChanges((rows ?? []) as VacancyRow[], { since: state.since, base: cfg.base, now });
    const result: SearchPingResult = { enabled: true, changes: changes.length, indexNow: cfg.indexNowKey ? "sent" : "off", google: cfg.google ? { sent: 0, failed: 0, skipped: 0 } : "off" };
    // har tizim: urinildi va vaqtinchalik xato bilan yiqildimi (shunda holat joyida qoladi — keyingi yugurish qayta yuboradi)
    const attempts: boolean[] = [];

    if (changes.length && cfg.indexNowKey) {
      const req = indexNowRequest(cfg.base, cfg.indexNowKey, changes.map((c) => c.url));
      const res = await fetch(req.url, { ...req.init, signal: AbortSignal.timeout(10_000) }).catch(() => null);
      // 200 — qabul qilindi, 202 — kalit hali tekshirilmoqda
      if (!res?.ok) {
        result.indexNow = "failed";
        console.error("[search-ping] indexnow", res?.status ?? "network");
      }
      attempts.push(transient(res));
    }

    const day = now.toISOString().slice(0, 10);
    let googleCount = state.googleDay === day ? state.googleCount : 0;
    if (changes.length && cfg.google && result.google !== "off") {
      const room = Math.max(0, GOOGLE_DAILY_CAP - googleCount);
      const batch = changes.slice(0, Math.min(room, 50));
      if (batch.length) {
        const r = await sendGoogle(cfg.google, vercelOidcToken(opts.oidcToken), batch);
        result.google = { sent: r.sent, failed: r.failed, skipped: changes.length - batch.length };
        googleCount += r.sent;
        attempts.push(r.transient);
      } else result.google = { sent: 0, failed: 0, skipped: changes.length };
    }

    // urinilgan hamma tizim vaqtinchalik xato bilan yiqilgan bo'lsa — holat joyida (qayta urinish); aks holda oldinga
    const advance = !(attempts.length > 0 && attempts.every(Boolean));
    const next: PingState = { since: advance ? until : state.since, googleDay: day, googleCount };
    // holat o'zgarmagan bo'lsa yozilmaydi (2026-12-02: har tick'da bir xil qiymat bazaga qayta yozilardi)
    if (!row || JSON.stringify(next) !== JSON.stringify(state)) {
      await db.from("app_settings").upsert({ key: STATE_KEY, value: next as unknown as NonNullable<Json>, is_public: false }, { onConflict: "key" });
    }
    if (changes.length) console.info("[search-ping]", JSON.stringify(result));
    return result;
  } catch (e) {
    console.error("[search-ping]", e instanceof Error ? e.message : e);
    return { ...off, enabled: true };
  }
}
