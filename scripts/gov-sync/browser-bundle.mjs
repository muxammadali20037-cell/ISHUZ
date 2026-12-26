#!/usr/bin/env node
/**
 * Manba saytining o'z sahifasida (O'zbekiston IP, egasining Claude brauzeri) bajariladigan kodni chiqaradi.
 *
 *   GOV_CFG='{"supabaseUrl":"https://…supabase.co","anonKey":"…","token":"…"}' GOV_SOURCE=osonish \
 *     node scripts/gov-sync/browser-bundle.mjs > /tmp/gov-inject.js
 *
 * GOV_SOURCE: mehnat (standart; ish.mehnat.uz sahifasida), osonish (osonish.uz). vacancy.gov.uz — manba emas (shartlar, 9.7).
 *
 * Kod darhol qaytadi ("started"), sinxronlash fonda ketadi; holat — `window.__gov`:
 *   { state: "running" | "done" | "error", progress, log, result, error, started, finished }
 * GOV_CFG bo'lmasa — `--check`: faqat kod yig'iladi (sozlamasiz, testlar uchun).
 * Token faylga/repoga yozilmaydi: chiqish faqat stdout'ga.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

/** GOV_CFG (JSON) + GOV_SOURCE → sozlama; GOV_CFG yo'q — bo'sh (faqat --check) */
export function configFromEnv(env) {
  const raw = env.GOV_CFG;
  const cfg = raw ? JSON.parse(raw) : { supabaseUrl: "", anonKey: "", token: "" };
  if (raw && !(cfg.supabaseUrl && cfg.anonKey && cfg.token)) throw new Error("GOV_CFG: supabaseUrl, anonKey, token kerak");
  if (env.GOV_SOURCE) cfg.source = env.GOV_SOURCE;
  if (cfg.source === "davxizmat") throw new Error("GOV_SOURCE=davxizmat o'chirilgan: vacancy.gov.uz shartlari (9.7) skript bilan yig'ishni taqiqlaydi");
  if (cfg.source && !["mehnat", "osonish"].includes(cfg.source)) throw new Error("GOV_SOURCE: mehnat | osonish");
  return cfg;
}

export function buildBrowserBundle(cfg) {
  const src = readFileSync(join(here, "fetcher.cjs"), "utf8");
  const cut = src.indexOf(
    'if (typeof module !== "undefined" && typeof require',
  );
  if (cut < 0) throw new Error("fetcher.cjs: Node bloki topilmadi");
  const core = src.slice(0, cut);
  return `(() => {
const CFG = ${JSON.stringify(cfg)};
${core}
const G = (window.__gov = { state: "running", started: new Date().toISOString(), progress: null, log: [] });
const L = (...a) => G.log.push(new Date().toISOString().slice(11, 19) + " " + a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" "));
govSync({ ...CFG, details: CFG.details ?? 20000, log: L, onProgress: (p) => (G.progress = p) })
  .then((r) => { G.result = r; G.state = "done"; })
  .catch((e) => { G.error = String((e && e.message) || e); G.state = "error"; L("ERROR " + G.error); })
  .finally(() => { G.finished = new Date().toISOString(); });
return "started";
})()`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const raw = process.env.GOV_CFG;
  if (!raw && !process.argv.includes("--check")) {
    console.error("GOV_CFG kerak: {supabaseUrl, anonKey, token}");
    process.exit(1);
  }
  let cfg;
  try {
    cfg = configFromEnv(process.env);
  } catch (e) {
    console.error(String(e.message || e));
    process.exit(1);
  }
  process.stdout.write(buildBrowserBundle(cfg) + "\n");
}
