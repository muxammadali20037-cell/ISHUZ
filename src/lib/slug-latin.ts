/**
 * Manzil (slug) uchun kirill → lotin — bazadagi `public.slug_translit` bilan bir xil (0101). Manzillar faqat lotincha:
 * kirill manzil Google'da foiz-kodlangan uzun havola bo'lib ko'rinadi va Telegram'da sinadi.
 * ш/щ→sh, ч→ch, ё→yo, ю→yu, я→ya, ц→ts, ж→j, х→x, ў→o, ғ→g, қ→q, ҳ→h, ъ/ь — tushib qoladi; tutuq belgilari olib tashlanadi.
 */
const MULTI: Record<string, string> = { щ: "sh", ш: "sh", ч: "ch", ё: "yo", ю: "yu", я: "ya", ц: "ts", ж: "j" };
const SINGLE_FROM = "абвгдезийклмнопрстуфхыэўқғҳ";
const SINGLE_TO = "abvgdeziyklmnoprstufxieoqgh";

export function slugTranslit(input: string): string {
  return input
    .toLowerCase()
    .replace(/['‘’ʻʼ`´]/g, "")
    .replace(/[щшчёюяцж]/g, (c) => MULTI[c] ?? c)
    .replace(/[ъь]/g, "")
    .replace(/[абвгдезийклмнопрстуфхыэўқғҳ]/g, (c) => SINGLE_TO[SINGLE_FROM.indexOf(c)] ?? c);
}

/** "Ҳамшира керак!" → "hamshira-kerak" (faqat a-z, 0-9 va chiziqcha) */
export function slugifyLatin(input: string): string {
  return slugTranslit(input)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
