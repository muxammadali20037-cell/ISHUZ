import { readFile } from "node:fs/promises";
import path from "node:path";

/** fayl serverless funksiyaga qo'shiladi: next.config.ts → outputFileTracingIncludes["/api/promo/vacancy/*"] */
const MARK = path.join(process.cwd(), "src/assets/brand/ishtopdim-mark.png");

let cached: Promise<string | null> | null = null;

/**
 * Brend belgisi (256 px PNG, scripts/brand/build-brand.py chiqaradi) — next/og kartalari uchun data URI.
 * Bir marta o'qiladi; o'qilmasa null (karta belgisiz, faqat nom bilan chiziladi) va keyingi so'rovda yana urinadi.
 */
export function brandMarkDataUri(): Promise<string | null> {
  cached ??= readFile(MARK).then(
    (buf) => `data:image/png;base64,${buf.toString("base64")}`,
    () => {
      cached = null;
      return null;
    },
  );
  return cached;
}
