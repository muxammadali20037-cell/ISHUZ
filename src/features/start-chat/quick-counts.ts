/**
 * Bosh sahifadagi tezkor bo'limlar ("Kunlik ishlar", "Masofaviy", ...) uchun bazadagi sonlar (ega, 2026-11-30: bo'sh
 * bo'limga olib boradigan tugma ko'rsatilmasin — bosilsa "e'lon yo'q" chiqardi). Sof qoidalar: quick-counts.test.ts.
 *  · son ma'lum va 0 — tugma yashiriladi;
 *  · son ma'lum va > 0 — tugmada son ("Kunlik ishlar · 3");
 *  · son yo'q (sanalmaydigan bo'lim yoki sonlar o'qilmadi) — tugma avvalgidek, sonsiz (soxta raqam yo'q).
 */
export interface QuickCounts {
  /** barcha faol vakansiyalar */
  new?: number;
  daily?: number;
  remote?: number;
  /** ochiq ishchi e'lonlari */
  workers?: number;
  experienced?: number;
}

export interface QuickChip {
  hidden: boolean;
  count: number | null;
}

export function quickChip(counts: QuickCounts | null, key: string): QuickChip {
  const n = counts ? (counts as Record<string, number | undefined>)[key] : undefined;
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return { hidden: false, count: null };
  return n === 0 ? { hidden: true, count: 0 } : { hidden: false, count: Math.floor(n) };
}

/** 0066 bo'lim sonlaridan (vacancy_section_counts / worker_section_counts) — rejimga mos qismi */
export function quickCountsFrom(
  mode: "jobs" | "workers",
  jobs: { total: number; daily: number; remote: number } | null,
  workers: { total: number; experienced: number } | null,
): QuickCounts | null {
  if (mode === "jobs") return jobs ? { new: jobs.total, daily: jobs.daily, remote: jobs.remote } : null;
  return workers ? { workers: workers.total, experienced: workers.experienced } : null;
}
