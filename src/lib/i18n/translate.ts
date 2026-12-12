import { messages, type MessageKey } from "./messages";
import type { Locale } from "./config";
import { createT, PRUNED, type Dict, type TranslateParams } from "./core";
import clientKeys from "./client-keys.json";

export { makeTEnum, localizedName } from "./core";
export type { TranslateParams } from "./core";

/** Tarjima funksiyasini yaratadi (server: barcha lug'atlar). Kalit topilmasa: uz → kalitning o'zi. */
export function makeT(locale: Locale) {
  const t = createT(messages[locale] as Dict, messages.uz as Dict);
  return function translate(key: MessageKey | (string & {}), params?: TranslateParams): string {
    return t(key, params);
  };
}

export type TFunction = ReturnType<typeof makeT>;

/** Brauzerga yuboriladigan lug'at: faqat joriy til; server/admin bo'limlarisiz (admin panel o'zinikini qo'shadi) */
const SERVER_ONLY_NAMESPACES = new Set(["admin", "legal", "bot", "cv"]);

/**
 * Brauzerga faqat client kodida uchraydigan kalitlar (tezlik, 2026-12-12): ro'yxat — client-keys.json
 * (scripts/gen-client-i18n-keys.mjs; aniq kalit yoki prefiks). Faqat server komponentlari ishlatadigan matnlar brauzerga
 * yuborilmaydi — lug'at ~40% kichik. Ro'yxatda yo'q kalit brauzerda so'ralsa — I18nRoot to'liq lug'atni (`full`) yuklaydi.
 */
const CLIENT_PREFIXES = new Set<string>(clientKeys.literals);
function clientKey(key: string): boolean {
  for (let i = key.length; i > 0; i--) if (CLIENT_PREFIXES.has(key.slice(0, i))) return true;
  return false;
}
/** qisqartirilgan bo'lim belgisi: ichidan nimadir olib tashlangan (core.ts PRUNED) — u yerda yo'q kalit to'liq lug'atda bo'lishi mumkin */
function prune(node: unknown, path: string): unknown {
  if (!node || typeof node !== "object") return clientKey(path) ? node : undefined;
  const out: Record<string, unknown> = {};
  let dropped = false;
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    const p = prune(v, `${path}.${k}`);
    if (p !== undefined) out[k] = p;
    else dropped = true;
  }
  if (!Object.keys(out).length) return undefined;
  if (dropped) out[PRUNED] = 1;
  return out;
}

const clientCache = new Map<string, Dict>();
export function clientMessages(locale: Locale, opts: { admin?: boolean; full?: boolean } = {}): Dict {
  const id = `${locale}:${opts.admin ? 1 : 0}:${opts.full ? 1 : 0}`;
  const hit = clientCache.get(id);
  if (hit) return hit;
  const all = messages[locale] as Dict;
  const out: Dict = {};
  for (const [ns, v] of Object.entries(all)) {
    if (SERVER_ONLY_NAMESPACES.has(ns) && !(opts.admin && ns === "admin")) continue;
    // admin paneli — o'z bo'limi to'liq; to'liq lug'at (zaxira) — qisqartirilmaydi
    const kept = opts.full || ns === "admin" ? v : prune(v, ns);
    if (kept !== undefined) out[ns] = kept;
  }
  clientCache.set(id, out);
  return out;
}
