/**
 * Telefon raqamiga o'xshash yozuv — raqamlari "•" bilan almashtiriladi. O'zbekiston raqami: 9 ta raqam (90 123 45 67)
 * yoki 998 bilan 12 ta; "+" bilan boshlangan 10–13 raqam — boshqa davlat raqami. Sana va vaqt (2026-12-02 10:00),
 * maosh (5 000 000 – 7 000 000) tegilmaydi.
 */
const PHONE = /\+?\d[\d\s()-]{7,}\d/g;

export function maskPhones(text: string): string {
  return text.replace(PHONE, (m) => {
    const n = m.replace(/\D/g, "").length;
    const phone = n === 9 || n === 12 || (m.startsWith("+") && n >= 10 && n <= 13);
    return phone ? m.replace(/\d/g, "•") : m;
  });
}
