import type { SupabaseBrowserClient } from "./client";

/*
 * Supabase brauzer kliyenti (auth, realtime, storage — ~66 KB gzip, eng katta bo'lak) sahifa jonlanishidan (hydration) oldin
 * yuklanmasin (2026-12-23, tezlik): u faqat realtime obunada va fayl yuklashda kerak. Statik import bo'lsa, bildirishnomalar,
 * xabarlar va suhbat sahifalari shu bo'lakni kutib qolardi. Endi kod birinchi chaqiruvda yuklanadi va bitta nusxa qayta
 * ishlatiladi (client.ts dagi yagona kliyent).
 */
let pending: Promise<SupabaseBrowserClient> | null = null;

export function loadSupabase(): Promise<SupabaseBrowserClient> {
  if (!pending) {
    pending = import("./client").then((m) => m.createClient());
    // tarmoq uzilib yuklanmasa — keyingi chaqiruv qayta urinadi
    pending.catch(() => {
      pending = null;
    });
  }
  return pending;
}

/**
 * Bo'lakni oldindan, brauzer bo'shaganda yuklab qo'yish (masalan, Google bilan kirish tugmasi: bosilganda kutilmasin).
 * Sahifa jonlanishini kechiktirmaydi.
 */
export function preloadSupabase(): () => void {
  if (typeof window === "undefined") return () => {};
  const run = () => void loadSupabase().catch(() => undefined);
  if ("requestIdleCallback" in window) {
    const id = window.requestIdleCallback(run, { timeout: 3000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(run, 1500);
  return () => clearTimeout(id);
}

type Channel = ReturnType<SupabaseBrowserClient["channel"]>;

/**
 * Realtime obuna (useEffect ichida): kliyent yuklangach kanal ochiladi; effekt kliyent yuklanguncha tozalansa — kanal
 * ochilmaydi, keyin tozalansa — kanal yopiladi. Qaytgan funksiya — effektning tozalash funksiyasi.
 */
export function subscribeRealtime(setup: (supabase: SupabaseBrowserClient) => Channel): () => void {
  let stopped = false;
  let stop: (() => void) | undefined;
  loadSupabase().then(
    (supabase) => {
      if (stopped) return;
      const channel = setup(supabase);
      stop = () => void supabase.removeChannel(channel);
    },
    (e: unknown) => console.error("[realtime] client load failed", e instanceof Error ? e.message : e),
  );
  return () => {
    stopped = true;
    stop?.();
  };
}
