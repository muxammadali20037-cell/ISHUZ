/**
 * "Telefon raqam orqali kirish" manzili (8-ekran). 2026-12-01 (ega: kirish — bitta oyna): rol kirishdan oldin so'ralmaydi —
 * kerak bo'lsa kirgandan keyin ism bilan birga (/start/salom). `next` — kirgandan keyingi joy (oldindan tekshirilgan ichki yo'l),
 * `phone` — e'lon formasida yozilgan raqam (qayta yozdirilmaydi).
 */
export function phoneLoginHref({ next, phone }: { next: string; phone?: string | null }): string {
  const q = new URLSearchParams({ next });
  if (phone) q.set("phone", phone);
  return `/auth/telefon?${q.toString()}`;
}
