import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { clientMessages, makeT } from "./translate";
import { createT } from "./core";

/**
 * Brauzerga faqat joriy til va kerakli bo'limlar yuboriladi (admin/huquqiy/bot/CV — serverda).
 * Client komponent shu bo'limlardan kalit ishlatsa, ekranda kalit nomi chiqib qoladi — shuni ushlaymiz.
 */
const ROOT = path.resolve(__dirname, "../../..");
const SERVER_ONLY = ["admin", "legal", "bot", "cv"];

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) sourceFiles(p, out);
    else if (/\.tsx?$/.test(e.name) && !/\.test\./.test(e.name)) out.push(p);
  }
  return out;
}

describe("clientMessages", () => {
  it("faqat bitta til, server bo'limlarisiz", () => {
    const ru = clientMessages("ru");
    for (const ns of SERVER_ONLY) expect(ru).not.toHaveProperty(ns);
    expect(ru).toHaveProperty("common");
    expect(createT(ru)("common.actions.save")).toBe(makeT("ru")("common.actions.save"));
  });

  it("admin panel o'z bo'limini oladi", () => {
    const m = clientMessages("uz", { admin: true });
    expect(m).toHaveProperty("admin");
    expect(m).not.toHaveProperty("legal");
  });

  it("client komponentlar server bo'limlari kalitlarini ishlatmaydi (admin paneldan tashqari)", () => {
    const bad: string[] = [];
    const re = new RegExp(`\\bt\\(\\s*[\`"'](${SERVER_ONLY.join("|")})\\.`, "g");
    for (const f of sourceFiles(path.join(ROOT, "src"))) {
      const rel = path.relative(ROOT, f);
      const src = fs.readFileSync(f, "utf8");
      if (!/^["']use client["']/.test(src.trimStart())) continue;
      for (const m of src.matchAll(re)) {
        if (m[1] === "admin" && /^src\/(features|app)\/admin\//.test(rel)) continue;
        bad.push(`${rel}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

/**
 * Tezlik (2026-12-12): brauzerga faqat client kodidagi kalitlar (client-keys.json). Ro'yxat koddan yasaladi — eskirsa, client
 * komponent yangi kalitni ishlatsa brauzer lug'atida bo'lmay qoladi (to'liq lug'at zaxira bo'lib yuklanadi, lekin sekinroq).
 */
describe("qisqartirilgan brauzer lug'ati", () => {
  it("client-keys.json dolzarb (node scripts/gen-client-i18n-keys.mjs)", async () => {
    const { execFileSync } = await import("node:child_process");
    expect(() => execFileSync("node", [path.join(ROOT, "scripts/gen-client-i18n-keys.mjs"), "--check"], { stdio: "pipe" })).not.toThrow();
  });

  it("client kalitlari bor, faqat serverdagilari yo'q; to'liq lug'atda hammasi", () => {
    const pruned = clientMessages("uz");
    const full = clientMessages("uz", { full: true });
    const t = createT(pruned);
    const tf = createT(full);
    // client komponentlarda ishlatiladi
    expect(t("easy.guided.see_all", { count: 3 })).toBe("Barchasini ko'rish · 3 ta");
    expect(t("common.site.tagline")).toBe(tf("common.site.tagline"));
    // qisqargan, lekin to'liqda bor
    expect(JSON.stringify(pruned).length).toBeLessThan(JSON.stringify(full).length * 0.8);
    for (const ns of SERVER_ONLY) expect(full).not.toHaveProperty(ns);
  });

  it("yo'q kalit: qisqartirilgan bo'limda — onMiss (to'liq lug'at yuklanadi); to'liq bo'limda — yo'q kalit, onMiss yo'q", () => {
    const misses: string[] = [];
    // a — qisqartirilgan (belgi bor), z — to'liq saqlangan
    const dict = { a: { b: "B", "~": 1 }, z: { y: "Y" } };
    const t = createT(dict, undefined, (k) => misses.push(k));
    expect(t("a.b")).toBe("B");
    expect(t("a.c")).toBe("a.c");
    expect(t("z.x")).toBe("z.x"); // `t(key) !== key` tekshiruvi — to'liq lug'atni behuda yuklamaydi
    expect(misses).toEqual(["a.c"]);
    const tf = createT(dict, { a: { c: "C" } }, (k) => misses.push(k));
    expect(tf("a.c")).toBe("C");
    expect(misses).toEqual(["a.c"]);
  });

  it("haqiqiy lug'at: xato kodini tekshirish (yo'q kalit) to'liq lug'atni chaqirmaydi; qisqartirilgani chaqiradi", () => {
    const misses: string[] = [];
    const t = createT(clientMessages("uz"), undefined, (k) => misses.push(k));
    t("easy.finder.errors.network"); // yo'q kod — keyingisi common.errors
    expect(misses).toEqual([]);
    // faqat serverda ishlatiladigan kalit (bo'lim qisqargan) — chaqiradi
    const serverOnly = Object.keys(JSON.parse(JSON.stringify(clientMessages("uz", { full: true }).welcome)) as object).find(
      (k) => !(k in (clientMessages("uz").welcome as object)),
    );
    if (serverOnly) {
      t(`welcome.${serverOnly}`);
      expect(misses).toEqual([`welcome.${serverOnly}`]);
    }
  });
});
