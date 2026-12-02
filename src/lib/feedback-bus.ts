/**
 * «Fikr» oynasi bilan ilovaning qolgan qismi orasidagi kichik ko'prik (brauzerda):
 *  - xato xabaridagi «Xabar berish» tugmasi oynani ochadi (xato matni bilan) — odam nima bo'lganini yozib o'tirmaydi;
 *  - oxirgi xatolar (xato xabarlari, server amali javob bermagani, skript xatolari) eslab qolinadi va fikr bilan birga
 *    adminga boradi — "tugma ishlamayapti" bo'lsa, sababi ko'rinadi.
 * Faqat shu sahifa ochiq turgan paytdagi xotira; hech qayerga o'zi yuborilmaydi.
 */

export interface FeedbackPreset {
  /** foydalanuvchiga ko'rsatilgan xato matni */
  error?: string;
}

type Opener = (preset: FeedbackPreset) => void;
let opener: Opener | null = null;

/** «Fikr» tilchasi sahifada bo'lsa, o'zini ro'yxatdan o'tkazadi (admin panel kabi joylarda — yo'q) */
export function registerFeedbackOpener(fn: Opener): () => void {
  opener = fn;
  return () => {
    if (opener === fn) opener = null;
  };
}

export function canOpenFeedback(): boolean {
  return opener !== null;
}

export function openFeedback(preset: FeedbackPreset = {}): void {
  opener?.(preset);
}

export type RecentErrorKind = "toast" | "action" | "js";
export interface RecentError {
  k: RecentErrorKind;
  /** matn (160 belgigacha) */
  m: string;
  /** qaysi sahifada */
  p: string;
  /** necha soniya oldin */
  s: number;
}

const MAX = 5;
const recent: { k: RecentErrorKind; m: string; p: string; at: number }[] = [];

export function noteError(k: RecentErrorKind, message: string): void {
  if (typeof window === "undefined") return;
  const m = String(message ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  if (!m) return;
  const now = Date.now();
  const last = recent[recent.length - 1];
  if (last && last.k === k && last.m === m && now - last.at < 3000) return;
  recent.push({ k, m, p: window.location.pathname.slice(0, 120), at: now });
  if (recent.length > MAX) recent.shift();
}

/** Oxirgi 15 daqiqadagi xatolar (eng yangisi oxirida) */
export function recentErrors(maxAgeMs = 15 * 60_000): RecentError[] {
  const now = Date.now();
  return recent.filter((e) => now - e.at <= maxAgeMs).map((e) => ({ k: e.k, m: e.m, p: e.p, s: Math.round((now - e.at) / 1000) }));
}

/** Faqat testlar uchun */
export function resetFeedbackBus(): void {
  recent.length = 0;
  opener = null;
}
