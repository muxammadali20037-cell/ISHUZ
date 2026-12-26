/** /raqamlar sahifasi uchun sonlar (null — o'sha sonni o'qib bo'lmadi, ko'rsatilmaydi) */
export type OpenStats = {
  at: string;
  users: number | null;
  usersWeek: number | null;
  workers: number | null;
  vacancies: number | null;
  gov: number | null;
  masters: number | null;
  companies: number | null;
  applications: number | null;
  hired: number | null;
  reports: number | null;
  rejected: number | null;
  /** haftama-hafta yangi foydalanuvchilar, eskisidan yangisiga; oxirgisi — joriy (tugamagan) hafta */
  weekly: { from: string; count: number | null }[];
};

const TASHKENT_OFFSET_MS = 5 * 3_600_000;
const WEEK_MS = 7 * 86_400_000;

/** Oxirgi `n` hafta (Toshkent vaqti bilan dushanba 00:00 dan), eskisidan yangisiga; oxirgisi — joriy hafta */
export function weekStarts(now: Date, n: number): { from: string; to: string }[] {
  const local = new Date(now.getTime() + TASHKENT_OFFSET_MS);
  const dow = (local.getUTCDay() + 6) % 7; // dushanba = 0
  const mondayLocal = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - dow);
  const monday = mondayLocal - TASHKENT_OFFSET_MS;
  return Array.from({ length: n }, (_, i) => {
    const from = monday - (n - 1 - i) * WEEK_MS;
    return { from: new Date(from).toISOString(), to: new Date(from + WEEK_MS).toISOString() };
  });
}

/** Ustunli diagramma balandligi (0–100 %), eng kattasiga nisbatan; son yo'q — 0 */
export function barHeights(values: (number | null)[]): number[] {
  const max = Math.max(0, ...values.map((v) => v ?? 0));
  return values.map((v) => (max > 0 && v ? Math.max(4, Math.round((v / max) * 100)) : 0));
}

/** Diagramma ostidagi qisqa sana (Toshkent vaqti): "21.12" — tor ekranda ham sig'adi */
export function shortDay(iso: string): string {
  const d = new Date(new Date(iso).getTime() + TASHKENT_OFFSET_MS);
  return `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
