/**
 * Harflar kattaligi (ega namunasi, 2026-12-19: «7 yoshdan 70 yoshgacha» — keksalar uchun katta harflar). Butun sayt rem'da
 * o'lchanadi: <html data-fs> ildiz shriftini o'zgartiradi (brauzer/telefon sozlamasidagi kattalik ustiga ko'paytiriladi).
 * Cookie — qurilmada (kirmagan mehmon ham tanlay oladi), server birinchi chizishdayoq to'g'ri kattalikda beradi.
 */
export const FONT_SIZES = ["s", "m", "l", "xl"] as const;
export type FontSize = (typeof FONT_SIZES)[number];
export const FONT_SIZE_COOKIE = "ib_fs";

/** cookie qiymati → kattalik; noma'lum yoki yo'q — oddiy ("m") */
export function parseFontSize(v: string | null | undefined): FontSize {
  return (FONT_SIZES as readonly string[]).includes(v ?? "") ? (v as FontSize) : "m";
}

/** <html data-fs> qiymati: oddiy kattalikda atribut qo'yilmaydi */
export function fontSizeAttr(size: FontSize): FontSize | undefined {
  return size === "m" ? undefined : size;
}
