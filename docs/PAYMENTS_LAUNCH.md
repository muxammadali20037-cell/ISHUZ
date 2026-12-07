# To'lovni ishga tushirish (5-bosqich) — tekshiruv ro'yxati

Kod tayyor: Payme Merchant API (`/api/payments/payme`) va Click SHOP API (`/api/payments/click`), hamyon, tariflar,
birinchi to'lov chegirmasi, Android va Telegram ichida sotilmaydi (`usePurchaseLock`), admin'da kunlik daromad hisoboti.
Holat mantiqi SQL'da (`0019_billing.sql`), sinovlar: `supabase/tests/billing.test.sql` (Payme/Click holatlari),
`src/app/api/payments/payme/route.test.ts` (JSON-RPC, fiskal chek), `e2e/specs/payments.spec.ts`, `tariffs.spec.ts`.

## 1. Ega olib keladi

| Nima | Qayerdan | Vercel env |
| --- | --- | --- |
| Payme kassa ID | business.payme.uz → kassa | `PAYME_MERCHANT_ID` |
| Payme kaliti (test va asosiy) | kassa → Sozlamalar → Kalit | `PAYME_KEY` (+ testda `PAYME_TEST=1`) |
| Click service_id, merchant_id, secret_key | Click merchant kabineti | `CLICK_SERVICE_ID`, `CLICK_MERCHANT_ID`, `CLICK_SECRET_KEY` |
| IKPU (MXIK) kodi — 17 raqam | buxgalter, tasnif.soliq.uz | `PAYME_FISCAL_CODE` |
| Qadoq kodi (IKPU sahifasida) | buxgalter | `PAYME_FISCAL_PACKAGE_CODE` |
| QQS foizi (YaTT aylanma solig'ida — odatda 0) | buxgalter | `PAYME_FISCAL_VAT` |

Kalitlar faqat Vercel'ga (Production; sinov uchun Preview) — chatga yuborilmaydi.

## 2. Kabinetlarda manzillar

- Payme kassa → Endpoint URL: `https://<domen>/api/payments/payme`
- Click → Prepare URL va Complete URL: ikkalasi ham `https://<domen>/api/payments/click`

## 3. Fiskal chek

- **Payme:** `PAYME_FISCAL_CODE` va `PAYME_FISCAL_PACKAGE_CODE` qo'yilsa, CheckPerformTransaction javobida `detail` ketadi:
  bitta xizmat qatori (masalan «Ish topdim: vakansiya e'lonini joylash (Tezkor)»), narx tiyinda, soni 1, IKPU, qadoq
  kodi, QQS. Payme chekni ro'yxatdan o'tkazgach `SetFiscalData` yuboradi — chek `payment_receipts` jadvaliga (0095)
  saqlanadi: foydalanuvchi «To'lovlarim»da «Chekni ko'rish» (ofd.soliq.uz), admin «To'lovlar»da havola yoki «Chek xatosi»
  (OFD ro'yxatdan o'tkazmagan — sababi ustiga olib borilganda). Havola faqat soliq.uz dagi https bo'lsa saqlanadi.
  Saqlab bo'lmasa — Payme'ga xato qaytadi va u keyinroq qayta yuboradi.
  Kod noto'g'ri formatda bo'lsa (17 raqam emas) — detail yuborilmaydi, to'lov ishlayveradi.
- **Click:** fiskal ma'lumot alohida API orqali yuboriladi — kalitlar va quyidagi javoblar kelgach qo'shiladi.
  Hozircha Click'ni faqat chek masalasi hal bo'lgach yoqing (Payme o'zi chek chiqaradi — birinchi navbatda Payme).

  **Click fiskal chek — o'rganilgan tartib (docs.click.uz, 2026-11-29):**
  - So'rov: `POST https://api.click.uz/v2/merchant/payment/ofd_data/submit_items`, sarlavha
    `Auth: merchant_user_id:sha1(timestamp + secret_key):timestamp` (timestamp — soniyalarda, 10 raqam).
  - Tana: `service_id`, `payment_id` (Click'dagi to'lov ID — Complete so'rovidagi `click_paydoc_id`), `items[]`:
    `Name` (63 belgigacha), `SPIC` (IKPU, 17 raqam), `Units`, `PackageCode`, `Price` va `VAT` — tiyinda, `Amount`,
    `VATPercent`, `CommissionInfo` (sotuvchining `TIN` yoki `PINFL`); to'lov turi: `received_card` / `received_ecash` /
    `received_cash` (tiyin). Javob: `error_code`, `error_note`.
  - Bizga kerak bo'ladi: (1) `click_paydoc_id` ni Complete paytida saqlash — kichik migratsiya; (2) Vercel'da
    `CLICK_MERCHANT_USER_ID`; (3) YaTT STIR yoki JShShIR (`CommissionInfo`); (4) IKPU va qadoq kodi (Payme bilan bir xil).
  - **Click menejeridan so'rash kerak:** onlayn karta/hamyon to'lovi uchun `received_card` yoki `received_ecash`
    to'ldiriladimi; chek havolasini (ofd.soliq.uz) qaysi so'rov bilan olamiz (hujjatda «Retrieving fiscal data» yo'li
    ko'rsatilmagan); test (sandbox) rejimi bormi.
- Hamyonni to'ldirish chekda «xizmatlar uchun oldindan to'lov» bo'lib chiqadi — buxgalter bilan tasdiqlang.

## 4. Sinov (Preview muhitida, `PAYME_TEST=1` va test kaliti bilan)

test.paycom.uz → kassa sinovi. Biz tekshirgan holatlar (SQL va route testlarida bor):
noto'g'ri kalit (-32504), noma'lum buyurtma (-31050), noto'g'ri summa (-31001), CheckPerform (allow + detail),
Create (takroriy — o'sha natija; band buyurtmaga ikkinchi tranzaksiya — -31099, sandbox -31099…-31050 ni talab qiladi, 0103), Perform (takroriy — o'sha natija;
12 soatdan eski — -31008), Cancel (to'lanmagan — -1, takroriy — o'sha; bajarilgan hamyon to'ldirish — -2, pul hamyondan qaytariladi; pul ishlatilgan yoki boshqa xizmat — -31007), CheckTransaction
(sabab va vaqtlar), GetStatement, noma'lum tranzaksiya (-31003), SetFiscalData.
Click: imzo xato (-1), summa (-2, "50000.00" ham mos), noma'lum buyurtma (-5), begona tranzaksiya (-6),
takroriy Complete (-4), Payme'da ochiq tranzaksiyasi bor buyurtma (-9, 0098 — Payme tranzaksiyasi buzilmaydi). Click xatosi bilan kelgan Complete (masalan mablag' yetmasa) buyurtmani bekor qiladi (-9) —
SQL'da bor, sandbox'da tekshiriladi.

**Qaytarish (0102):** Payme bajarilgan **hamyon to'ldirish**ni bekor qilsa — tushgan summa (to'ldirish + bonus) hamyondan
qaytarib olinadi, holat -2 (sandbox shu stsenariyni talab qiladi — sinov buyurtmalari hamyon to'ldirish bo'lsin).
Hamyondagi pul ishlatilgan bo'lsa yoki boshqa xizmat (e'lon, TOP, raqam ochish) — -31007 (xizmat berilgan, Payme
protokoliga mos). Bunday hollarda pul qaytarish — Payme/Click kabinetidan va admin'da qo'lda.

## 5. Yoqish (ega ruxsati bilan)

1. Vercel Production: Payme (va tayyor bo'lsa Click) kalitlari, fiskal kodlar, `BILLING_ENABLED=true` → Redeploy.
2. Narx modeli — **ega qarori (2026-11-28)**: ish beruvchi to'laydi, ishchi bepul.
   - vakansiya joylash — pullik: `listings_paid = true` (Oddiy 30 000 so'm / 10 kun);
   - ish beruvchining **birinchi vakansiyasi bepul**: `listing_free_trial = true`;
   - ishchi raqamini ochish — pullik: `contact_unlock_paid = true` (5 000 so'm);
   - TOP (Tezkor 49 000, Maksimal 99 000) — ixtiyoriy, xohlagan ish beruvchi oladi;
   - ishchi (ish izlovchi) e'loni — **bepul**: `worker_listings_paid = false` (0094, sukut);
   - birinchi to'lovga 50% chegirma — 2027-yil 1-yanvargacha (ega: "1-yanvarda tugasin").
   Admin → Tezkor boshqaruv: «To'lov» (`billing_enabled`), «Vakansiya joylash pullik», «Raqam ochish pullik».
3. Ega bitta haqiqiy TOP xaridi qiladi: e'lon TOP'da, Admin → To'lovlar hisobotida ko'rinadi, Payme'da chek bor.
4. Birinchi hafta: Admin → To'lovlar har kuni; `get_runtime_errors` (Vercel) — `[payme]` / `[click]` xatolari.
