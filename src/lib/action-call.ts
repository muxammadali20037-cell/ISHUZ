import type { ActionResult } from "@/features/auth/actions";
import { noteError } from "@/lib/feedback-bus";

/**
 * Server action'ni brauzerdan xavfsiz chaqirish (C7): tarmoq uzilsa yoki server javob bermasa, amal tashlagan istisno
 * butun sahifani xato ekraniga aylantirmaydi va tugma "kutilmoqda"da qolib ketmaydi — oddiy natija qaytadi:
 *  · "offline" — brauzer internet yo'qligini biladi;
 *  · "network" — so'rov yetib bormadi yoki javob uzildi;
 *  · "timeout" — javob `timeoutMs` ichida kelmadi. Bu "server saqlamadi" degani EMAS: chaqiruvchi amal idempotent
 *    bo'lishi (clientRef / upsert) va foydalanuvchiga "saqlangan bo'lishi mumkin — qayta bosing" deyilishi kerak.
 */
export async function callAction<T>(run: () => Promise<ActionResult<T>>, timeoutMs = 30_000): Promise<ActionResult<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const res = await Promise.race([
      run(),
      new Promise<ActionResult<T>>((resolve) => {
        timer = setTimeout(() => resolve({ ok: false, error: "timeout" }), timeoutMs);
      }),
    ]);
    // serverdagi kutilmagan xato / javob kelmadi — «Fikr» bilan adminga boradi (foydalanuvchi xatolari emas)
    if (!res.ok && (res.error === "timeout" || res.error === "generic")) noteError("action", res.error);
    return res;
  } catch (e) {
    const code = typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "network";
    noteError("action", `${code}${e instanceof Error && e.message ? `: ${e.message}` : ""}`);
    return { ok: false, error: code };
  } finally {
    clearTimeout(timer);
  }
}
