import { createSign } from "node:crypto";

/**
 * Qidiruv tizimlariga yangi / yopilgan vakansiya manzillarini darhol bildirish (ega, 2026-12-01: "Google'da chiqish uchun
 * hamma narsani qil"). Sof funksiyalar (DB va tarmoqsiz) — `ping.ts` ularni ulaydi.
 *
 * - IndexNow (Yandex; Bing va boshqalar bilan ulashiladi): bitta POST, kalit fayli saytda — `/indexnow-key.txt`.
 * - Google Indexing API: faqat JobPosting sahifalari uchun ruxsat etilgan (aynan vakansiyalar), xizmat hisobi (JWT) bilan.
 */

export type PingType = "URL_UPDATED" | "URL_DELETED";
export interface PingChange {
  url: string;
  type: PingType;
}
export interface VacancyRow {
  slug: string | null;
  status: string;
  updated_at: string;
  expires_at: string | null;
}

/** Ommadan olingan (yopilgan, muddati o'tgan, yashirilgan...) — Google'ga "o'chirildi" */
const GONE = new Set(["closed", "expired", "hidden", "rejected", "paused"]);

/**
 * O'zgargan vakansiyalar → bildirishnomalar. Faol va muddati o'tmagan — URL_UPDATED; ommadan olingan — URL_DELETED
 * (faqat oldin bildirilgan bo'lishi mumkin bo'lsa, ya'ni birinchi yugurish emas). Qoralama va tekshiruvdagilar — yo'q.
 * `until` — keyingi yugurish shu vaqtdan keyingi o'zgarishlarni oladi.
 */
export function classifyChanges(rows: VacancyRow[], opts: { since: string | null; base: string; now: Date }): { changes: PingChange[]; until: string } {
  const base = opts.base.replace(/\/$/, "");
  const seen = new Map<string, PingChange>();
  // keyingi yugurish — eng so'nggi ko'rilgan o'zgarishdan keyin; hech narsa bo'lmasa — avvalgi nuqta (birinchi yugurishda — hozir)
  let until = opts.since ?? opts.now.toISOString();
  let latest: string | null = null;
  for (const r of rows) {
    if (!latest || new Date(r.updated_at) > new Date(latest)) latest = r.updated_at;
    if (!r.slug) continue;
    const url = `${base}/jobs/${r.slug}`;
    const live = r.status === "active" && (!r.expires_at || new Date(r.expires_at) > opts.now);
    if (live) seen.set(url, { url, type: "URL_UPDATED" });
    // muddati o'tgan (soatlik cron hali yopmagan) ham ommadan olingan; birinchi yugurishda eski yopilganlar bildirilmaydi
    else if (opts.since && (GONE.has(r.status) || r.status === "active")) seen.set(url, { url, type: "URL_DELETED" });
  }
  if (latest) until = latest;
  return { changes: [...seen.values()], until };
}

/** IndexNow so'rovi (https://www.indexnow.org/documentation): kalit fayli shu saytda */
export function indexNowRequest(base: string, key: string, urls: string[]): { url: string; init: RequestInit } {
  const origin = base.replace(/\/$/, "");
  return {
    url: "https://yandex.com/indexnow",
    init: {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: new URL(origin).host, key, keyLocation: `${origin}/indexnow-key.txt`, urlList: urls }),
    },
  };
}

/** IndexNow kaliti: 8–128 ta harf, raqam yoki "-" (spetsifikatsiya) */
export function validIndexNowKey(key: string | undefined): key is string {
  return !!key && /^[A-Za-z0-9-]{8,128}$/.test(key);
}

export interface ServiceAccount {
  client_email: string;
  private_key: string;
}

/** Vercel env'dagi xizmat hisobi JSON'i (Google Cloud → kalit). Noto'g'ri bo'lsa — null (funksiya o'chiq) */
export function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<ServiceAccount>;
    if (typeof v.client_email !== "string" || typeof v.private_key !== "string" || !v.private_key.includes("PRIVATE KEY")) return null;
    return { client_email: v.client_email, private_key: v.private_key };
  } catch {
    return null;
  }
}

export const INDEXING_SCOPE = "https://www.googleapis.com/auth/indexing";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

/** Xizmat hisobi uchun imzolangan JWT (RS256) — Google OAuth token almashinuvi uchun */
export function serviceAccountJwt(sa: ServiceAccount, nowSec: number, scope = INDEXING_SCOPE): string {
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const head = enc({ alg: "RS256", typ: "JWT" });
  const claim = enc({ iss: sa.client_email, scope, aud: GOOGLE_TOKEN_URL, iat: nowSec, exp: nowSec + 3600 });
  const signer = createSign("RSA-SHA256");
  signer.update(`${head}.${claim}`);
  return `${head}.${claim}.${signer.sign(sa.private_key).toString("base64url")}`;
}

/** Google kunlik kvotasi (standart 200) — zaxira bilan */
export const GOOGLE_DAILY_CAP = 180;

/**
 * Kalitsiz ulanish (2026-12-01): Vercel OIDC tokeni → Google Workload Identity Federation (STS) → xizmat hisobi nomidan
 * qisqa muddatli token (iamcredentials). Saqlanadigan maxfiy kalit yo'q; env'da faqat ommaviy identifikatorlar.
 * Google Cloud: havza `vercel`, provayder `vercel` (issuer https://oidc.vercel.com/<jamoa>, audience https://vercel.com/<jamoa>,
 * shart — faqat shu loyihaning production'i), xizmat hisobi `search-ping` — Workload Identity User.
 */
export interface FederatedConfig {
  /** //iam.googleapis.com/projects/<raqam>/locations/global/workloadIdentityPools/<havza>/providers/<provayder> */
  audience: string;
  serviceAccount: string;
}

export function parseFederated(audience: string | undefined, serviceAccount: string | undefined): FederatedConfig | null {
  if (!audience || !serviceAccount) return null;
  if (!/^\/\/iam\.googleapis\.com\/projects\/\d+\/locations\/global\/workloadIdentityPools\/[a-z0-9-]+\/providers\/[a-z0-9-]+$/.test(audience)) return null;
  if (!/^[a-z0-9-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com$/.test(serviceAccount)) return null;
  return { audience, serviceAccount };
}

export const STS_URL = "https://sts.googleapis.com/v1/token";

/** STS: tashqi (Vercel OIDC) token → federatsiya tokeni */
export function stsExchangeRequest(audience: string, subjectToken: string): { url: string; init: RequestInit } {
  return {
    url: STS_URL,
    init: {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
        audience,
        scope: "https://www.googleapis.com/auth/cloud-platform",
        requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
        subjectToken,
        subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
      }),
    },
  };
}

/** iamcredentials: federatsiya tokeni → xizmat hisobi nomidan Indexing API tokeni (10 daqiqa) */
export function impersonationRequest(serviceAccount: string, federatedToken: string, scope = INDEXING_SCOPE): { url: string; init: RequestInit } {
  return {
    url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(serviceAccount)}:generateAccessToken`,
    init: {
      method: "POST",
      headers: { authorization: `Bearer ${federatedToken}`, "content-type": "application/json" },
      body: JSON.stringify({ scope: [scope], lifetime: "600s" }),
    },
  };
}

/** Xato tashxisi uchun tokenning faqat `iss` maydoni (token o'zi hech qachon logga yozilmaydi) */
export function jwtIssuer(token: string): string | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { iss?: unknown };
    return typeof payload.iss === "string" ? payload.iss : null;
  } catch {
    return null;
  }
}
