/*
 * Telefon maydonlari: tekshirish va yozish paytida formatlash. 2026-12-03 (tezlik): libphonenumber'siz — u (~150 KB)
 * kirish, chat va e'lon berish sahifalariga yuklanardi. Saytda faqat O'zbekiston raqamlari qabul qilinadi, shuning uchun
 * uning O'zbekiston qoidalari (metadata v4) shu yerda: milliy raqam — 9 xona, `(?:20|33|[5-9]\d)\d{7}`, ko'rinish
 * "XX XXX XX XX" ([235-9] bilan boshlansa). Natija libphonenumber bilan bir xil — phone.test.ts minglab holatda solishtiradi.
 * Boshqa davlat raqami ("+7 …") yozish paytida guruhlanmaydi (u baribir qabul qilinmaydi).
 */

const UZ_CODE = "998";
const UZ_NATIONAL = /^(?:20|33|[5-9]\d)\d{7}$/;
const UZ_GROUPED = /^[235-9]/;

/** Foydalanuvchi kiritganini E.164 ga keltiradi; noto'g'ri bo'lsa null */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, "");
  const candidate = digits.startsWith("+") ? digits : digits.startsWith(UZ_CODE) ? `+${digits}` : `+${UZ_CODE}${digits}`;
  // libphonenumber kabi: oxiridagi "+" tashlanadi, o'rtadagi "+" — noto'g'ri raqam
  const m = /^\+998(\d+)$/.exec(candidate.replace(/\++$/, ""));
  if (!m || !UZ_NATIONAL.test(m[1]!)) return null;
  return `+${UZ_CODE}${m[1]}`;
}

/** Milliy raqam (998 siz) bo'laklari: "901234567" → "90 123 45 67"; guruhlanmaydigan yoki 9 xonadan uzun — o'zgarishsiz */
function groupNational(n: string): string {
  if (!n || n.length > 9 || !UZ_GROUPED.test(n)) return n;
  return [n.slice(0, 2), n.slice(2, 5), n.slice(5, 7), n.slice(7, 9)].filter(Boolean).join(" ");
}

/** Yozish paytida formatlash (input uchun) */
export function formatPhoneAsYouType(input: string): string {
  const plus = input.trimStart().startsWith("+");
  const digits = input.replace(/\D/g, "");
  // "+" siz, 9 xonadan uzun va 998 bilan boshlansa — libphonenumber kabi xalqaro deb olinadi ("998 90 123 45")
  if (!plus) return digits.length > 9 && digits.startsWith(UZ_CODE) ? `${UZ_CODE} ${groupNational(digits.slice(UZ_CODE.length))}` : groupNational(digits);
  if (!digits.startsWith(UZ_CODE)) return `+${digits}`;
  const national = digits.slice(UZ_CODE.length);
  return national ? `+${UZ_CODE} ${groupNational(national)}` : `+${UZ_CODE}`;
}

/**
 * Telefon maydoniga yozilgan/joylangan matn → "+998 90 123 45 67" ko'rinishi.
 * "+" siz yozilgan raqam mahalliy deb olinadi: "901234567", "90 123 45 67", eski "8 90 123 45 67" → +998…;
 * to'liq "998901234567" → +998…. (Avval "+" qo'shilib, "901234567" → "+90 1234567" — Turkiya kodi bo'lib qolardi.)
 */
export function phoneInputValue(raw: string): string {
  const s = raw.trim();
  if (s.startsWith("+")) return formatPhoneAsYouType(`+${s.slice(1).replace(/\D/g, "")}`);
  let digits = s.replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("8")) digits = digits.slice(1);
  const international = digits.startsWith("998") && digits.length > 9;
  return formatPhoneAsYouType(`+${international ? "" : "998"}${digits}`);
}

/**
 * Telefon maydonining onChange qiymati. O'chirish (backspace) — formatlanmaydi, aks holda bo'shliq qayta paydo bo'lib,
 * belgini o'chirib bo'lmaydi. Lekin to'liq raqam ustiga qisqaroq raqam joylansa ("90 123 45 67") — bu o'chirish emas, formatlanadi.
 */
export function phoneInputChange(raw: string, prev: string): string {
  const digits = (x: string) => x.replace(/\D/g, "");
  if (raw.length < prev.length && digits(prev).startsWith(digits(raw))) return raw;
  return phoneInputValue(raw);
}
