/**
 * Kunlik «Bugungi o'zgarishlar» hisoboti (ega, 2026-12-12: "har kuni kechki soat 9 da admin botiga nima o'zgartirgan
 * bo'lsak tashlab turish kerak"). Manba — docs/CHANGELOG.md (har bir o'zgarishga sanali sarlavha yoziladi:
 * "## 2026-12-12 — Sarlavha"). Sof funksiyalar: sana, ajratish, tanlash.
 */

/** Toshkent vaqti UTC+5, yozgi vaqt yo'q */
const TASHKENT_MS = 5 * 60 * 60 * 1000;

/** YYYY-MM-DD (Toshkent) */
export function tashkentDay(now: Date, shiftDays = 0): string {
  return new Date(now.getTime() + TASHKENT_MS + shiftDays * 86_400_000).toISOString().slice(0, 10);
}

/** Hisobot vaqti: Toshkent 21:00 dan keyin (pg_cron 16:00 UTC da chaqiradi; boshqa payt — faqat ?force=1) */
export function isDailyReportTime(now: Date): boolean {
  return new Date(now.getTime() + TASHKENT_MS).getUTCHours() >= 21;
}

export function dailyDedupeKey(profileId: string, day: string): string {
  return `daily_changes:${profileId}:${day}`;
}

export interface ChangelogEntry {
  day: string;
  title: string;
}

/** "## 2026-12-12 — Sarlavha" yoki "## 2026-11-28 · Sarlavha (`branch`)" → { day, title } (tartib — fayldagidek) */
export function changelogEntries(md: string): ChangelogEntry[] {
  const out: ChangelogEntry[] = [];
  for (const line of md.split("\n")) {
    const m = /^##\s+(\d{4}-\d{2}-\d{2})\s*[—·–-]\s*(.+?)\s*$/.exec(line);
    if (!m) continue;
    const title = m[2]!
      .replace(/\s*\(`[^`]*`(?:\s*,\s*`[^`]*`)*\)\s*$/, "") // oxiridagi (`branch`)
      .replace(/`/g, "")
      .trim();
    if (title) out.push({ day: m[1]!, title });
  }
  return out;
}

/**
 * Bugungi yozuvlar + kechagi hisobotdan keyin (21:00 dan keyin) qo'shilgan kechagi yozuvlar.
 * Kechagi hisobot bo'lmasa (birinchi kun) — faqat bugungilar: eski yozuvlar to'planib kelmaydi.
 */
export function pickDailyItems(entries: ChangelogEntry[], today: string, yesterday: string, yesterdaySent: string[] | null): string[] {
  const todays = entries.filter((e) => e.day === today).map((e) => e.title);
  const late = yesterdaySent ? entries.filter((e) => e.day === yesterday && !yesterdaySent.includes(e.title)).map((e) => e.title) : [];
  return [...new Set([...todays, ...late])];
}

/** Telegram xabari 4096 belgidan oshmasin: sarlavhalar soni va uzunligi cheklanadi */
export const MAX_ITEMS = 25;
export const MAX_TITLE = 160;

export function clampItems(items: string[]): { items: string[]; more: number } {
  const kept = items.slice(0, MAX_ITEMS).map((s) => (s.length > MAX_TITLE ? `${s.slice(0, MAX_TITLE - 1)}…` : s));
  return { items: kept, more: Math.max(0, items.length - MAX_ITEMS) };
}
