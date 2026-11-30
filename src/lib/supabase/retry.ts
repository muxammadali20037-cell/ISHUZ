/**
 * Postgres "canceling statement due to statement timeout" (57014) — odatda vaqtinchalik (bazada qisqa band bo'lish).
 * prod 2026-11-29: /jobs qidiruvi o'rtacha 7–100 ms, lekin ikki marta timeout bo'lib, foydalanuvchiga xato sahifasi chiqdi.
 * Shunday holatda so'rov bir marta qayta yuboriladi; boshqa xatolarda — yo'q.
 */
export const STATEMENT_TIMEOUT = "57014";

export async function retryOnStatementTimeout<T extends { error: { code?: string } | null }>(run: () => PromiseLike<T>): Promise<T> {
  const first = await run();
  if (first.error?.code !== STATEMENT_TIMEOUT) return first;
  return run();
}
