import { googleLoginAllowedIn } from "./google-profile";

/**
 * Android'dagi o'rnatilgan oynada (Instagram, Facebook va boshqa WebView) t.me havolasi ko'pincha Telegram'ni ochmaydi:
 * oyna t.me sahifasiga o'tib ketadi, kirish sahifasi (holatni so'rab turgan) yo'qoladi va bot «/start w_…»ni olmaydi
 * (ega, 2026-12-22: "Telegram orqali kirishsa kod kelmayapti"). U yerda Telegram ilovasi to'g'ridan-to'g'ri intent bilan
 * ochiladi (tg://resolve — o'sha start parametri bilan); ilova bo'lmasa — o'sha t.me havolasi. Boshqa joyda — o'zgarmaydi.
 */
export function telegramAppHref(tmeUrl: string, userAgent: string): string {
  if (!/Android/i.test(userAgent) || googleLoginAllowedIn(userAgent, false) || /Telegram/i.test(userAgent)) return tmeUrl;
  let url: URL;
  try {
    url = new URL(tmeUrl);
  } catch {
    return tmeUrl;
  }
  const domain = url.hostname === "t.me" ? url.pathname.replace(/^\/+/, "").split("/")[0] : "";
  if (!domain || !/^[A-Za-z0-9_]{3,64}$/.test(domain)) return tmeUrl;
  const query = new URLSearchParams({ domain });
  const start = url.searchParams.get("start");
  if (start !== null) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(start)) return tmeUrl;
    query.set("start", start);
  }
  return `intent://resolve?${query.toString()}#Intent;scheme=tg;S.browser_fallback_url=${encodeURIComponent(url.toString())};end`;
}
