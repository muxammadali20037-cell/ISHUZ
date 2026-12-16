import "server-only";

import sharp from "sharp";
import { contentMatches, SNIFF_BYTES } from "./file-signature";

/** Yuklangan rasm uchun umumiy chegaralar: hajm (karantin bucket'lari bilan bir xil) va piksel ("piksel bombasi") */
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;

/**
 * Rasm baytlarini tekshirish va metama'lumotsiz qayta kodlash (sof funksiya — testlanadi):
 * e'lon qilingan tur bilan mazmun (magic bytes) mos kelishi, piksel chegarasi; EXIF yo'nalishi qo'llanadi,
 * chiqishda EXIF/joylashuv/ICC yozilmaydi (sharp sukut bo'yicha tashlaydi). Mos kelmasa — null.
 */
export async function reencodeImage(
  input: Buffer,
  declaredMime: string,
  opts: { maxSide: number; quality: number; /** sukut — WebP; JPEG — Telegram kanal posti kabi joylar uchun */ format?: "webp" | "jpeg" },
): Promise<Buffer | null> {
  if (input.length === 0 || input.length > IMAGE_MAX_BYTES) return null;
  if (!contentMatches(declaredMime, input.subarray(0, SNIFF_BYTES))) return null;
  try {
    const img = sharp(input, { limitInputPixels: MAX_PIXELS, failOn: "error" })
      .rotate()
      .resize({ width: opts.maxSide, height: opts.maxSide, fit: "inside", withoutEnlargement: true });
    return await (opts.format === "jpeg" ? img.flatten({ background: { r: 255, g: 255, b: 255 } }).jpeg({ quality: opts.quality, mozjpeg: true }) : img.webp({ quality: opts.quality })).toBuffer();
  } catch {
    return null;
  }
}
