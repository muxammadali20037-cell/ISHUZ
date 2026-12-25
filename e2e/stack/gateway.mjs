// E2E uchun lokal Supabase shlyuzi: PostgREST'ga proksi + Auth (/auth/v1/user, email+parol, admin users, tiklash xati,
// magic link: admin/generate_link + verify — Telegram orqali kirish sessiyasi uchun)
// va Storage'ning kichik emulyatsiyasi.
// Faqat sinov muhiti: JWT kaliti har ishga tushirishda tasodifiy (up.sh yaratadi), haqiqiy Supabase kalitlari ishlatilmaydi.
//
// Env: E2E_JWT_SECRET (majburiy), GATEWAY_PORT (54331), PGRST_PORT (3401), STORAGE_DIR (fayllar)
import fs from "node:fs";
import http from "node:http";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { sign } from "./jwt.mjs";

const SECRET = process.env.E2E_JWT_SECRET;
if (!SECRET || SECRET.length < 32) {
  console.error("E2E_JWT_SECRET kerak (kamida 32 belgi)");
  process.exit(1);
}
const PORT = Number(process.env.GATEWAY_PORT || 54331);
const PGRST_PORT = Number(process.env.PGRST_PORT || 3401);
const STORAGE_DIR = process.env.STORAGE_DIR || path.resolve("e2e/.stack/storage");
// o'lchov uchun: har so'rovga sun'iy kechikish (Vercel → Supabase tarmog'i) va so'rovlar jurnali (e2e/perf/steps.mjs)
const LATENCY_MS = Number(process.env.E2E_DB_LATENCY_MS || 0);
const LOG_REQUESTS = process.env.E2E_GATEWAY_LOG === "1";

/** 48×32 JPEG — soxta OpenAI javobi uchun */
const MOCK_JPEG = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAAgADADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDMooor2jzAoorX8O2sc1zJNIA3kgbQR3Pf8MVlVqKnBzfQunB1JqKKi6RftF5gtn24JwcA/l1qoysjFWBVgcEEcg13dYXiS1jCR3SgBy2xsD73HH5Y/wA4rhw+NdSfLJbnbXwihDmi9jAooor0zzwq5pmoNp9zvILRsMOoPb1+tU6KicFOLjLYqMnF8yOxXVLFovMF1HtwTgnB/LrWBrGpi/lEcWRDGeD/AHj64/lWbRXLRwcKUuZanRVxU6keXY//2Q==";
const PUBLIC_BUCKETS = new Set(["avatars", "company-logos", "profession-images", "vacancy-photos", "site-media", "story-videos", "listing-images"]);
const RAW_PHOTO = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const RAW_MEDIA = new RegExp(`^(avatar|logo)/(${UUID})/${UUID}\\.(jpg|png|webp)$`);
const LEGACY_LOGO = new RegExp(`^(${UUID})/logo\\.(jpg|png|webp)$`);

/**
 * Mijoz yozuvi uchun Storage RLS siyosatlarining (0049, 0058, 0059) qisqa nusxasi:
 * null — ruxsat; matn — rad sababi; { company } — kompaniya adminligi tekshiriladi (is_company_admin, foydalanuvchi nomidan).
 */
function clientWriteDenied(bucket, name, sub) {
  if (bucket === "media-uploads") {
    const m = RAW_MEDIA.exec(name);
    if (!m) return "raw_name";
    if (m[1] === "avatar") return m[2] === sub ? null : "own_folder";
    return { company: m[2] };
  }
  if (bucket === "company-logos") {
    const m = LEGACY_LOGO.exec(name);
    return m ? { company: m[1] } : "legacy_name_only";
  }
  if (!sub || name.split("/")[0] !== sub) return "own_folder";
  if (bucket === "avatars" && !/^[^/]+\/avatar\.(jpg|png|webp)$/.test(name)) return "legacy_name_only";
  if (bucket === "vacancy-uploads" && !RAW_PHOTO.test(name)) return "raw_name";
  if (bucket === "vacancy-photos" && /\/v-[^/]*$/.test(name)) return "verified_server_only";
  return null;
}

/** public.is_company_admin — PostgREST orqali, so'rov egasining tokeni bilan (RLS siyosatidagi kabi) */
function isCompanyAdmin(companyId, authorization) {
  return new Promise((resolve) => {
    const body = JSON.stringify({ p_company_id: companyId });
    const r = http.request(
      { host: "127.0.0.1", port: PGRST_PORT, path: "/rpc/is_company_admin", method: "POST", headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body), authorization } },
      (resp) => {
        let d = "";
        resp.on("data", (c) => (d += c));
        resp.on("end", () => resolve(d.trim() === "true"));
      },
    );
    r.on("error", () => resolve(false));
    r.end(body);
  });
}

/** HS256 tekshiruvi: imzosi noto'g'ri yoki muddati o'tgan token — foydalanuvchi yo'q */
function verify(token) {
  const [h, p, s] = (token || "").split(".");
  if (!h || !p || !s) return null;
  const expected = crypto.createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url");
  if (s.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected))) return null;
  try {
    const claims = JSON.parse(Buffer.from(p, "base64url").toString());
    if (claims.exp && claims.exp < Date.now() / 1000) return null;
    return claims;
  } catch {
    return null;
  }
}

/**
 * Auth emulyatsiyasi (xotirada): admin API (updateUserById) qo'ygan email/parol, parol bilan kirish (aal1 sessiya) va
 * tiklash xati — haqiqiy email o'rniga "pochta qutisi" (/__e2e/mail). Testlar /__e2e/auth/reset bilan tozalaydi.
 */
const AUTH_USERS = new Map(); // id → { email, password }
const MAILBOX = []; // { email, link }
const MAGIC = new Map(); // hashed_token → { id, email } (bir martalik)
const FAR = 4_102_444_800;
/**
 * Google orqali kirish (Supabase OAuth, PKCE) emulyatsiyasi: test /__e2e/google bilan "Google hisobi"ni beradi,
 * /authorize kod bilan qaytaradi, /token?grant_type=pkce kod va verifier'ni tekshirib sessiya beradi (auth.users ga
 * haqiqiy GoTrue kabi yozadi — trigger profilni yaratadi). /auth/v1/settings — provayder yoqilganmi.
 */
const GOOGLE = { enabled: true, next: null }; // next: { email, full_name, given_name?, family_name?, avatar_url, deny? }
const OAUTH_CODES = new Map(); // code → { challenge, method, identity }

function authUser(id, email) {
  const u = AUTH_USERS.get(id);
  return { id, aud: "authenticated", role: "authenticated", email, app_metadata: u?.app_metadata ?? { provider: "email" }, user_metadata: u?.user_metadata ?? {}, factors: [], created_at: new Date().toISOString() };
}

/**
 * admin.createUser (do'kon tekshiruvchisining demo hisobi, store-review.ts): haqiqiy GoTrue kabi auth.users ga yozadi
 * (trigger profilni yaratadi); id yoki email band bo'lsa — 422 "already". Faqat stend bazasi (E2E_DB_URL).
 */
function psqlRows(sql, vars) {
  const args = [process.env.E2E_DB_URL, "-Atq", "-F", "\t", "-v", "ON_ERROR_STOP=1"];
  for (const [k, v] of Object.entries(vars)) args.push("-v", `${k}=${v}`);
  const out = execFileSync("psql", args, { input: sql }).toString().trim();
  return out ? out.split("\n").map((l) => l.split("\t")) : [];
}

/** Google hisobi bo'yicha foydalanuvchi: email bo'yicha topiladi (Supabase avtomatik bog'lash kabi) yoki yaratiladi */
function googleUser(identity) {
  const email = String(identity.email).toLowerCase();
  const meta = {
    iss: "https://accounts.google.com",
    sub: crypto.createHash("sha256").update(email).digest("hex").slice(0, 21),
    email,
    email_verified: true,
    full_name: identity.full_name ?? null,
    name: identity.full_name ?? null,
    ...(identity.given_name ? { given_name: identity.given_name, family_name: identity.family_name ?? "" } : {}),
    avatar_url: identity.avatar_url ?? null,
    picture: identity.avatar_url ?? null,
    provider_id: "g-" + email,
  };
  const app = { provider: "google", providers: ["google"] };
  let [row] = psqlRows("select id, to_json(created_at)#>>'{}' from auth.users where lower(email) = :'email' limit 1;", { email });
  if (!row) {
    [row] = psqlRows(
      `insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
       values (gen_random_uuid(), :'email', now(), :'app'::jsonb, :'meta'::jsonb) returning id, to_json(created_at)#>>'{}';`,
      { email, app: JSON.stringify(app), meta: JSON.stringify(meta) },
    );
  }
  const [id, createdAt] = row;
  AUTH_USERS.set(id, { ...AUTH_USERS.get(id), email, password: AUTH_USERS.get(id)?.password ?? null, app_metadata: app, user_metadata: meta });
  return { id, email, createdAt: new Date(createdAt).toISOString() };
}

function createAuthUser(body) {
  const id = body.id ?? crypto.randomUUID();
  const email = String(body.email || "").toLowerCase();
  if (idByEmail(email)) return { error: "A user with this email address has already been registered" };
  const out = execFileSync(
    "psql",
    [process.env.E2E_DB_URL, "-Atq", "-v", "ON_ERROR_STOP=1", "-v", `id=${id}`, "-v", `email=${email}`, "-v", `app=${JSON.stringify(body.app_metadata ?? {})}`, "-v", `meta=${JSON.stringify(body.user_metadata ?? {})}`],
    {
      input: `insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
              select :'id'::uuid, :'email', now(), :'app'::jsonb, :'meta'::jsonb
              where not exists (select 1 from auth.users where id = :'id'::uuid or lower(email) = :'email')
              returning id;`,
    },
  ).toString().trim();
  if (!out) return { error: "A user with this ID already exists" };
  AUTH_USERS.set(id, { email, password: null, app_metadata: body.app_metadata ?? {}, user_metadata: body.user_metadata ?? {} });
  return { user: authUser(id, email) };
}

/** Telegram orqali yaratilgan hisob kabi: email biriktirilmagan bo'lsa — texnik manzil */
const SYNTH = new Map(); // texnik manzil → id (generate_link uchun)
function emailOf(id) {
  const own = AUTH_USERS.get(id)?.email;
  if (own) return own;
  const email = `tg_${id.slice(-6)}@telegram.ishuz.local`;
  SYNTH.set(email, id);
  return email;
}

function idByEmail(email) {
  for (const [id, u] of AUTH_USERS) if (u.email === email) return id;
  return null;
}

function issueSession(id, email, amr) {
  const iat = Math.floor(Date.now() / 1000);
  const access = sign({ role: "authenticated", sub: id, email, aud: "authenticated", aal: "aal1", amr: [{ method: amr, timestamp: iat }], iat, exp: FAR }, SECRET);
  return { access_token: access, token_type: "bearer", expires_in: FAR - iat, expires_at: FAR, refresh_token: `e2e-${crypto.randomBytes(8).toString("hex")}`, user: authUser(id, email) };
}

function readJson(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (d) => chunks.push(d));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString() || "{}"));
      } catch {
        resolve({});
      }
    });
  });
}

const authError = (res, code, errorCode, msg) => json(res, code, { code: errorCode, error_code: errorCode, msg, message: msg });

function json(res, code, obj) {
  res.writeHead(code, { "content-type": "application/json" });
  res.end(JSON.stringify(obj));
}

/** multipart/form-data — hamma qismlar: [{ name, filename, type, data }] (soxta OpenAI ovoz → matn uchun) */
function partsFromMultipart(body, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType || "");
  if (!contentType?.startsWith("multipart/form-data") || !m) return [];
  const sep = Buffer.from(`--${m[1] || m[2]}`);
  const parts = [];
  let i = body.indexOf(sep);
  while (i !== -1) {
    const n = body.indexOf(sep, i + sep.length);
    if (n === -1) break;
    const part = body.subarray(i + sep.length + 2, n - 2);
    const headEnd = part.indexOf("\r\n\r\n");
    if (headEnd !== -1) {
      const head = part.subarray(0, headEnd).toString("utf8");
      parts.push({
        name: /name="([^"]*)"/.exec(head)?.[1] ?? "",
        filename: /filename="([^"]*)"/.exec(head)?.[1] ?? null,
        type: /content-type:\s*([^\r\n]+)/i.exec(head)?.[1]?.trim() ?? null,
        data: part.subarray(headEnd + 4),
      });
    }
    i = n;
  }
  return parts;
}

/**
 * Soxta OpenAI ovoz → matn (ega, 2026-12-16: «Ovoz bilan aytish»): stendda haqiqiy nutq tanish yo'q — test keyingi javob
 * matnini POST /openai/__e2e/transcript bilan qo'yadi; oxirgi so'rov (model, til ishoralari, fayl turi/hajmi) — GET bilan.
 */
let nextTranscript = "Chilonzordagi kafega oshpaz kerak, oyligi 5 mln";

/**
 * Soxta Eskiz: kirish (email/parol — up.sh dagi sinov qiymatlari) va SMS yuborish; yuborilgan SMS'lar xotirada —
 * test GET /eskiz/__e2e/sms?phone=998… bilan oxirgisini oladi. POST /eskiz/__e2e/reject — keyingi SMS'lar rad etilsin
 * (Eskiz'da shablon tasdiqlanmagan holat), { message: null } — qaytadan qabul.
 */
const ESKIZ_EMAIL = "e2e-eskiz@example.uz";
const ESKIZ_PASSWORD = "e2e-eskiz-not-secret";
const ESKIZ_TOKEN = "e2e-eskiz-token";
const eskizSms = [];
let eskizReject = null;
let eskizLogins = 0;
/**
 * Soxta Telegram Bot API (TELEGRAM_API_BASE=http://localhost:<port>/tgapi; bot orqali e'lon berish, 2026-12-24): har so'rov
 * xotirada yoziladi, javob — Telegram kabi { ok: true, result: { message_id } }. GET /tgapi/__e2e/log?chat=<id> — chatga
 * yuborilganlar (sendMessage/editMessageText/...), POST /tgapi/__e2e/reset — tozalash.
 */
const tgLog = [];
let tgMessageId = 1000;
let lastTranscription = null;
/** jonli tanish (Realtime, WebRTC): oxirgi qo'ng'iroq so'rovi (sessiya sozlamasi) — haqiqiy SDP javob yo'q, brauzer zaxira yo'lga o'tadi */
let lastLiveCall = null;

/** multipart/form-data dan fayl qismi (haqiqiy Storage kabi faqat fayl baytlari saqlanadi) */
function fileFromMultipart(body, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType || "");
  if (!contentType?.startsWith("multipart/form-data") || !m) return body;
  const sep = Buffer.from(`--${m[1] || m[2]}`);
  let i = body.indexOf(sep);
  while (i !== -1) {
    const n = body.indexOf(sep, i + sep.length);
    if (n === -1) break;
    const part = body.subarray(i + sep.length + 2, n - 2);
    const headEnd = part.indexOf("\r\n\r\n");
    if (headEnd !== -1 && /filename=/.test(part.subarray(0, headEnd).toString("latin1"))) return part.subarray(headEnd + 4);
    i = n;
  }
  return body;
}

http
  .createServer((req, res) => {
    if (LOG_REQUESTS) console.log(`${Date.now()} ${req.method} ${(req.url || "").split("?")[0]}`);
    if (LATENCY_MS > 0) setTimeout(() => handle(req, res), LATENCY_MS);
    else handle(req, res);
  })
  .listen(PORT, "127.0.0.1", () => console.log(`e2e gateway :${PORT} → postgrest :${PGRST_PORT}${LATENCY_MS ? ` (+${LATENCY_MS} ms)` : ""}`));

async function handle(req, res) {
  res.setHeader("access-control-allow-origin", req.headers.origin || "*");
  res.setHeader("access-control-allow-credentials", "true");
  res.setHeader("access-control-allow-headers", req.headers["access-control-request-headers"] || "*");
  res.setHeader("access-control-allow-methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }
  const url = req.url || "/";

  if (url.startsWith("/auth/v1/.well-known/jwks.json")) return json(res, 200, { keys: [] });
  // soxta OpenAI Images (e'lon rasmi, 0087): kichik JPEG; kalitsiz so'rov — 401 (haqiqiy API kabi). Pul ketadigan so'rov yo'q
  if (url.startsWith("/openai/v1/images/generations") && req.method === "POST") {
    if (!(req.headers.authorization || "").startsWith("Bearer ")) return json(res, 401, { error: { code: "invalid_api_key" } });
    return json(res, 200, { created: Math.floor(Date.now() / 1000), data: [{ b64_json: MOCK_JPEG }] });
  }
  if (url.startsWith("/openai/__e2e/transcript") && req.method === "POST") {
    return void readJson(req).then((body) => {
      nextTranscript = typeof body.text === "string" ? body.text : nextTranscript;
      json(res, 200, { ok: true });
    });
  }
  if (url.startsWith("/openai/__e2e/transcription") && req.method === "GET") return json(res, 200, lastTranscription ?? {});
  if (url.startsWith("/openai/__e2e/live-call") && req.method === "GET") return json(res, 200, lastLiveCall ?? {});
  if (url.startsWith("/openai/v1/realtime/calls") && req.method === "POST") {
    if (!(req.headers.authorization || "").startsWith("Bearer ")) return json(res, 401, { error: { code: "invalid_api_key" } });
    if (/\/hangup$/.test(url.split("?")[0])) return json(res, 200, { message: "ok" });
    const chunks = [];
    req.on("data", (d) => chunks.push(d));
    req.on("end", () => {
      const parts = partsFromMultipart(Buffer.concat(chunks), req.headers["content-type"]);
      const field = (n) => parts.find((p) => p.name === n)?.data.toString("utf8") ?? null;
      let session = null;
      try {
        session = JSON.parse(field("session") ?? "null");
      } catch {
        session = "invalid";
      }
      lastLiveCall = { session, sdpBytes: (field("sdp") ?? "").length, safety: req.headers["openai-safety-identifier"] ?? null };
      res.writeHead(201, { "content-type": "application/sdp", location: "/v1/realtime/calls/rtc_e2e" });
      res.end("v=0\r\no=- 0 0 IN IP4 127.0.0.1\r\ns=e2e\r\nt=0 0\r\n");
    });
    return;
  }
  // ---------- soxta Telegram Bot API ----------
  if (url.startsWith("/tgapi/")) {
    if (url.startsWith("/tgapi/__e2e/log") && req.method === "GET") {
      const chat = new URL(url, "http://x").searchParams.get("chat");
      return json(res, 200, { calls: tgLog.filter((c) => !chat || String(c.body.chat_id) === chat) });
    }
    if (url.startsWith("/tgapi/__e2e/reset") && req.method === "POST") {
      tgLog.length = 0;
      return json(res, 200, { ok: true });
    }
    const m = /^\/tgapi\/bot[^/]+\/(\w+)/.exec(url);
    if (m && req.method === "POST") {
      return void readJson(req).then((body) => {
        const message_id = ++tgMessageId;
        tgLog.push({ method: m[1], body, message_id });
        json(res, 200, { ok: true, result: m[1] === "answerCallbackQuery" ? true : { message_id, chat: { id: body.chat_id } } });
      });
    }
    return json(res, 404, { ok: false, description: "not found" });
  }
  // ---------- soxta Eskiz (SMS orqali kirish kodi; ega, 2026-12-23) ----------
  if (url.startsWith("/eskiz/")) {
    const formOf = (cb) => {
      const chunks = [];
      req.on("data", (d) => chunks.push(d));
      req.on("end", () => {
        const parts = partsFromMultipart(Buffer.concat(chunks), req.headers["content-type"]);
        cb((n) => parts.find((p) => p.name === n)?.data.toString("utf8") ?? null);
      });
    };
    if (url.startsWith("/eskiz/api/auth/login") && req.method === "POST") {
      return void formOf((field) => {
        if (field("email") !== ESKIZ_EMAIL || field("password") !== ESKIZ_PASSWORD) return json(res, 401, { message: "Invalid credentials" });
        eskizLogins += 1;
        json(res, 200, { message: "token_generated", data: { token: ESKIZ_TOKEN }, token_type: "bearer" });
      });
    }
    if (url.startsWith("/eskiz/api/message/sms/send") && req.method === "POST") {
      if (req.headers.authorization !== `Bearer ${ESKIZ_TOKEN}`) return json(res, 401, { message: "Expired token" });
      return void formOf((field) => {
        if (eskizReject) return json(res, 400, { message: eskizReject, status: "error" });
        const sms = { id: `e2e-${eskizSms.length + 1}`, mobile_phone: field("mobile_phone"), message: field("message"), from: field("from") };
        eskizSms.push(sms);
        json(res, 200, { id: sms.id, message: "Waiting for SMS provider", status: "waiting" });
      });
    }
    if (url.startsWith("/eskiz/__e2e/sms") && req.method === "GET") {
      const phone = new URL(url, "http://x").searchParams.get("phone");
      const list = eskizSms.filter((m) => !phone || m.mobile_phone === phone);
      return json(res, 200, { last: list.at(-1) ?? null, count: list.length, logins: eskizLogins });
    }
    if (url.startsWith("/eskiz/__e2e/reject") && req.method === "POST") {
      return void readJson(req).then((body) => {
        eskizReject = typeof body.message === "string" ? body.message : null;
        json(res, 200, { ok: true });
      });
    }
    return json(res, 404, { message: "not found" });
  }
  if (url.startsWith("/openai/v1/audio/transcriptions") && req.method === "POST") {
    if (!(req.headers.authorization || "").startsWith("Bearer ")) return json(res, 401, { error: { code: "invalid_api_key" } });
    const chunks = [];
    req.on("data", (d) => chunks.push(d));
    req.on("end", () => {
      const parts = partsFromMultipart(Buffer.concat(chunks), req.headers["content-type"]);
      const field = (n) => parts.filter((p) => p.name === n).map((p) => p.data.toString("utf8"));
      const file = parts.find((p) => p.name === "file");
      lastTranscription = {
        model: field("model")[0] ?? null,
        prompt: field("prompt")[0] ?? null,
        languages: field("languages[]"),
        keywords: field("keywords[]"),
        filename: file?.filename ?? null,
        type: file?.type ?? null,
        bytes: file?.data.length ?? 0,
      };
      if (!file || file.data.length === 0) return json(res, 400, { error: { message: "file required" } });
      json(res, 200, { text: nextTranscript, languages: nextTranscript ? [{ code: "uz" }] : [], usage: { type: "duration", seconds: 3 } });
    });
    return;
  }
  if (url.startsWith("/auth/v1/logout")) {
    res.writeHead(204);
    return res.end();
  }
  if (url.startsWith("/__e2e/google") && req.method === "POST") {
    const body = await readJson(req);
    if (typeof body.enabled === "boolean") GOOGLE.enabled = body.enabled;
    GOOGLE.next = body.identity ?? null;
    return json(res, 200, { ok: true });
  }
  if (url.startsWith("/auth/v1/settings") && req.method === "GET") {
    return json(res, 200, { external: { google: GOOGLE.enabled, email: true, phone: false }, disable_signup: false });
  }
  if (url.startsWith("/auth/v1/authorize") && req.method === "GET") {
    const q = new URL(url, "http://x").searchParams;
    const target = new URL(q.get("redirect_to") || "http://localhost/");
    if (q.get("provider") !== "google" || !GOOGLE.enabled) {
      target.searchParams.set("error", "invalid_request");
    } else if (!GOOGLE.next || GOOGLE.next.deny) {
      target.searchParams.set("error", "access_denied");
      target.searchParams.set("error_description", "User denied");
    } else {
      const code = crypto.randomBytes(16).toString("hex");
      OAUTH_CODES.set(code, { challenge: q.get("code_challenge"), method: (q.get("code_challenge_method") || "plain").toLowerCase(), identity: GOOGLE.next });
      target.searchParams.set("code", code);
    }
    res.writeHead(302, { Location: target.toString() });
    return res.end();
  }
  if (url.startsWith("/auth/v1/token?grant_type=pkce") && req.method === "POST") {
    const body = await readJson(req);
    const c = OAUTH_CODES.get(String(body.auth_code || ""));
    OAUTH_CODES.delete(String(body.auth_code || ""));
    const verifier = String(body.code_verifier || "");
    const ok = c && (c.method === "s256" ? crypto.createHash("sha256").update(verifier).digest("base64url") === c.challenge : verifier === c.challenge);
    if (!ok) return authError(res, 400, "bad_code_verifier", "code challenge does not match previously saved code verifier");
    const u = googleUser(c.identity);
    const s = issueSession(u.id, u.email, "oauth");
    return json(res, 200, { ...s, user: { ...s.user, created_at: u.createdAt } });
  }
  if (url.startsWith("/__e2e/auth/reset") && req.method === "POST") {
    AUTH_USERS.clear();
    MAILBOX.length = 0;
    return json(res, 200, { ok: true });
  }
  if (url.startsWith("/__e2e/mail")) {
    const email = new URL(url, "http://x").searchParams.get("email");
    const last = [...MAILBOX].reverse().find((m) => m.email === email);
    return json(res, last ? 200 : 404, last ?? {});
  }
  if (url.startsWith("/auth/v1/token?grant_type=password") && req.method === "POST") {
    const body = await readJson(req);
    const email = String(body.email || "").toLowerCase();
    const id = idByEmail(email);
    if (!id || AUTH_USERS.get(id).password !== body.password) return authError(res, 400, "invalid_credentials", "Invalid login credentials");
    return json(res, 200, issueSession(id, email, "password"));
  }
  if (url.startsWith("/auth/v1/recover") && req.method === "POST") {
    const body = await readJson(req);
    const email = String(body.email || "").toLowerCase();
    const id = idByEmail(email);
    // haqiqiy Supabase kabi: email topilmasa ham 200 (xat yuborilmaydi)
    if (id) {
      const redirectTo = new URL(url, "http://x").searchParams.get("redirect_to") || "";
      const s = issueSession(id, email, "recovery");
      const hash = new URLSearchParams({ access_token: s.access_token, expires_at: String(s.expires_at), expires_in: String(s.expires_in), refresh_token: s.refresh_token, token_type: "bearer", type: "recovery" });
      MAILBOX.push({ email, link: `${redirectTo}#${hash}` });
    }
    return json(res, 200, {});
  }
  // startSessionForProfile: generateLink({ type: "magiclink" }) → verifyOtp({ token_hash }) — haqiqiy GoTrue kabi
  if (url.startsWith("/auth/v1/admin/generate_link") && req.method === "POST") {
    const c = verify((req.headers.authorization || "").replace(/^Bearer /, ""));
    if (c?.role !== "service_role") return authError(res, 403, "not_admin", "User not allowed");
    const body = await readJson(req);
    const email = String(body.email || "").toLowerCase();
    const id = idByEmail(email) ?? SYNTH.get(email) ?? null;
    if (!id) return authError(res, 404, "user_not_found", "User not found");
    const hashed = crypto.randomBytes(16).toString("hex");
    MAGIC.set(hashed, { id, email });
    return json(res, 200, { ...authUser(id, email), action_link: `http://localhost/verify?token=${hashed}`, email_otp: "000000", hashed_token: hashed, verification_type: "magiclink", redirect_to: "" });
  }
  if (url.startsWith("/auth/v1/verify") && req.method === "POST") {
    const body = await readJson(req);
    const m = MAGIC.get(String(body.token_hash || ""));
    if (!m) return authError(res, 403, "otp_expired", "Token has expired or is invalid");
    MAGIC.delete(String(body.token_hash));
    return json(res, 200, issueSession(m.id, m.email, "otp"));
  }
  if (/^\/auth\/v1\/admin\/users\/?(\?|$)/.test(url) && req.method === "POST") {
    const c = verify((req.headers.authorization || "").replace(/^Bearer /, ""));
    if (c?.role !== "service_role") return authError(res, 403, "not_admin", "User not allowed");
    const r = createAuthUser(await readJson(req));
    return r.error ? authError(res, 422, "email_exists", r.error) : json(res, 200, r.user);
  }
  const adminUser = /^\/auth\/v1\/admin\/users\/([0-9a-f-]{36})/.exec(url);
  if (adminUser) {
    const c = verify((req.headers.authorization || "").replace(/^Bearer /, ""));
    if (c?.role !== "service_role") return authError(res, 403, "not_admin", "User not allowed");
    const id = adminUser[1];
    if (req.method === "GET") return json(res, 200, authUser(id, emailOf(id)));
    // admin.deleteUser (mehmon hisobi e'lonlari ko'chirilgach — guest-owner.ts): auth.users dan (profil va qolganlari kaskad)
    if (req.method === "DELETE") {
      execFileSync("psql", [process.env.E2E_DB_URL, "-Atq", "-v", "ON_ERROR_STOP=1", "-v", `id=${id}`], { input: "delete from auth.users where id = :'id'::uuid;" });
      AUTH_USERS.delete(id);
      return json(res, 200, {});
    }
    if (req.method === "PUT") {
      const body = await readJson(req);
      const email = body.email ? String(body.email).toLowerCase() : emailOf(id);
      const other = idByEmail(email);
      if (other && other !== id) return authError(res, 422, "email_exists", "A user with this email address has already been registered");
      AUTH_USERS.set(id, { ...AUTH_USERS.get(id), email, password: body.password ?? AUTH_USERS.get(id)?.password ?? null });
      return json(res, 200, authUser(id, email));
    }
  }
  if (url.startsWith("/auth/v1/user")) {
    const c = verify((req.headers.authorization || "").replace(/^Bearer /, ""));
    if (!c?.sub) return json(res, 401, { code: 401, msg: "invalid JWT" });
    return json(res, 200, {
      id: c.sub,
      aud: "authenticated",
      role: "authenticated",
      email: c.email,
      app_metadata: {},
      user_metadata: {},
      factors: [],
      created_at: new Date().toISOString(),
    });
  }

  // Imzolangan yuklash (Supabase createSignedUploadUrl / uploadToSignedUrl):
  //   POST /storage/v1/object/upload/sign/<bucket>/<nom>          — faqat service role; bir martalik token qaytaradi
  //   PUT  /storage/v1/object/upload/sign/<bucket>/<nom>?token=…  — tokenli har kim (brauzer) shu bitta nomga yozadi
  const signed = /^\/storage\/v1\/object\/upload\/sign\/([^/?]+)\/([^?]+)(?:\?(.*))?$/.exec(url);
  if (signed) {
    const bucket = signed[1];
    const name = decodeURIComponent(signed[2]);
    const file = path.join(STORAGE_DIR, bucket, name);
    if (!file.startsWith(STORAGE_DIR + path.sep)) return json(res, 400, { message: "bad path" });
    if (req.method === "POST") {
      const c = verify((req.headers.authorization || "").replace(/^Bearer /, ""));
      if (c?.role !== "service_role") return json(res, 403, { statusCode: "403", error: "Unauthorized", message: "forbidden" });
      const token = sign({ url: `${bucket}/${name}`, exp: Math.floor(Date.now() / 1000) + 7200 }, SECRET);
      return json(res, 200, { url: `/object/upload/sign/${bucket}/${signed[2]}?token=${token}` });
    }
    if (req.method === "PUT") {
      const t = verify(new URLSearchParams(signed[3] || "").get("token") || "");
      if (!t || t.url !== `${bucket}/${name}` || !(t.exp > Date.now() / 1000)) return json(res, 400, { statusCode: "400", error: "InvalidJWT", message: "invalid signature" });
      if (fs.existsSync(file)) return json(res, 409, { statusCode: "409", error: "Duplicate", message: "The resource already exists" });
      const chunks = [];
      req.on("data", (d) => chunks.push(d));
      req.on("end", () => {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, fileFromMultipart(Buffer.concat(chunks), req.headers["content-type"]));
        json(res, 200, { Key: `${bucket}/${name}` });
      });
      return;
    }
  }

  // DELETE /storage/v1/object/<bucket> {prefixes: [...]} — faqat service role (Supabase'da mijoz uchun siyosat hal qiladi)
  const rm = /^\/storage\/v1\/object\/([^/?]+)\/?$/.exec(url);
  if (rm && req.method === "DELETE") {
    const c = verify((req.headers.authorization || "").replace(/^Bearer /, ""));
    if (c?.role !== "service_role") return json(res, 403, { statusCode: "403", error: "Unauthorized", message: "forbidden" });
    const chunks = [];
    req.on("data", (d) => chunks.push(d));
    req.on("end", () => {
      let prefixes = [];
      try {
        prefixes = JSON.parse(Buffer.concat(chunks).toString() || "{}").prefixes || [];
      } catch {
        return json(res, 400, { message: "bad json" });
      }
      const gone = [];
      for (const name of prefixes) {
        const f = path.join(STORAGE_DIR, rm[1], name);
        if (f.startsWith(STORAGE_DIR + path.sep) && fs.existsSync(f)) {
          fs.unlinkSync(f);
          gone.push({ name, bucket_id: rm[1] });
        }
      }
      json(res, 200, gone);
    });
    return;
  }

  // POST /storage/v1/object/list/<bucket> {prefix} — papka ichidagi fayllar (service role; mijoz — faqat o'z papkasi)
  const ls = /^\/storage\/v1\/object\/list\/([^/?]+)/.exec(url);
  if (ls && req.method === "POST") {
    const c = verify((req.headers.authorization || "").replace(/^Bearer /, ""));
    const chunks = [];
    req.on("data", (d) => chunks.push(d));
    req.on("end", () => {
      let prefix = "";
      try {
        prefix = String(JSON.parse(Buffer.concat(chunks).toString() || "{}").prefix || "").replace(/\/+$/, "");
      } catch {
        return json(res, 400, { message: "bad json" });
      }
      if (c?.role !== "service_role" && (!c?.sub || prefix.split("/")[0] !== c.sub)) return json(res, 200, []);
      const dir = path.join(STORAGE_DIR, ls[1], prefix);
      if (!dir.startsWith(path.join(STORAGE_DIR, ls[1])) || !fs.existsSync(dir)) return json(res, 200, []);
      const now = new Date().toISOString();
      json(res, 200, fs.readdirSync(dir).map((n) => ({ name: n, id: crypto.randomUUID(), created_at: now, updated_at: now, metadata: {} })));
    });
    return;
  }

  const st = /^\/storage\/v1\/object\/(public\/)?([^/?]+)\/([^?]+)/.exec(url);
  if (st) {
    const bucket = st[2];
    const name = decodeURIComponent(st[3]);
    const file = path.join(STORAGE_DIR, bucket, name);
    if (!file.startsWith(STORAGE_DIR + path.sep)) return json(res, 400, { message: "bad path" });
    const c = verify((req.headers.authorization || "").replace(/^Bearer /, ""));
    if (!st[1] && (req.method === "POST" || req.method === "PUT")) {
      if (!c) return json(res, 401, { message: "unauthorized" });
      if (c.role !== "service_role") {
        let denied = clientWriteDenied(bucket, name, c.sub);
        if (denied && typeof denied === "object") denied = (await isCompanyAdmin(denied.company, req.headers.authorization || "")) ? null : "company_admin";
        if (denied) return json(res, 403, { statusCode: "403", error: "Unauthorized", message: `new row violates row-level security policy (${denied})` });
        if (fs.existsSync(file) && req.headers["x-upsert"] !== "true") return json(res, 409, { statusCode: "409", error: "Duplicate", message: "The resource already exists" });
      }
      const chunks = [];
      req.on("data", (d) => chunks.push(d));
      req.on("end", () => {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, fileFromMultipart(Buffer.concat(chunks), req.headers["content-type"]));
        json(res, 200, { Key: `${bucket}/${name}`, Id: crypto.randomUUID() });
      });
      return;
    }
    // ommaviy havola — faqat ommaviy bucket; yopiq bucket'dan o'qish — faqat service role
    const readable = PUBLIC_BUCKETS.has(bucket) || (!st[1] && c?.role === "service_role");
    if (req.method === "GET" && readable && fs.existsSync(file)) {
      const ext = path.extname(file).toLowerCase();
      const type = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".pdf": "application/pdf", ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime" }[ext] || "application/octet-stream";
      res.writeHead(200, { "content-type": type, "x-content-type-options": "nosniff" });
      return res.end(fs.readFileSync(file));
    }
    return json(res, 404, { statusCode: "404", error: "not_found", message: "Object not found" });
  }

  if (url.startsWith("/rest/v1")) {
    const target = url.replace(/^\/rest\/v1/, "") || "/";
    const up = http.request({ host: "127.0.0.1", port: PGRST_PORT, path: target, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${PGRST_PORT}` } }, (r) => {
      res.writeHead(r.statusCode || 502, r.headers);
      r.pipe(res);
    });
    req.pipe(up);
    up.on("error", (e) => json(res, 502, { message: String(e) }));
    return;
  }
  return json(res, 404, {});
}
