/**
 * Kanal postlaridan saytga kelish (server va sahifalar uchun yengil modul — autopost.ts og'ir bog'liqliklarsiz).
 * Sayt havolasida manba belgisi: Telegram ichidagi brauzer referrer bermaydi, shuning uchun UTM.
 */
export const CHANNEL_UTM = "utm_source=telegram&utm_medium=kanal";

/**
 * Eski kanal postlaridagi «📝 E'lon berish» (/post/vacancy, /post/worker + kanal belgisi) — endi bosh sahifaga
 * (ega, 2026-12-14; autopost-format.ts CHANNEL_POST_HOME). Kanalda yuzlab post bor — tugmasini o'zgartirib bo'lmaydi,
 * sahifa qaytaradi. Faqat kanal belgisi bilan kelganda; saytdagi tugmalardan shakl avvalgidek ochiladi.
 */
export function channelEntryRedirect(params: Record<string, string | string[] | undefined>): string | null {
  return params.utm_source === "telegram" && params.utm_medium === "kanal" ? `/?${CHANNEL_UTM}` : null;
}
