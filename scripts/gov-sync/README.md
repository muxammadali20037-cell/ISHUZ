# ish.mehnat.uz → ISH TOPDIM (davlat vakansiyalari)

ish.mehnat.uz chet el IP'larini bloklaydi (Vercel `fra1` dan ulanib bo'lmaydi). Shuning uchun yangilash O'zbekistondagi
brauzerda — egasining kompyuteridagi Claude ilovasi brauzerida — ish.mehnat.uz sahifasi ichida bajariladi va natijani
Supabase RPC'lariga (`gov_import_*`, migratsiyalar 0116–0118) yuboradi.

## Har kungi yangilash

1. **Token.** `gov_import_tokens` da faqat sha256 xeshi saqlanadi. Token qiymati repoga, xabarlarga va loglarga
   yozilmaydi. Egasining brauzerida, `https://ishtopdim.uz` sahifasining `localStorage` ida, `ishtopdim_gov_import` kaliti
   ostida turadi (JSON: `supabaseUrl`, `anonKey`, `token`). Muddati tugasa (`gov_import_tokens.expires_at`), yangisi
   yaratiladi, eskisining muddati `now()` qilinadi.
2. **Kod:**
   ```sh
   GOV_CFG='<localStorage dagi JSON>' node scripts/gov-sync/browser-bundle.mjs > /tmp/gov-inject.js
   ```
3. **Bajarish.** Brauzerda `https://ish.mehnat.uz/` ochiladi, `/tmp/gov-inject.js` matni sahifa kontekstida bajariladi.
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
- **Yakka tartibdagi tadbirkor** (STIR o'rnida 14 raqamli JShShIR): ism ham, JShShIR ham yuborilmaydi (`p: 1`).
- **Batafsil:** vazifalar, talablar va shartlar, hamda ish beruvchi vakansiyaga yozgan aloqa raqami (`phones`, ko'pi bilan 3).
  Tashkilot reyestridagi raqam, email va rahbar ismi yuborilmaydi.
- **Raqamlar** yopiq `gov_vacancy_phones` jadvalida turadi. Saytda faqat «Bog'lanish» bosilganda ko'rinadi
  (`gov_vacancy_phones_public`).
