# Daromad rejasi — 2026-12-12

Hamma raqamlar — **ssenariy**, prognoz emas. Haqiqiy daromad Admin → To'lovlar (kunlik hisobot) dan olinadi.

## Bugungi asos

- Haqiqiy to'lov: 0. Payme sinovdan o'tgan, prod'ga o'tishni kutyapti.
- Ish beruvchi → ishchi raqamini ochish: 30 kunda 24 (bepul).
- Haqiqiy ish beruvchilar (30 kunda vakansiya yaratgan, admin emas): 7; hozir faol vakansiyasi bor — 3.

## Ssenariylar (narx 10 000 so'm)

| | Kuniga ochish | Kuniga | 30 kunda |
|---|---:|---:|---:|
| Bugungi oqim (24/oy, hammasi to'lasa) | 0,8 | 8 000 | 240 000 |
| Boshlang'ich maqsad | 100 | 1 000 000 | 30 000 000 |
| Katta maqsad | 1 000 | 10 000 000 | 300 000 000 |

## 100 ochish/kun uchun nima kerak (taxminiy hisob)

Faraz (sinab ko'riladi): faol ish beruvchi kuniga o'rtacha 2 ta ishchi raqamini ochadi, ochganlarning 50 % i to'laydi.

- Kuniga 100 to'langan ochish → kuniga 200 ochish urinish → **kuniga ~100 faol ish beruvchi**.
- Har ish beruvchi oyiga ~8 kun faol bo'lsa → oyiga **~375 faol ish beruvchi**.
- Bugun — 7. Farq ~50 baravar.

Xulosa: 60 kun ichida 100 ochish/kun real emas. Realistik maqsad (`KPI_DASHBOARD.md`): **birinchi 20+ to'lovchi ish
beruvchi va 100+ tasdiqlangan pullik ochish** — 60 kunda. To'lov ~10-kundan boshlansa, bunga kuniga ~2 ta pullik ochish
yetadi (100 ÷ 50 kun).

## Daromad voronkasi (o'lchanadi)

ish beruvchi keldi → ro'yxatdan o'tdi → ishchilar ro'yxatini ko'rdi → "raqamni ochish" bosdi → to'lov boshlandi → to'landi →
qo'ng'iroq qildi (ishchidan "siz bilan bog'lanishdi" — `outcome_report`).

Trafik manbasi 2026-12-12 dan yoziladi (PR #179). Hali yozilmaydigan bosqichlar: "raqamni ochish" bosish va to'lov boshlanishi alohida hodisa sifatida
(to'lov yoqilganda tekshiriladi).

## Ishga tushirish tartibi

1. Payme prod'ga o'tkazadi → ega Payme kabinetida yangi kalit yaratib Vercel `PAYME_KEY` ga kiritadi.
2. `PAYME_TEST` olib tashlanadi, `BILLING_ENABLED=true`, redeploy.
3. Ega 5 000/10 000 so'mlik haqiqiy to'lov qiladi, chek va admin hisoboti tekshiriladi.
4. Admin → "To'lov" yoqiladi, faqat **raqam ochish pullik**. Vakansiya joylash bepul qoladi.
5. Birinchi 7 kun: har kuni to'lovlar, xatolar, ochish/ko'rish nisbati.
