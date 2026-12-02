import { latinToCyrillic } from "@/lib/i18n/translit";
import { normalizeText } from "@/features/search/understand";

/**
 * So'rovning ikkinchi yozuvdagi shakli: lotin → kirill ("psixolog" → "психолог"), kirill → lotin ("ошпаз" → "oshpaz").
 * Aralash yoki harfsiz matn — null. E'lonlar ikkala yozuvda yoziladi, matnli qidiruv esa yozuvni farqlaydi.
 */
export function otherScript(q: string): string | null {
  const text = q.trim();
  const cyr = /[Ѐ-ӿ]/.test(text);
  const lat = /[a-z]/i.test(text);
  if (cyr === lat) return null;
  const alt = (cyr ? normalizeText(text) : latinToCyrillic(text)).trim();
  return alt && alt.toLowerCase() !== text.toLowerCase() ? alt : null;
}
