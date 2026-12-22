# Kunlik hisobotlar

## 2026-12-12 — 1-kun

**Bosqich:** 1 (audit va asos).

**Bajarildi:**
- To'liq audit: kod, prod baza, Vercel xatolari, Supabase advisor, Play Console. Natijalar — `PROJECT_AUDIT.md`.
- PR #179 (trafik manbalari): main bilan konflikt ikki marta hal qilindi (CHANGELOG, `autopost.ts`), eskirgan test
  yangilandi, CI 5/5 yashil — **birlashtirildi** (`240b731`).
- `docs/60-kun/` — missiya talab qilgan asosiy hujjatlar, 1-kundagi haqiqiy raqamlar bilan.

**O'zgargan fayllar:** `docs/60-kun/*` (yangi); `feat/trafik-manbalari` tarmog'ida — `docs/CHANGELOG.md`,
`src/features/telegram-channel/autopost.ts`, `src/features/telegram-channel/autopost.test.ts`.

**Testlar:** `tsc --noEmit` — 0 xato; vitest — 1 488 o'tdi / 18 skip; eslint — 0 xato; CI (lint, unit, SQL/RLS, E2E, sirlar) — yashil.
KPI SQL prod'da ishga tushirildi, raqamlar hujjatdagi bilan mos.

**Topilgan muammolar:** talab tomoni bo'sh (6 faol vakansiya); muddati o'tgan 27 e'lon uzaytirilmagan; 20 qoralama;
fon vazifalari sabab qidiruv timeout'i; rasm xatosi — 2026-12-10 da tuzatilgani tasdiqlandi.

**Bloklovchilar:** Payme prod tasdig'i va yangi kalit; narx qarori; Play 1.0.1 uchun imzo kaliti egada.

**Biznesga ta'siri:** trafik manbasi ko'ringach, qaysi kanal haqiqiy ishchi va ish beruvchi olib kelishini bilamiz — reklama
puli shunga qarab sarflanadi.

**Kechki qism (ega: «soddalashtirish, odamlarni olib qolish»):**
- O'lchov: 4–10-dekabr kogortasi 182 kishi → keyingi kunlarda 21 (11,5 %), ertasiga 13 (7 %) qaytgan; ish qidiruvlarining 77 % i
  bo'sh, ularning 453 tasi mehmonniki (saqlanmagan); vakansiya: 20 boshlagan → 7 ko'rib chiqqan → 2 joylagan; yordamchida
  bitta gapdan keyin ham 15 savol.
- PR #199 birlashtirildi va prod'da tekshirildi: mehmonga «Xabar olish»; vakansiya savollariga `vacancy_step` o'lchovi.
- Ega qaroriga: kanal oynasi birinchi tashrifda natija ustidan chiqadi; vakansiya savollari (jins, yosh, grafik, soat) ixtiyoriy bo'lsinmi.

**Keyingi ustuvorliklar:** ish beruvchi jalb qilish materiallari va CRM; vakansiya egasini qaytarish; timeout.
