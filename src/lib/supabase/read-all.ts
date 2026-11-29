/**
 * PostgREST (Supabase) bir so'rovda ko'pi bilan 1000 qator beradi (`max_rows`) — `.limit(5000)` ham jimgina 1000 ta qaytaradi.
 * Ko'p qatorli hisobotlar sahifalab o'qiydi. `page(from, to)` har safar YANGI so'rov qaytarishi va tartibi barqaror
 * (masalan `.order("id")`) bo'lishi shart, aks holda sahifalar orasida qator tushib qolishi yoki takrorlanishi mumkin.
 */
export const PAGE_ROWS = 1000;

export type PageQuery<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Hammasini o'qish (`cap` gacha). `capped` — chegaraga yetdi (haqiqiy son undan ko'p bo'lishi mumkin). Xatoda — Error */
export async function readAll<T>(name: string, page: (from: number, to: number) => PageQuery<T>, cap: number): Promise<{ rows: T[]; capped: boolean }> {
  const rows: T[] = [];
  for (let from = 0; from < cap; from += PAGE_ROWS) {
    const { data, error } = await page(from, Math.min(from + PAGE_ROWS, cap) - 1);
    if (error) throw new Error(`${name}: ${error.message}`);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < Math.min(PAGE_ROWS, cap - from)) return { rows, capped: false };
  }
  return { rows, capped: true };
}
