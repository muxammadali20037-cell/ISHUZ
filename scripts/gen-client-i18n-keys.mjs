#!/usr/bin/env node
/**
 * Brauzer lug'ati uchun kalitlar ro'yxati (tezlik, 2026-12-12): brauzerga faqat client kodida (va u import qilgan fayllarda)
 * uchraydigan tarjima kalitlari yuboriladi. Faqat server komponentlarida ishlatiladigan matnlar (SEO sahifalari, Telegram,
 * xatlar…) brauzerga kerak emas.
 *
 *  - kirish nuqtalari: "use client" bilan boshlanadigan fayllar; ular import qilgan mahalliy fayllar ham (@/… va ./…)
 *  - kalit: shu fayllardagi har qanday satr "<bo'lim>.<…>" — aniq kalit yoki prefiks (`easy.guided.ask_prof_${mode}` →
 *    "easy.guided.ask_prof_" bilan boshlanadigan hamma kalitlar)
 *  - natija: src/lib/i18n/client-keys.json (translate.ts clientMessages shu ro'yxat bo'yicha qisqartiradi)
 *
 * Ishga tushirish: node scripts/gen-client-i18n-keys.mjs   (tekshirish: --check — fayl eskirgan bo'lsa xato)
 * Brauzerda kalit topilmasa — to'liq lug'at o'zi yuklanadi (I18nRoot), sahifa buzilmaydi; lekin bu testda ushlanadi.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");
const OUT = path.join(SRC, "lib/i18n/client-keys.json");
/** brauzerga umuman yuborilmaydigan bo'limlar (translate.ts SERVER_ONLY_NAMESPACES bilan bir xil; admin — o'z provayderida to'liq) */
const SKIP = new Set(["admin", "legal", "bot", "cv"]);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = walk(SRC);
const text = new Map(files.map((f) => [f, fs.readFileSync(f, "utf8")]));
const isClient = (s) => /^(?:\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/))*\s*["']use client["']/.test(s);

function resolve(from, spec) {
  let base;
  if (spec.startsWith("@/")) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  else return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")]) {
    if (text.has(c)) return c;
  }
  return null;
}

const IMPORT = /(?:import|export)\s[^'"`;]*?from\s*["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|import\s+["']([^"']+)["']/g;
const reach = new Set();
const stack = files.filter((f) => isClient(text.get(f)));
while (stack.length) {
  const f = stack.pop();
  if (reach.has(f)) continue;
  reach.add(f);
  for (const m of text.get(f).matchAll(IMPORT)) {
    const r = resolve(f, m[1] ?? m[2] ?? m[3]);
    if (r && !reach.has(r)) stack.push(r);
  }
}

// o'zbekcha lug'at — kalitlar to'plami (tillar orasida kalitlar bir xil: keys.test.ts)
const dir = path.join(ROOT, "messages/uz");
const namespaces = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).filter((ns) => !SKIP.has(ns));
const keys = [];
function flat(o, p) {
  if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) flat(v, `${p}.${k}`);
  else keys.push(p);
}
for (const ns of namespaces) flat(JSON.parse(fs.readFileSync(path.join(dir, `${ns}.json`), "utf8")), ns);

const LIT = new RegExp(`["'\`]((?:${namespaces.join("|")})\\.[A-Za-z0-9_.]*)`, "g");
const found = new Set();
for (const f of reach) for (const m of text.get(f).matchAll(LIT)) found.add(m[1]);

// faqat kamida bitta kalitga mos keladiganlar; boshqa prefiks ichida qolganlari tashlanadi (ro'yxat ixcham bo'lsin)
const useful = [...found].filter((l) => keys.some((k) => k.startsWith(l))).sort();
const literals = useful.filter((l) => !useful.some((o) => o !== l && l.startsWith(o) && (o.endsWith(".") || o.endsWith("_") || keys.some((k) => k.startsWith(o) && k !== o))));
const covered = keys.filter((k) => literals.some((l) => k.startsWith(l)));

const json = `${JSON.stringify({ note: "node scripts/gen-client-i18n-keys.mjs — qo'lda o'zgartirilmaydi", clientFiles: reach.size, keys: covered.length, of: keys.length, literals }, null, 1)}\n`;
if (process.argv.includes("--check")) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
  if (cur !== json) {
    console.error("client-keys.json eskirgan: node scripts/gen-client-i18n-keys.mjs");
    process.exit(1);
  }
  console.log(`client-keys.json dolzarb (${covered.length}/${keys.length} kalit)`);
} else {
  fs.writeFileSync(OUT, json);
  console.log(`yozildi: ${path.relative(ROOT, OUT)} — ${reach.size} ta client fayl, ${covered.length}/${keys.length} kalit, ${literals.length} ta satr`);
}
