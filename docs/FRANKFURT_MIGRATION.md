# Bazani Frankfurtga ko'chirish (4-bosqich)

Sabab: ZRU-1125 (26.03.2026) bo'yicha shaxsiy ma'lumot chet elda faqat "yetarli himoya" ro'yxatidagi davlatda saqlanadi.
Hindiston (Supabase `ap-south-1`, Mumbay) ro'yxatda yo'q, Germaniya bor. Supabase loyihaning hududini joyida
o'zgartirmaydi — yangi loyiha ochib, ma'lumot va fayllar ko'chiriladi
([Supabase: Migrating within Supabase](https://supabase.com/docs/guides/platform/migrating-within-supabase)).

Hozirgi hajm (27.11.2026): baza 47 MB, 9 ta foydalanuvchi, 12 ta bucket va 110 ta fayl, 11 ta pg_cron vazifa, 2 ta vault siri.
Kichik — ko'chirishning o'zi bir necha daqiqa; sayt 30–60 daqiqa "texnik ishlar"da turadi.

## Holat — ko'chirish bajarildi (2026-11-30)

- Sayt ISHUZ-EU (`mbgynirgqejymcuqcudq`, Frankfurt) bilan ishlaydi. Eski loyiha (`oquqqubmicldvreeqgsg`, Mumbay) ega so'rovi
  bilan **pauzada**, o'chirilmagan. Rejaga ko'ra u 2 hafta turadi, keyin ega uni o'chiradi (§5).
- `region-migrate.yml` qo'lda o'chirilgan (disabled). Kunlik zaxiraning `SUPABASE_DB_URL` siri yangi loyihaga qaraydi.
  Shuning uchun workflow'da himoya bor: eski manzil eski ref'ga qaramasa yoki yangisi bilan bir xil bo'lsa, ish
  to'xtaydi.
- 2 kundan keyingi tekshiruv (2026-12-02):
  - Vercel'da 48 soatda jiddiy xato yo'q. Uchragan mayda xatolar: Google sozlamasini o'qishda 3 soniyalik kutish 4 marta
    tugagan (kesh), IndexNow tarmog'i, SMS provayderi sozlanmagan, kecha 15:43 da bitta so'rov vaqti tugagan.
  - pg_cron: 11 ta vazifaning hammasi ishlayapti, xato yo'q. `net._http_response` da oxirgi 6 soatda 360 ta javob bor,
    hammasi 200.
  - Zaxira: oxirgi muvaffaqiyatli nusxa 2026-12-01 09:55 UTC da olingan (1,8 MB, 132 jadval). GitHub jadvalni soatlab
    kechiktiryapti, buni `backup-freshness` kuzatadi.
  - Kirishlar: 48 soatda 5 ta kirish va 3 ta yangi foydalanuvchi.

## 1. Nima qayerda (tekshirildi)

| Qism | Ko'chirish usuli |
| --- | --- |
| Sxema (jadval, RLS, funksiya, storage siyosatlari, cron, bucket'lar) | `supabase/migrations/*.sql` tartib bilan — CI'dagi kabi; keyin `scripts/schema-fingerprint.sql` eski va yangini solishtiradi |
| Ma'lumot: `public` va `auth` (foydalanuvchilar, Google/Telegram bog'lanishlari) | `pg_dump --data-only` → `session_replication_role = replica` bilan yuklash (triggerlar ikki marta ishlamaydi) |
| Seanslar | ko'chirilmaydi — yangi loyihaning kaliti boshqa, hamma bir marta qayta kiradi |
| Fayllar (Storage) | `scripts/migrate/storage-copy.mjs` (service kalit bilan, qayta ishga tushirsa xavfsiz) |
| Saqlangan to'liq manzillar (`https://<eski-ref>.supabase.co/...`: e'lon rasmlari, kasb rasmlari, avatar, 1 ta sozlama — ~65 qator) | `scripts/migrate/post-restore.sql` almashtiradi |
| Vault sirlari (`ishuz_app_url`, `ishuz_cron_secret`) | yangi loyihada qaytadan yaratiladi (eski kalit bilan shifrlangani ochilmaydi) |
| Vercel kalitlari (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) | ega almashtiradi — eng oxirgi qadam |
| Google kirish | yangi loyihada Google provider yoqiladi; Google Cloud'da yangi callback qo'shiladi |
| Kunlik zaxira (`backup.yml`) | `SUPABASE_DB_URL` siri yangi loyihaga almashtiriladi |

Hammasi `.github/workflows/region-migrate.yml` da: qo'lda ishga tushadi, eski bazani faqat o'qiydi, yangi bazaga yozadi.

## 2. Ega tayyorlaydi (bir marta, ~20 daqiqa)

**Holat (2026-11-30):** ISHUZ-EU (`mbgynirgqejymcuqcudq`) bo'sh, `pg_cron`/`pg_net` yoqilgan; Auth URL'lar sozlangan;
Google Cloud'da yangi callback qo'shilgan; GitHub: `NEW_SUPABASE_DB_URL`, `NEW_SUPABASE_SERVICE_KEY`, `OLD_SUPABASE_SERVICE_KEY`,
o'zgaruvchilar `NEW_SUPABASE_URL`, `APP_URL`. **Sinov o'tdi (2026-11-30, run 46375998171):** sxema 1:1 (8 bo'lim, 349 funksiya),
123 jadval / 8727 qator 1:1, 113 fayl (12 bucket) 1:1. Qolgan: ISHUZ-EU'da Google provider (Client Secret — ega), yakuniy vaqt.

1. **Yangi loyiha.** supabase.com/dashboard → New project → nomi `ISHUZ-EU`, hudud **Central EU (Frankfurt)**,
   kuchli parol (parol menejerda saqlang). Bepul tarifda 2 ta loyiha mumkin — eski loyiha ko'chirishdan keyin ham bir
   muddat turadi.
2. **Kengaytmalar:** yangi loyiha → Database → Extensions → `pg_cron` va `pg_net` ni yoqing.
3. **GitHub sirlari** (repo → Settings → Secrets and variables → Actions). Qiymatlarni hech kimga yubormang, faqat shu yerga:
   - `NEW_SUPABASE_DB_URL` — yangi loyiha → Connect → **Session pooler** satri, `[YOUR-PASSWORD]` o'rniga parol;
   - `NEW_SUPABASE_SERVICE_KEY` — yangi loyiha → Settings → API Keys → `service_role` (yoki secret) kaliti;
   - `OLD_SUPABASE_SERVICE_KEY` — eski loyihaning shu kaliti (Vercel'dagi `SUPABASE_SERVICE_ROLE_KEY` bilan bir xil);
   - `CRON_SECRET` — **ixtiyoriy** (2026-11-30): berilmasa, ish eski bazaning vault'idagi `ishuz_cron_secret` ni oladi
     (pg_cron hozir aynan shu bilan saytga murojaat qiladi) — qiymat logga chiqmaydi;
   - **Variables** bo'limida: `NEW_SUPABASE_URL` = `https://<yangi-ref>.supabase.co`, `APP_URL` = `https://ishtopdim.uz`.
   `SUPABASE_DB_URL` (eski) zaxira uchun allaqachon bor.
4. **Auth sozlamalari** (yangi loyiha → Authentication):
   - URL Configuration: Site URL `https://ishtopdim.uz`, Redirect URLs `https://ishtopdim.uz/**` va `https://ishuz.vercel.app/**`;
   - Providers → Google: eski loyihadagi Client ID va Client Secret (docs/GOOGLE_LOGIN.md §3);
   - Google Cloud Console → o'sha OAuth client → Authorized redirect URIs ga qo'shing:
     `https://<yangi-ref>.supabase.co/auth/v1/callback` (eskisi ham ko'chirish tugaguncha qolsin).

## 3. Sinov (sayt ishlayveradi)

GitHub → Actions → **Region migration** → Run workflow: `mode = rehearse`, `confirm = <yangi-ref>`.
Natija (Summary): sxema bir xilmi, har jadvaldagi qatorlar soni (eski ↔ yangi), fayllar soni. Eski sayt shu payt ham
ishlaydi, shuning uchun tez o'zgaradigan jadvallarda (analitika, bildirishnomalar) kichik farq bo'lishi normal.
Xato chiqsa — tuzatib, qayta ishga tushiriladi: har safar yangi bazaning ma'lumoti eski bazadan qaytadan yoziladi.
Sinovda yangi bazaning cron vazifalari **o'chiq** qoladi (aks holda ular ham prod saytni `/api/cron/*` chaqirib, ishni ikki
baravar qiladi); `mode = final` ularni yoqadi. Sxema solishtirishda funksiya matnidagi izohlar, bo'sh qatorlar va CRLF
hisobga olinmaydi (prod'dagi ba'zi migratsiyalar SQL Editor orqali qo'llangan — kod bir xil).
Service kalitlardagi ortiqcha qator tashlanishi avtomatik olib tashlanadi; kalit noto'g'ri bo'lsa (anon, boshqa loyiha,
ikki qator matn) fayllar qadami aniq sabab bilan to'xtaydi.

Sinovdan keyin tekshiruv (Claude): yangi loyihaga ulangan preview-deploy (Vercel Preview muhiti kalitlari bilan) —
kirish (telefon/Telegram/Google), vakansiya, ishchi e'loni, rasm, admin panel.

## 4. Yakuniy ko'chirish (ega tanlagan vaqtda, kam odam bo'lgan payt — masalan 02:00–03:00 Toshkent)

1. Vercel → Settings → Environment Variables → `MAINTENANCE_MODE` = `1` (Production) → Redeploy.
   Sayt "Texnik ishlar olib borilmoqda" ko'rsatadi, bazaga hech narsa yozilmaydi; Telegram xabarlari keyin qayta keladi.
2. Actions → Region migration → `mode = final`. Sonlar 1:1 mos bo'lmasa ish xato bilan tugaydi — keyingi qadamga o'tilmaydi.
3. **Ega:** Vercel'da uchta kalitni yangi loyihanikiga almashtiring: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`; `MAINTENANCE_MODE` ni o'chiring. **Redeploy bosmang** — yangi deploy keyingi qadamda o'zi bo'ladi.
4. **Claude:** oldindan tayyor turgan `feat/frankfurt-cutover` PR'ini birlashtiradi. Ko'chirishdan bir kun oldin shu PR'da
   (CI — ~30 daqiqa — sayt texnik ishlarda turganda emas, oldindan yashil bo'lsin):
   - `messages/*/legal.json` → `updated` = ko'chirish kuni (4 tilda bir xil — `legal-sync.test.ts` tekshiradi);
   - `docs/GOOGLE_LOGIN.md` dagi callback manzili → yangi ref.

   Birlashtirish production deploy qiladi va hammasi bir vaqtda kuchga kiradi: yangi baza kalitlari, sayt funksiyalari
   `fra1` (Frankfurt) da, maxfiylik siyosatida «Serverlar Germaniyada (Frankfurt)». PR'da: `vercel.json` hududi, 4 tildagi
   maxfiylik siyosati, README va hujjatlar; test — `vercel.json` hududi va siyosatdagi shahar mos kelishi shart.
5. **Tekshiruv (Claude):** `/api/health` → `db.ok`, `release` = yangi commit; javob sarlavhasi `x-vercel-id` da `fra1`
   (Mumbaydagi `bom1` emas); bazaga so'rov vaqti (`db.ms`) kichik; sayt ochiladi, kirish (telefon/Telegram/Google),
   e'lonlar, rasmlar, admin, cron (`/api/cron/*`), xatolar yo'q.
6. **Ega:** GitHub sirida `SUPABASE_DB_URL` ni yangi loyihanikiga almashtiring (kunlik zaxira endi Frankfurt'dan).
7. **Claude:** eski loyihadagi cron vazifalarini o'chiradi (`cron.alter_job(..., active := false)`) — aks holda eski loyiha
   ham saytning `/api/cron/*` manzillarini chaqirib turadi (tick ikki baravar).

**Qaytarish (biror narsa ishlamasa):** Vercel kalitlarini eski qiymatlarga qaytarib, Claude `feat/frankfurt-cutover`
commit'ini qaytaradi (revert — hudud `bom1`, siyosatda yana Mumbay) → yangi deploy. Eski loyiha o'zgarmagan, sayt
avvalgidek ishlaydi (ko'chirish payti yozilgan narsa yo'q, chunki sayt texnik ishlarda edi). Eski loyihaning cron'i
o'chirilgan bo'lsa — qayta yoqiladi (`active := true`).

## 5. Keyin

- 2 hafta eski loyiha "pauza"da turadi (o'chirilmaydi), keyin ega o'chiradi.
- pd.gov.uz — Davlat reyestriga ro'yxatdan o'tkazish (operator — YaTT). Yig'iladigan ma'lumotlar ro'yxati: ism-familiya,
  telefon, email (ixtiyoriy, Google orqali), Telegram ID va foydalanuvchi nomi, profil rasmi (ixtiyoriy), tug'ilgan sana va
  jinsi (ixtiyoriy, ishchi e'loni uchun), hudud, kasb va tajriba, rezyume matni, ish beruvchi tashkiloti, arizalar va
  chat xabarlari, to'lovlar (summa, sana; karta ma'lumoti bizda saqlanmaydi — Payme/Click'da), qurilma va tashrif
  statistikasi (cookie). Saqlash joyi: Germaniya (Supabase, AWS eu-central-1); sayt — Vercel (AQSh, DPF).
- Maxfiylik siyosatidagi "ma'lumot qayerda saqlanadi" bandi yangilanadi (legal.json).
