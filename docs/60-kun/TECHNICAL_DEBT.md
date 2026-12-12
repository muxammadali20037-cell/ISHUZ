# Texnik qarz — 2026-12-12

| # | Daraja | Qarz | Ta'siri | Reja |
|---|---|---|---|---|
| D1 | O'rta | Fon vazifalari (`dispatch_app_cron` → `/api/cron/tick`) bitta chaqiruvda ko'p ish qiladi: eng uzog'i 17,3 s, bir marta 60 s timeout | Shu paytlarda ochiq qidiruv 3 s dan oshib timeout bo'ladi (7 kunda ~10 marta) | 1-hafta: qaysi vazifa uzoq ekanini o'lchash, og'irlarini alohida jadvalga yoki kichik bo'laklarga |
| D2 | Past | 5 RLS siyosatida `auth.uid()` har qatorda (`profile_contacts`, `worker_profiles`, `company_members`, `employer_profiles`, `vacancies`) | Hozir sezilmaydi; 10 ming+ qatorda sekinlashadi | 2-hafta, bitta migratsiya |
| D3 | Past | 82 ta "bir nechta permissive siyosat", 29 indekssiz FK, 35 ishlatilmagan indeks | Hozirgi hajmda ta'sirsiz | 10× o'sishdan oldin |
| D4 | Past | 2 funksiyada `search_path` yo'q | Xavfsizlik gigiyenasi | D2 bilan birga |
| D5 | O'rta | Hujjatlar ko'p va eskirgan (`STATUS.md` — 2026-11-12, 50+ fayl) | Yangi odam yoki sessiya noto'g'ri holatdan boshlaydi | Joriy holat endi `docs/60-kun/` da; eskilarini arxivga ko'chirish — ega roziligi bilan |
| D6 | Past | Uzoq yashagan ochiq PR'lar (#5, #6, #18 — noyabr) | Chalkashlik | Ega ko'rib yopadi |
| D7 | O'rta | Click: fiskal chek yuborish yo'q | Click'ni yoqib bo'lmaydi | Click merchant shartnomasi kelgach |
| D8 | Past | Mahalliy kutubxonalar `package-lock` bilan mos kelmasa typecheck yiqiladi (`modern-screenshot`) | Faqat lokal muhit | `npm ci` — hujjatda bor |

Yopilgan (shu audit davomida tasdiqlandi): rasm modeli yopilgani sababli 400 xato — 2026-12-10 tuzatilgan, o'shandan beri xato yo'q.
