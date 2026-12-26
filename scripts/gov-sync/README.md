# Davlat bazalari → ISH TOPDIM (davlat vakansiyalari)

Manbalar (`gov_vacancies.source`, 0119):

| source | Sayt | Sahifa (kod shu yerda bajariladi) | Raqam |
|---|---|---|---|
| `mehnat` | ish.mehnat.uz — Milliy vakansiyalar bazasi | `https://ish.mehnat.uz/` | batafsil so'rovdan |
| `osonish` | osonish.uz — Bandlik vazirligi platformasi | `https://osonish.uz/` | ro'yxatdan (HR va qo'shimcha raqam) |

**vacancy.gov.uz (`davxizmat`) — manba emas (2026-12-26).** Uning foydalanish shartlarining 9.7-bandi saytdan ma'lumotni
dastur (skript, robot) bilan o'qish yoki yig'ishni taqiqlaydi; ega to'xtatishni so'radi. `fetcher.cjs` va `browser-bundle.mjs`
`davxizmat` bilan ishga tushmaydi; bazadagi 3 206 ta qator yopilgan (`active = false`, o'chirilmagan). Ko'rsatish kodi
(muddat, «Ariza berish») eski qatorlar uchun qoladi. Qaytarishdan oldin — portal bilan rasmiy kelishuv yoki ochiq API ruxsati.

Bu saytlar chet el IP'larini bloklaydi (Vercel `fra1` dan ulanib bo'lmaydi). Shuning uchun yangilash O'zbekistondagi
brauzerda — egasining kompyuteridagi Claude ilovasi brauzerida — manba saytining o'z sahifasi ichida bajariladi va natijani
Supabase RPC'lariga (`gov_import_*`, migratsiyalar 0116–0119) yuboradi. Bir xil vakansiya (STIR + lavozim + tuman) ikki
manbada bo'lsa, ikkinchisi qo'shilmaydi — tartib: mehnat, osonish.

## Har kungi yangilash

1. **Token.** `gov_import_tokens` da faqat sha256 xeshi saqlanadi. Token qiymati repoga, xabarlarga va loglarga
   yozilmaydi. Egasining brauzerida, `https://ishtopdim.uz` sahifasining `localStorage` ida, `ishtopdim_gov_import` kaliti
   ostida turadi (JSON: `supabaseUrl`, `anonKey`, `token`). Muddati tugasa (`gov_import_tokens.expires_at`), yangisi
   yaratiladi, eskisining muddati `now()` qilinadi.
2. **Kod:**
   ```sh
   GOV_CFG='<localStorage dagi JSON>' GOV_SOURCE=mehnat node scripts/gov-sync/browser-bundle.mjs > /tmp/gov-inject.js
   ```
3. **Bajarish.** Brauzerda manba sahifasi (jadvaldagi) ochiladi, `/tmp/gov-inject.js` matni sahifa kontekstida bajariladi.
   Kod darhol `"started"` qaytaradi. Holatni `window.__gov` dan kuzating: `state` `done` yoki `error` bo'lguncha. Tab old
   planda tursin, aks holda brauzer taymerlarni sekinlashtiradi.
4. **Tekshirish** (faqat sonlar):
   ```sql
   select count(*) filter (where active) as active,
          count(*) filter (where active and detail_at is null) as no_detail
   from gov_vacancies;
   select count(*) from gov_vacancy_phones;
   ```

## Nima yuboriladi va nima yuborilmaydi

- **Ro'yxat:** lavozim nomi, tashkilot, STIR, SOATO, maosh, stavka va sana.
- **Jismoniy shaxs** (14 raqamli JShShIR yoki 4–7 bilan boshlanadigan 9 raqamli STIR): ism ham, STIR ham yuborilmaydi (`p: 1`).
- **osonish.uz:** HR xodimining ismi va yaratuvchi ma'lumotlari yuborilmaydi; aloqa raqami — ha.
- **Batafsil:** vazifalar, talablar va shartlar, hamda ish beruvchi vakansiyaga yozgan aloqa raqami (`phones`, ko'pi bilan 3).
  Tashkilot reyestridagi raqam, email va rahbar ismi yuborilmaydi.
- **Raqamlar** yopiq `gov_vacancy_phones` jadvalida turadi. Saytda faqat «Bog'lanish» bosilganda ko'rinadi
  (`gov_vacancy_phones_public`).
