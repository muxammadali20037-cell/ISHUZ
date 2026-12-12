# Mavjud funksiyalar — 2026-12-12

"Ishlaydi" — prod'da bor va to'liq oqim sinalgan (CI E2E yoki qo'lda). "Kod bor" — yoqilmagan yoki tashqi ruxsat kutadi.

| Soha | Funksiya | Holat |
|---|---|---|
| Kirish | Telegram bot kodi, Mini App avtomatik kirish, telefon; admin — email + parol + 2FA | Ishlaydi |
| AI suhbat | `/chat`: ishchi/ish beruvchi niyatini aniqlash, kasb va hududni so'rash, haqiqiy e'lonlarni ko'rsatish, e'lon qoralamasi | Ishlaydi (7 kunda 647 qadam, 684 AI qidiruv) |
| Qidiruv | Kasb daraxti (2 042 tugun), hudud/tuman, maosh, jadval, tajribasiz, masofaviy; imlo xatosini tuzatish; moslik sababi | Ishlaydi |
| Ishchi | Profil, rezyume (PDF), e'lon (AI bilan), portfolio, ariza, saqlanganlar, "hali qidiryapsizmi?" eslatmasi | Ishlaydi (136 e'lon) |
| Ish beruvchi | Kompaniya, vakansiya (oddiy va AI), moderatsiya, arizalar bosqichlari, nomzodlar, takliflar, muddat eslatmasi | Ishlaydi (8 haqiqiy ega, hozir 3 tasida faol vakansiya) |
| Ustalar | `/ustalar`: usta e'lonlari, so'rovlar, sharhlar | Ishlaydi |
| Talabalar | `/students`: stajirovka, amaliyot, shogirdlik, tajribasiz, darsdan keyin | Kirish sahifasi bor; alohida profil/kabinet yo'q |
| Ishonch | Telefon maxfiyligi, shikoyat, AI moderatsiya + navbat, kompaniya tasdig'i, bloklash, xavfsizlik jurnali | Ishlaydi |
| Bildirishnoma | Ilovada va Telegram'da; mos ish chiqsa xabar; kanalga avtomatik e'lon | Ishlaydi |
| To'lov | Payme (sandbox + Payme sinovi o'tdi), hamyon, tariflar, chegirma, fiskal chek (Payme chiqaradi) | Kod bor — Payme prod'ga o'tkazishini kutyapti |
| To'lov | Click | Kod bor, merchant shartnomasi yo'q, fiskal chek yo'q |
| Pullik xizmatlar | Raqam ochish (5 000), vakansiya (30 000 / 10 kun), ishchi e'loni (5 000), ishchini ko'tarish (20 000), AI ogohlantirish (15 000) | Admin'da narx va yoqish tugmalari bor; hammasi **o'chiq** |
| Admin | Foydalanuvchilar, moderatsiya, shikoyatlar, tasdiqlash, to'lovlar va kunlik daromad, kasblar, hududlar, statistika, audit, sozlamalar | Ishlaydi |
| SEO | Sitemap, JobPosting, hudud/kasb sahifalari, IndexNow, Google Indexing API | Ishlaydi |
| Mobil | PWA, Android TWA | Play: yopiq test, 12 tester, 14 kundan 1-kun |
| Tarqatish | Telegram Mini App; ichida to'lov yashirin (Stars qoidasi) | Ishlaydi |
| Analitika | `analytics_events`, admin statistika | Ishlaydi; trafik manbasi — 2026-12-12 dan (PR #179, Admin → Statistika → «Trafik manbalari») |
