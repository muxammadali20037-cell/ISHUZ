# Xavfsizlik auditi — 2026-12-12

Manba: Supabase security advisor (prod), `pg_proc` tekshiruvi, Vercel env ro'yxati (qiymatlar ochilmagan), repo.
Avvalgi to'liq hisobotlar: `docs/SECURITY_AUDIT.md`, `docs/THREAT_MODEL.md`, `docs/SECURITY_TEST_REPORT.md`.

## Natija: kritik va yuqori darajali ochiq muammo yo'q

| Daraja | Topilma | Tafsilot | Qaror |
|---|---|---|---|
| — | Advisor ERROR | 0 ta | — |
| O'rta | `SECURITY DEFINER` funksiyalar anonim (58) va kirgan foydalanuvchi (172) uchun ochiq | 26 ta `admin_*` funksiya tekshirildi: 25 tasini kirgan foydalanuvchi chaqira oladi, hammasi ichida `is_admin`/`has_admin_permission` ni tekshiradi; anonimga hammasi yopiq. Qolganlari — ommaviy qidiruv va o'z ma'lumotiga ishlaydigan funksiyalar | Har yangi funksiya uchun CI'dagi SQL/RLS testlari davom etadi; 30-kungacha qolgan funksiyalarni ham shu skript bilan ko'rib chiqish |
| Past | 2 funksiyada `search_path` belgilanmagan | `normalize_search_text`, `profession_relation` (oddiy, `SECURITY DEFINER` emas) | Keyingi migratsiyada `set search_path = public` |
| Past | 15 jadvalda RLS yoqilgan, siyosat yo'q | `login_codes`, `rate_limits`, `telegram_updates`, `contact_reveals`… — bu "hammaga yopiq" degani, faqat service role yozadi | Ataylab shunday, o'zgarmaydi |
| Past | Leaked password protection o'chiq | Faqat admin email kirishiga taalluqli (foydalanuvchilarda parol yo'q) | Supabase → Auth → yoqish (ega, 1 daqiqa) |
| Info | Payme production kaliti chatda yozilgan edi (2026-12-07) | Vercel'da hozir test kaliti | Prod'ga o'tishda **yangi kalit** yaratiladi, eski ishlatilmaydi |

## To'lov xavfsizligi (missiya §7)

- To'lov holati faqat serverda: Payme JSON-RPC Basic auth bilan, holat mantiqi SQL'da (`0019`, `0098`, `0102`, `0103`).
  Klient "to'landi" deb aytsa ham hech narsa ochilmaydi.
- Bir buyurtmani ikki provayder bir vaqtda ushlay olmaydi (`0098`), takroriy tranzaksiya rad etiladi (-31099, `0103`).
- Raqam ochish: `contact_unlocks` — `payment_id` bilan; pullik rejim yoqilmaguncha ochish bepul va `contact_reveals` ga yoziladi.
- Payme sandbox (2026-12-07) va Payme jamoasining o'z sinovi (2026-12-11) — hammasi o'tdi.

## Shaxsiy ma'lumot

- Telefon raqami faqat egasining ruxsati bilan ko'rinadi (bazada majburlangan, `0074`).
- Prod baza Frankfurtda. Saqlash qoidalari bo'yicha huquqiy savol bor — `RISK_REGISTER.md` R6.
