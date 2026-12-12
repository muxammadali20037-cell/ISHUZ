# Loyiha auditi — 60 kunlik missiya boshlanishi

Sana: **2026-12-12** (1-kun). Manba: `main` (`6ed037c`), prod baza ISHUZ-EU (Supabase, Frankfurt), Vercel prod, Play Console.
Har bir raqam shu kuni bazadan yoki konsoldan olingan. Taxmin bo'lsa — "taxmin" deb yozilgan.

Darajalar: **Kritik** — daromad yoki foydalanuvchini hozir to'xtatadi · **Yuqori** — 1–2 haftada hal qilinmasa zarar ·
**O'rta** — rejali · **Past** — vaqt bo'lganda.

## 1. Arxitektura (o'zgartirish shart emas)

| Qatlam | Nima | Holat |
|---|---|---|
| Frontend | Next.js 16.4.5 (App Router, RSC, Server Actions), React 19, TypeScript, Tailwind v4 | ~1 300 fayl `src/`, 127 sahifa |
| Backend | Server Actions + Route Handlers (`src/app/api/*`), mantiq — Postgres funksiyalarida (SECURITY DEFINER) | 106 migratsiya, hammasi prod'da (`APPLIED_UNTIL=106`) |
| Baza | Supabase Postgres, RLS, pg_cron (fon vazifalari) | 0 ERROR darajadagi xavfsizlik ogohlantirishi |
| AI | Anthropic (suhbat, e'lon), OpenAI Images (e'lon/kasb rasmi) | Rasm modeli 2026-12-10 da almashtirildi |
| Kirish | Telegram (bot kodi, Mini App initData), telefon; admin — email + parol + autentifikator | |
| To'lov | Payme Merchant API (sandbox va Payme sinovi o'tdi), Click SHOP API (kod bor, merchant yo'q) | `billing_enabled = false` |
| Tarqatish | Sayt (PWA), Telegram Mini App, Android TWA (Play — yopiq test) | |
| CI | Lint, typecheck, ~1 500 unit test, SQL+RLS testlari, Playwright E2E, sir skaneri, shifrlangan kunlik zaxira | `main` — yashil |

Xulosa: stek to'g'ri tanlangan, qayta yozish kerak emas. Muammo texnikada emas — bozorning bir tomoni bo'sh.

## 2. Bozor holati (eng muhim topilma)

| Ko'rsatkich | Qiymat |
|---|---|
| Profillar jami | 234 (birinchisi 2026-09-27) |
| Yangi profillar, 7 kun | **204** (kunlik eng ko'pi 53 — 2026-12-10) |
| Yangi profillar 7 kunda, rol bo'yicha | ishchi **86**, ish beruvchi **1** |
| Rollar jami | ishchi 101, ish beruvchi 10 |
| Ishchi profillari (e'lonlari) | 136 |
| **Faol vakansiyalar** | **6** |
| Vakansiyalar holati | faol 6 · muddati o'tgan 39 · qoralama 20 · yopilgan 5 · rad 1 |
| Vakansiya joylagan haqiqiy (admin bo'lmagan) egalar | 8 ta (30 kunda 7); **hozir faol vakansiyasi borlar — 3 ta** |
| Qolganlari | 3 egada faqat muddati o'tgan e'lonlar (27 ta), 1 egada faqat qoralama (9 ta, oktyabrdan) |
| 6 faol vakansiyaga talab | 504 ko'rish · 12 ariza · **182 telefon ochish** |
| Muddati o'tgan 27 ta (admin emas) | 27 tasiga ham eslatma ketgan — **birortasi uzaytirilmagan**; bitta egada 16 ta, u 2026-12-11 da yana qoralama ochgan |
| Arizalar | 27 (30 kunda 26) |
| Telefon ochish, 30 kun | 257: vakansiya raqami 233 (ishchilar), ishchi raqami **24** (ish beruvchilar) |
| Haqiqiy to'lovlar | 0 (6 ta sinov buyurtmasi) |

7 kunlik voronka (`analytics_events`): bosh sahifa 5 872 → e'lon boshlash 332 → ko'rib chiqish 212 → joylash 115;
ariza yuborish — **13**; "vakansiya joylash" bosish — **8**; AI qidiruv 684.

**Kritik — talab tomoni bo'sh.** Ishchilar kelyapti (haftasiga ~200), lekin ularga ish yo'q: 6 ta vakansiya. Ishchilar
qaytmaydi, ish beruvchi raqam ochish uchun to'lamaydi — chunki ish beruvchi yo'q. Daromad modeli (ish beruvchi ishchi raqamini
ochadi) bugungi oqim bilan oyiga ~24 ochish beradi: 10 000 so'mdan — **~240 000 so'm/oy** (hisob, taxmin emas: 24 × 10 000).

## 3. Texnik muammolar

| # | Daraja | Muammo | Dalil | Qaror |
|---|---|---|---|---|
| T1 | O'rta | Ish qidiruvi vaqti-vaqti bilan timeout (57014) | 7 kunda ~10 hodisa (`/chat`, `/`); `simple_search_vacancies` o'rtacha 24 ms, eng uzog'i 2,9 s; shu paytlarda `dispatch_app_cron` 17,3 s gacha, `/api/cron/tick` 60 s timeout (2026-12-10 05:55) | Fon vazifalarini bo'lish/cheklash, 7 kunlik rejada |
| T2 | Yopildi | Rasm yaratish 400 `invalid_value` | 7 kunda e'lon rasmlarining 15 % i xato; sabab — OpenAI eski modelni yopgan | 2026-12-10 tuzatilgan: o'shandan beri 36 e'lon + 31 kasb rasmi tayyor, xato yo'q |
| T3 | Past | 5 ta RLS siyosatida `auth.uid()` har qatorda qayta hisoblanadi | Supabase performance advisor (`auth_rls_initplan`) | `(select auth.uid())` — bitta migratsiya |
| T4 | Past | 29 FK indekssiz, 35 indeks ishlatilmagan | advisor (INFO) | Hozirgi hajmda ta'sirsiz; 10× o'sishdan oldin |
| T5 | O'rta | Ochiq PR'lar: #179 (trafik manbalari, 7 kun qolib ketgan, konflikt), #196 (kunlik hisobot) | GitHub | #179 — bugun yangilandi; #196 — o'z sessiyasida |
| T6 | Past | Eski PR'lar #5, #6, #18 (noyabr) va 50+ hujjat; `STATUS.md` 2026-11-12 dagi holatni ko'rsatadi | repo | Yopish ega qaroriga; holat endi `docs/60-kun/KPI_DASHBOARD.md` da |

## 4. Xavfsizlik (qisqa — batafsil `SECURITY_AUDIT.md`)

Kritik topilma yo'q. Advisor: 0 ERROR. 26 ta `admin_*` funksiyani tekshirdim: 25 tasini kirgan foydalanuvchi chaqira oladi va
hammasi ichida admin huquqini so'raydi; anonim birortasini chaqira olmaydi.

## 5. UX/dizayn

Ekranlar vizual audit qilinmagan (7 kunlik rejada). Ma'lumotdan ko'rinadigan muammolar:

- **Vakansiya qoralamalari**: 20 ta qoralama, 3 egada, joylanmagan — ish beruvchi oqimi qayerdadir uziladi (Yuqori).
- **Ariza juda kam**: haftasiga 13 ariza, 115 ishchi e'loni — ishchi uchun ko'rinadigan ish yo'q (bozor muammosi, UX emas).
- **Ish beruvchi kirishi**: "vakansiya joylash" haftasiga 8 marta bosilgan — bosh sahifa ishchiga qaratilgan.

## 6. Talabalar rejimi

`/students` bor: spetsifikatsiya §13 dagi uchta yo'nalish — **stajirovka, amaliyot, shogirdlik** — va "tajribasiz",
"darsdan keyin" filtrlari. Alohida onboarding, profil va kabinet yo'q (`PRODUCT_ROADMAP.md`, 4-bosqich).
