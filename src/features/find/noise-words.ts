import { normalizeText } from "@/features/search/understand";

/**
 * Uzun gapda kasb bo'la olmaydigan so'zlar (ega, 2026-12-09, skrinshot: ishchi o'zini tanishtirib yozgan — ism-familiya,
 * tug'ilgan sana, "Moskvada 10 yildan ortiq ishladim … somsa va tortlar pishirganman" — kasb nomzodlari 14 ta bilan
 * cheklangani uchun "somsa", "tort" umuman qidirilmagan, "tushunilmagan kasb" sifatida esa "пиширганман" ko'rsatilgan).
 *
 *  - fe'l shakllari: o'tgan zamon "-dim/-dik/-dingiz" (ishladim, pishirdim), "-ganman/-ganmiz/-gansiz" (pishirganman),
 *    hozirgi "-yapman/-yapmiz/-yapti", "-moqdaman/-moqdamiz". Kasb + kesim ("oshpazman", "enagaman", "sotuvchiman")
 *    bularga kirmaydi.
 *  - familiya: "-ova/-eva/-ovna/-evna/-ovich/-evich" (Karimova, Aliyevna). "-ov/-ev" ataylab yo'q: ruscha ko'plik
 *    ("поваров" — oshpazlar) shunday tugaydi.
 *
 * Kirill yozuv ham tekshiriladi (lotinga o'girib). Qisqa so'zlar (≤4 harf) — hech qachon shovqin deb olinmaydi.
 * Fe'l — har qanday so'rovda tashlanadi; familiya — faqat uzun gapda (intent.ts).
 */
const VERB = /(dim|dik|dingiz|ganman|ganmiz|gansiz|ganmisiz|yapman|yapmiz|yapsiz|yapti|moqdaman|moqdamiz|moqdasiz)$/;
const SURNAME = /(ova|eva|ovna|evna|ovich|evich)$/;

const clean = (word: string) => normalizeText(word).replace(/[^a-z']/g, "");

/** fe'l shakli — har qanday so'rovda kasb emas */
export function isVerbWord(word: string): boolean {
  const w = clean(word);
  return w.length > 4 && VERB.test(w);
}

/** familiyaga o'xshash — faqat uzun gapda tashlanadi (qisqa so'rov o'zgarmaydi) */
export function isSurnameWord(word: string): boolean {
  const w = clean(word);
  return w.length >= 6 && SURNAME.test(w);
}

export function isNoiseWord(word: string): boolean {
  return isVerbWord(word) || isSurnameWord(word);
}
