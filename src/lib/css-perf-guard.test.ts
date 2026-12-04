import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Uslub tezligi qo'riqchisi (2026-12-04, ega: "silliq va tez"). Ba'zi `:has()` shakllari brauzerni har DOM o'zgarishida
 * (bosilganda chiqadigan qatlam, menyu, bildirishnoma) butun sahifa uslubini qayta hisoblashga majbur qiladi: o'lchovda
 * 1062 element, 4× sekin telefonda ~80 ms — e'lon kartasini bosganda server so'rovi shuncha kech ketardi. Ikkisini olib
 * tashlagach — 11–18 element, ~2–5 ms. Bu shakllar qaytib kelmasin:
 *  - Tailwind `group-has-[…]` / `peer-has-[…]` — `:where(.group):has(…) *`: sahifadagi har bir `.group` langar bo'ladi;
 *  - CSS'da ichma-ich `:not(:has(…))` va `header:has(…)` — 1062 va 406 element (o'lchovda); qo'shni element uchun `+`/`~`;
 *  - :has() ga bog'liq qoidada oxirgi qism teg nomi (`body:has(X) … > span`) — sahifadagi barcha `span`lar (462 element)
 *    qayta hisoblanadi; teg o'rniga atribut (`[data-bar-name]`).
 * Holat React'da ma'lum bo'lsa — shartli klass; CSS'da — ijobiy `body:has(X) Y` shakli (o'lchovda arzon).
 */

const SRC = path.join(__dirname, "..");

function files(dir: string, ext: RegExp): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === "node_modules" ? [] : files(p, ext);
    return ext.test(d.name) && !/\.test\.tsx?$/.test(d.name) ? [p] : [];
  });
}

describe("uslub tezligi: qimmat :has() shakllari yo'q", () => {
  it("komponentlarda group-has / peer-has varianti yo'q", () => {
    const bad = files(SRC, /\.tsx?$/).filter((f) => /\b(?:group|peer)-has-\[/.test(fs.readFileSync(f, "utf8")));
    expect(bad.map((f) => path.relative(SRC, f))).toEqual([]);
  });

  it("CSS'da ichma-ich :not(:has(…)) va header:has(…) yo'q", () => {
    const bad = files(SRC, /\.css$/).filter((f) => /:not\(\s*:has\(|\bheader:has\(/.test(fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "")));
    expect(bad.map((f) => path.relative(SRC, f))).toEqual([]);
  });

  it("CSS'da :has() ga bog'liq qoidaning oxirgi qismi teg nomi emas", () => {
    const TAG_SUBJECT = /:has\([^{}]*[\s>+~]\s*(?:span|div|p|a|li|ul|svg|img|button|input|label|h[1-6])\s*(?:,|\{)/;
    const bad = files(SRC, /\.css$/).filter((f) => TAG_SUBJECT.test(fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "")));
    expect(bad.map((f) => path.relative(SRC, f))).toEqual([]);
  });
});
