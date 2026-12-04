import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Qidiruv bo'limi tezligi (2026-12-04, ega: "Qidiruv bo'limini yengillashtir"): asosiy chat ochilganda faqat kerakli modullar
 * baholansin. Quyidagilar statik import qilinsa, Qidiruvni har birinchi ochishda (4× sekin telefonda) ~50 ta qo'shimcha modul
 * baholanardi: ochilmagan oynalar (Radix Dialog va h.k.), AI rasm oynasi, to'lov paneli.
 */
const START_CHAT = path.join(__dirname, "components/start-chat.tsx");
const staticImports = (src: string) => [...src.matchAll(/^import\s+(?!type\b)[^;]*?from\s+"([^"]+)"/gm)].map((m) => m[1]);

describe("start-chat: og'ir qismlar statik import qilinmaydi", () => {
  const src = fs.readFileSync(START_CHAT, "utf8");
  const imports = staticImports(src);

  it("yozish maydoni — yengil fayldan (ai-chat.tsx emas)", () => {
    expect(imports).not.toContain("@/features/find/components/ai-chat");
    expect(imports).toContain("@/features/find/components/ai-prompt-box");
  });

  it("AI rasm oynasi va to'lov paneli — faqat kerak paytda (import())", () => {
    expect(imports).not.toContain("@/features/listing-image/components/listing-image-draft");
    expect(imports).not.toContain("@/features/billing/components/checkout-panel");
    expect(src).toContain('import("@/features/listing-image/components/listing-image-draft")');
    expect(src).toContain('import("@/features/billing/components/checkout-panel")');
  });
});
