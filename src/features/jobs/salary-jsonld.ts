/**
 * schema.org JobPosting.baseSalary (Google Jobs).
 *
 * Search Console (2026-12-12): «Отсутствует поле "maxValue" (в baseSalary.value)» — "X so'mdan" vakansiyalarda faqat
 * minValue berilardi. Google'ning shakli: aniq summa → `value`, oraliq → `minValue` + `maxValue`.
 * - ikkalasi bor (farqli) → minValue + maxValue
 * - ikkalasi teng yoki faqat "…dan" → `value` (eng kam taklif qilingan summa — ko'paytirib ko'rsatmaydi)
 * - faqat "…gacha" → baseSalary yo'q: `value` qilsak haqiqiydan ko'p ko'rinishi mumkin, quyi chegara esa noma'lum
 */
export function jobPostingSalary(from: number | null, to: number | null, unitText: string) {
  if (from && to && from !== to) {
    return { "@type": "MonetaryAmount", currency: "UZS", value: { "@type": "QuantitativeValue", minValue: Math.min(from, to), maxValue: Math.max(from, to), unitText } };
  }
  if (from) return { "@type": "MonetaryAmount", currency: "UZS", value: { "@type": "QuantitativeValue", value: from, unitText } };
  return undefined;
}
