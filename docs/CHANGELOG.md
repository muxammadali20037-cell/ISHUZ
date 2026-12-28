# O'zgarishlar jurnali

## 2026-12-28 — E'lon joylashda «Orqaga» va xato yozilgan kasbni tushunish

Ega: «e'lon joylayapti — orqaga qaytish bo'lsin, xato belgilab qo'ysa tahrirlashi uchun; injinerman dedim, enginerman dedim —
tushunmadi; ko'p odam kasb aniq yozilishini bilmaydi».

- **«Orqaga»** (chatdagi ishchi e'loni): har savolda va tayyor kartada — oldingi savol o'sha paytdagi e'lon bilan qayta ochiladi
  (keyingi javoblar bekor), kartadagi «Qo'shimcha» savolidan — kartaga. Birinchi savolda yo'q. Qadamlar zanjiri har xabarda
  (`back`), suhbat tarixidan taxmin qilinmaydi — orqaga qaytilgandan keyin ham to'g'ri (`postBackFor`, `postBackTarget`).
- **«Muhandis» oilasi** (menejer kabi): muhandis, injener, «инженер», xato shakllari (injiner, inzhener, ingener, enginer,
  engineer) — bitta so'z. Faqat «muhandisman» — «Aynan qanday muhandissiz?» (avval QA muhandis taxmin qilinardi), qaysi
  muhandisligi aytilsa ("qurilish injineriman") — o'sha. Qidiruvda ham.
- **AI zaxira**: lug'at va imlo tuzatish topmagan kasb — qidiruvdagi AI tahlili (kesh, soatlik limit, kunlik byudjet) so'zni
  oddiy kasb nomiga keltiradi, eng yaqin 6 kasb tugma bo'lib taklif qilinadi (o'zi tanlanmaydi). AI ishlamasa — avvalgidek.

## 2026-12-28 — Saytda «Ilovani yuklab olish» (Google Play) tugmasi

Ega: «ilovani yuklash tugmasini ham qo'shish kerak» — saytga. Ilova Play Market'da: «Ish topdim: vakansiya va usta» (`uz.ishtopdim.app`).

- `PlayStoreButton`: kompyuterdagi yon menyuda (ijtimoiy tarmoqlar ustida), telefonda Profil sahifasida (asosiy menyudan keyin),
  saytning pastki qismida (mehmonlar). Google Play ilovasining o'zida (cookie `ib_app=android`) va iPhone/iPad'da ko'rinmaydi.
- Havola `referrer=utm_source=ishtopdim.uz&utm_medium=site_button` bilan (Play Console'da manba). Bosish — `app_install` hodisasi.
- Google Play nishoni/logotipi chizilmagan — oddiy tugma, matnda «Google Play».

## 2026-12-26 — Davlat vakansiyalari: so'z bilan qidiruv tezroq (0122)

Prod loglarida bugun `/davlat-vakansiyalar` qidiruvi 4 marta vaqt chegarasiga (57014) yetgan — import tashqarisida ham.
Sabab: qidiruv uch ustunda (lotin / asl / rus nomi), indeks faqat lotinda — har so'rovda butun jadval (22 ming qator) ikki marta
o'qilardi (prod: ~160 ms x 2, yuklama paytida 3 s gacha).

- `0122_gov_search_trgm.sql`: `lower(title)` va `lower(coalesce(title_ru, ''))` uchun trigram indekslar (faqat faol qatorlar).
  Reja — BitmapOr (lokal 22,5 ming qatorda 22 ms → 9 ms). Funksiya va natijalar o'zgarmaydi.
- `0123_gov_search_definer.sql`: 0122 dan keyin ham prod'da 57014 chiqdi — indekslar anon so'rovlarida ishlatilmas ekan: jadvalda RLS
  (`active`), LIKE va lower() esa leakproof emas, Postgres ularni RLS shartidan oldin indeksda tekshirmaydi (postgres sifatidagi EXPLAIN
  buni ko'rsatmagan). `search_gov_vacancies` endi SECURITY DEFINER: faqat faol qatorlar va ommaviy ustunlar, matn faqat USING bilan.
  Matnsiz ro'yxat uchun saralash indeksi (`idx_gov_vacancies_list`). Lokal, anon: qidiruv Seq Scan 26 ms → BitmapOr 10 ms; ro'yxat sahifasi 0,03 ms.

## 2026-12-26 — vacancy.gov.uz endi manba emas

Ega vacancy.gov.uz foydalanish shartlarini yubordi («oldini ol, tuzat»): 9.7-band saytdan ma'lumotni dastur (skript, robot) bilan
o'qish yoki yig'ishni taqiqlaydi — bizning kechki import aynan shunday edi.

- Prod: `davxizmat` dan olingan 3 206 ta vakansiya yopildi (`active = false`, o'chirilmagan).
- Kechki rejalashtirilgan vazifa — faqat ish.mehnat.uz va osonish.uz (vacancy.gov.uz'ni ochmaslik aniq yozilgan).
- `fetcher.cjs`, `browser-bundle.mjs`: `davxizmat` bilan ishga tushmaydi (vacancy.gov.uz API kodi olib tashlandi); testlar.
- Sarlavhalardagi manbalar ro'yxati (`GOV_SOURCE_HOSTS`) — «ish.mehnat.uz, osonish.uz». Eski qatorlarni ko'rsatish kodi qoladi.

## 2026-12-26 — Yon menyuda ikkita «Yordam» o'rniga «Qo'llanma» va «Yordam»

Kompyuterdagi yon menyuda bir xil nom va belgili ikkita «Yordam» bor edi: biri /help (ilovadan foydalanish qo'llanmasi),
ikkinchisi — qo'llab-quvvatlash raqami, Telegram kanal va taklif/shikoyat oynasi (ega, 2026-12-24: «bossa mening nomerim chiqsin»).

- /help havolasi endi «Qo'llanma» (kitob belgisi) — yon menyuda va Profil sahifasida; izohi «Ilovadan qanday foydalanish».
- «Yordam» (raqam oynasi) — o'zgarmaydi.

## 2026-12-26 — Pastki o'ngdagi dumaloq tugma — Telegram kanal

Ega: «o'ng tomon pastdagi shikoyat-taklif tugmasi o'rniga telegram ikonkasi tursin, bossa telegram kanalga olib borsin».

- `FeedbackFab`: tugma Telegram rangida, samolyotcha belgisi bilan; bosilsa — rasmiy kanal (SOCIAL_TELEGRAM_URL; Telegram ichida —
  Telegram'ning o'zida). Joyi, surish, yashirinish — avvalgidek. Kanal havolasi sozlanmagan bo'lsa — avvalgidek taklif/shikoyat.
- Taklif va shikoyat — «Yordam» menyusida (yuqoridagi doira belgisi) va xato xabaridagi «Xabar berish» orqali qoladi.
## 2026-12-26 — Ishonch: ishchilarga kunlik mos ishlar, firibgarlikdan himoya, ochiq raqamlar

Ega: «odamlar ishonishi, ko'plab yaxshiliklar qilish uchun o'z hissamizni qo'shishimiz uchun nima bo'lsa qil»; tanlovi —
«Ishchilarga mos ish yuborish», «Firibgarlikdan himoya», «Ochiq raqamlar».

- **Kunlik xabar ishchiga** (0121, `run_worker_job_digest`, pg_cron har kuni 09:20 Toshkent): ochiq ishchi e'loni egasiga kasbi
  (kasbi tanlanmagan bo'lsa — sohasi) va viloyati bo'yicha YANGI vakansiyalar — saytdagi va davlat bazasidagi (ish.mehnat.uz,
  faqat oxirgi 7 kunda e'lon qilingani). Kuniga ko'pi bilan bitta xabar, yangi e'lon bo'lmasa — xabar yo'q, to'xtatilgan yoki
  moderatsiyadan o'tmagan e'lonlarga — yo'q. Matnda «Ish topsangiz, e'loningizni to'xtatib qo'ying» (4 tilda). Bu 2026-11-22 da
  o'chirilgan foizli «moslik» xabarlari EMAS. Bugungi bazada 44 kishiga boradi (odatda 1–4 ta vakansiya).
  **Ega prod'da `supabase/prod/pending.sql` ni qo'llashi kerak.**
- **Firibgarlikdan eslatma** vakansiya sahifasida (aloqa kartasidan keyin) va davlat vakansiyasi sahifasida: oldindan pul
  to'lamang; karta raqami, CVV va SMS kodni aytmang; shikoyat tugmasi va «Firibgar e'lonni qanday tanish mumkin» maqolasi.
  Egasi o'z e'lonida ko'rmaydi.
- **Moderatsiya qoidasi `scam_card_code`** (review — admin ko'rmaguncha chiqmaydi): karta raqami/muddatini, CVV'ni yoki SMS
  kodni so'rash (o'zbek lotin/kirill, rus, ingliz). «Oylik kartaga o'tkaziladi», «toza kod yozish» — tushmaydi.
- **Ochiq raqamlar** — `/raqamlar`: foydalanuvchilar (shu hafta qo'shilganlar), ochiq ishchi e'lonlari, saytdagi va davlat
  bazasidagi vakansiyalar, usta e'lonlari, arizalar, ishga olinganlar, tasdiqlangan ish beruvchilar, rad etilgan e'lonlar,
  shikoyatlar va haftalik o'sish diagrammasi. Bazadan to'g'ridan-to'g'ri, soatiga bir; o'qilmagan son ko'rsatilmaydi.
  «Biz haqimizda», footer va sitemap'dan havola.
## 2026-12-26 — Davlat vakansiyalari: birinchi import va kunlik yangilash barqarorligi

- Birinchi import (egasining brauzeri orqali): osonish.uz — 11 830 ta (raqam bilan 11 827), vacancy.gov.uz — 3 206 ta faol
  tanlov; jami faol — 22 473 ta. Yakunlash anon vaqt chegarasidan o'tgani uchun o'rinlar soni, yopish va kasb moslash
  server tomonda bajarildi.
- `0120_gov_finish_map_limit`: yakunlashda kasb moslash bir chaqiruvda 2000 ta yangi nom (qolgani keyingi o'tishda).
- Olib keluvchi: `GOV_SOURCE` endi kodga tushadi (`configFromEnv`); bo'laklar kichikroq (100 / 250); 57014 da 3 martagacha qayta.

## 2026-12-26 — Davlat vakansiyalari: osonish.uz va vacancy.gov.uz ham

Ega: «shqa bir davlat vakansiyalardan saytlaridan bosh ish orinlarini tortsa boladimi — hammasini korib chiq», keyin «boshla tort
hammasini». Ko'rib chiqildi: osonish.uz (~12 150 ta, ish.mehnat.uz bilan ~12% takror, raqam ochiq), vacancy.gov.uz (~4 980 ta
tanlov, ~29% takror). pedagog.uzedu.uz — kirish talab qiladi; xorijda ish platformasi ochilmadi; gov.uz idora sahifalari tarqoq.

- **Baza** (`0119_gov_multi_source`): `gov_vacancies.source` — mehnat / osonish / davxizmat; import RPC'lari `p_source` oladi
  (standart — mehnat); yakunlash faqat o'z manbasini yopadi; ikki manbadagi bir xil vakansiya qo'shilmaydi; vacancy.gov.uz
  hududi nom bo'yicha moslanadi; muddati o'tgan tanlov yopiladi; aqlga sig'maydigan maosh ko'rsatilmaydi.
- **Maxfiylik:** 4–7 bilan boshlanadigan 9 raqamli shaxsiy STIR'li ish beruvchilar (ish.mehnat.uz'da 145 ta faol) — ismi
  ko'rsatilardi; endi «Yakka tartibdagi tadbirkor», ismi va STIR'i bazadan o'chirildi.
- **Olib keluvchi:** `GOV_SOURCE=osonish|davxizmat` — ro'yxatning o'zidan matn va raqam (osonish), muddat (vacancy.gov.uz).
- **Sayt:** kartada o'z manbasi; vacancy.gov.uz — «Ariza berish» (portalga), sahifada ariza muddati va tanlov izohi;
  sarlavhalar «Davlat bazalarida…»; bosh sahifa kartochkasi — «Davlat bazasidagi ishlar» (xususiy firmalar ham bor).
## 2026-12-26 — Google qidiruvi: xizmatlar sahifalari va kirill versiya

Ega: «nima deb qidirsayam bizni sayt chiqsin». Search Console (28 kun): 98 klik, 898 ko'rsatish, o'rtacha o'rin 9,5;
205 sahifa indekslangan. Ko'rsatishlarning asosiy qismi — «kunlik ish», «yarim kunlik ish», «toshkentda ish» va ularning
kirill shakli («кунлик иш», «менга иш керак», «кунлик иш тошкентда»). Xizmatlar Google'da deyarli yo'q edi: sitemap'da
faqat `/ustalar`, xizmat sahifasining sarlavhasi «Santexnik · Xizmatlar», tavsif yo'q.

- **Sitemap**: 17 ta xizmat bo'limi (`/ustalar/bolim/…`) va 31 ta xizmat turi (`/ustalar/qidiruv?k=plumber` — santexnik,
  elektrik, konditsioner ustasi, repetitor…) qo'shildi; har bir manzilda kirill versiya ham (`hreflang="uz-Cyrl"`, `?lang=oz`,
  `sitemapLanguages` — src/lib/seo.ts).
- **Xizmat turi sahifasi** (faqat tur tanlangan, filtrsiz): «Santexnik — usta toping yoki xizmatingizni joylang» sarlavhasi,
  tavsif, canonical va til versiyalari, sarlavha ostida qisqa tushuntirish (`masters.seo.*`, 4 tilda). Hudud, narx va boshqa
  filtrli variantlar avvalgidek noindex.
- **Bo'lim sahifasi**: «Uy va maishiy xizmatlar: usta toping yoki xizmatingizni joylang» sarlavhasi va tavsif.
- Aniq xizmat sahifalari (`?x=…`, 254 ta) hozircha noindex qoladi: ko'pida hali e'lon yo'q (31 turdan 11 tasida 30 ta faol
  e'lon) — bo'sh sahifa Google oldida saytga zarar qiladi.
- Test: `e2e/specs/seo-search.spec.ts` (xizmat turi sahifasi, sitemap'da `lang=oz`).

## 2026-12-26 — Davlat vakansiyalari: har kuni yangilash va telefon raqamlarni yuklash

Ega: «Endi keyingi qism botga va telegram kanalga habar yuborish kerak»; yangilash — «Kompyuterim orqali» (ish.mehnat.uz
chet el IP'larini bloklaydi, shuning uchun egasining kompyuteridagi Claude brauzeri orqali).

- **Olib keluvchi** (`scripts/gov-sync/fetcher.cjs`): batafsil matn va aloqa raqami endi 1000 tadan o'tishlar bilan
  hammasigacha olinadi (oldin bir chaqiruvda ko'pi bilan 1000 ta — PostgREST chegarasi); o'tishda hech narsa saqlanmasa
  to'xtaydi; `onProgress` — holat.
- **Brauzer kodi** (`scripts/gov-sync/browser-bundle.mjs`): `GOV_CFG` bilan ish.mehnat.uz sahifasida bajariladigan kodni
  chiqaradi; sinxronlash fonda, holat `window.__gov`'da. Token faqat stdout'ga, repoga yozilmaydi. Qo'llanma —
  `scripts/gov-sync/README.md`.

## 2026-12-25 — Davlat bazasidagi vakansiyalar (ish.mehnat.uz) saytda

Ega: «ko'pchilik ish beruvchilar yo'qligi uchun chiqib ketyapti — qayerdan bo'lsa ham ish beruvchilarni topishimiz kerak»;
vazirlik bilan gaplashib ruxsat olgan. ish.mehnat.uz sharti: «Materiallardan foydalanganda ish.mehnat.uz saytiga havola
berilishi shart».

Holat: saytda 8 ta faol vakansiya va 327 ta ishchi e'loni; 14 kunda 1949 ta ish qidiruvi, 600 tasi natijasiz.
ish.mehnat.uz'da oxirgi 90 kunda ~10 800 ta vakansiya.

- **Import** (`0116_gov_vacancies`): `gov_vacancies` — bir xillari (tashkilot + lavozim + tuman) bitta kartaga
  («3 ta o'rin»), nomlar lotinga o'giriladi (`uz_cyr_to_lat`), hudud SOATO bo'yicha, kasb katalogdagi aniq nom/sinonim bo'yicha.
  Faqat token bilan chaqiriladigan RPC'lar (`gov_import_batch / finish / details`); token xeshi `gov_import_tokens`'da.
- **Olib keluvchi** — `scripts/gov-sync/fetcher.cjs`: ish.mehnat.uz chet el IP'larini bloklaydi (Vercel'dan ulanib
  bo'lmaydi), shuning uchun O'zbekiston ichida ishlaydi (brauzerda yoki Node bilan UZ serverda). Telefon, email, rahbar ismi,
  yakka tartibdagi tadbirkorning ismi va JShShIR'i yuborilmaydi va saqlanmaydi.
- **Ko'rinishi**: qidiruv natijalarida (bizda yo'q bo'lsa — tepada), bosh sahifa chatida, `/davlat-vakansiyalar` ro'yxati va
  `/davlat-vakansiya/[id]` sahifasi. Har kartada «Manba: ish.mehnat.uz»; sahifada «ish.mehnat.uz'da ko'rish va bog'lanish»
  (bog'lanish ma'lumoti u yerda ham faqat kirganlarga) va o'zi haqida e'lon taklifi. Sahifalar indekslanmaydi (takror kontent).
- **Bog'lanish yo'li** (ega: «ish qidirganlar bog'lanish tugmasini topolmay adashib qolmaydimi»): har kartada ko'k
  «Bog'lanish» tugmasi → vakansiya sahifasidagi «Ish beruvchi bilan qanday bog'lanaman?» (3 qadam: ish.mehnat.uz'da
  «Bog'lanish uchun ma'lumotlarni ko'rish» → OneID bilan kirish) va «Telefon raqamini ko'rish (ish.mehnat.uz)» tugmasi.
  Telefon raqamlari saytda ko'rsatilmaydi: ish.mehnat.uz ularni faqat kirganlarga ochadi (ko'pi xodimlarning shaxsiy raqami).
- **Tepada ko'k qator** (ega: «qayerda ko'rinadi u vakansiyalar, qani» — o'z e'lonlarimiz ostida qolib ketardi): qidiruv
  natijalari va chatda o'z e'lonlarimiz bo'lsa — eng tepada «Davlat bazasida (ish.mehnat.uz) yana N ta vakansiya · Ko'rish»
  (qidiruvda — sahifadagi bo'limga, chatda — ro'yxat sahifasiga).
- **Telefon raqami** (`0117`, ega: «telefon nomerlarni ham chiqarib qo'y — bog'lanish bossa telefon nomeri bilan saytga olib
  boradigan tugma chiqsin»; vazirlik bilan gaplashib ruxsat olgan): ish beruvchi vakansiyaga yozgan aloqa raqami
  (`gov_vacancy_phones`, jadval yopiq). «Bog'lanish» bosilganda — yashil «+998 …» (qo'ng'iroq) va «ish.mehnat.uz'da ko'rish»;
  raqam HTML'da oldindan bo'lmaydi (`gov_vacancy_phones_public`, faqat bitta faol vakansiya). Raqam yo'q — ish.mehnat.uz'da
  qanday topish. Tashkilot reyestridagi raqam, email, rahbar ismi olinmaydi. Statistika: `gov_phone_reveal`.
- **Bosh sahifa**: kasb rasmlari qatorida birinchi — sariq «Davlat tashkilotlarida ish · N ta» paneli (`/davlat-vakansiyalar`).
- **Chat**: uzun tashkilot nomi davlat vakansiyasi kartasini ekrandan chiqarib yuborardi (ega skrinshoti) — tuzatildi.
- **Tezlik** (`0118`): bosh sahifadagi «eng yangi e'lonlar» davlat bazasini so'ramaydi (u yerda ko'rsatilmaydi edi, har
  ko'rishda bazaga ortiqcha so'rov); `search_gov_vacancies` — faqat berilgan filtrlar (dinamik so'rov, qiymatlar USING bilan),
  jami alohida `count(*)`: prod'da ~90 ms → 7–14 ms.

## 2026-12-25 — Chat: kasbni qayta so'ramaydi, yaqin kasblarni taklif qiladi; jinsi, yoshi, maoshi

Ega: «yozdimku qanday ish qilayotganimni — «E'lon joylash»ni bossam yana so'rayapti, yozganlarimni tushunmayapti; nimaga
yoshimni, jinsimni, kutilayotgan maoshni so'ramadi». Tanlovi: «Har doim so'rasin».

- **Qidiruvdan e'longa** — «Hozircha bunday bo'sh ish o'rni yo'q» ostidagi «E'lon joylash» endi qidiruvdagi kasb va viloyatni
  o'zi bilan olib o'tadi: «Qanday ish qilasiz?» qayta so'ralmaydi (kasb aniq bo'lsa).
- **«Tushunmadim» o'rniga taklif** — kasb aniq topilmasa (masalan «biznes avtomatlashtiraman»), chat eng yaqin kasblarni tugma
  qilib beradi: «Shulardan qaysi biri sizga to'g'ri keladi? To'g'ri kelmasa — kasbingizni boshqacha yozing.» Umuman ma'nosiz
  matnda — avvalgidek qayta so'raydi.
- **Telefondan keyin** — jinsi (Erkak / Ayol), yoshi va kutilayotgan maosh (2–10 mln tugmalari yoki «Kelishiladi», yozsa ham
  bo'ladi: «4 mln»). Har birida «O'tkazib yuborish» («yo'q», «kerak emas» ham tushuniladi); o'tkazilgani kartadagi
  «Qo'shimcha» ro'yxatida qoladi.
- **Maosh saqlanadi** — `worker_preferences.salary_expected`; kartada «Kutilayotgan maosh: 4 000 000 so'm».
- Maosh matnini o'qish (`parseSalaryRange`) bot va chat uchun bitta joyda: `src/features/post/salary-text.ts`.

## 2026-12-25 — Kirmasdan e'lon joylash; «Telegram bot orqali joylash»; joylangach kanal va bot

Ega: «kirish so'ralganda ko'p odam tashlab chiqib ketyapti — kirmasdan joylay versin; «E'lon joylash»ni bossa Telegram bot orqali
joylash tugmasi ham chiqsin; joylangach «E'loningiz joylandi», Telegram kanalimiz, Telegram botimiz deb chiqib tursin».

Statistika (18–25 dekabr): e'lonni oxirigacha to'ldirgan 35 mehmondan faqat 8 tasi kirish tugmasini bosgan; Telegram orqali
kirishni boshlaganlarning 59% i oxirigacha yetmagan.

- **Kirmasdan joylash** — bosh sahifadagi chat, «O'zim haqimda e'lon» va vakansiya formasi: mehmon «Joylash»ni bossa e'lon darhol
  joylanadi (moderatsiya va kanal — odatdagidek). E'lon yengil «mehmon hisobi» nomidan: brauzerda faqat httpOnly kalit (`ib_gp`),
  sessiya yo'q. Shu brauzerdan keyingi e'lonlar ham shu hisobga. Cheklov: bitta IP'dan soatiga 8 ta e'lon, kuniga 12 ta yangi
  mehmon hisobi.
- **Keyin kirsa** (Telegram, Google yoki telefon) — shu brauzerdagi e'lonlari o'z hisobiga o'tadi, mehmon hisobi o'chiriladi
  (`0115` — `claim_guest_listings`; hisobda ism bo'sh bo'lsa — e'londagi ism).
- **«Telegram bot orqali joylash»** — «Joylash» ostida: to'ldirilgan e'lon botga o'tadi (`/start gp_…`, bir martalik, 1 kun) va
  o'sha Telegram hisobi nomidan joylanadi. Kichik «Hisobingiz bormi? Kirib joylang» — avvalgi yo'l.
- **Joylangach** — natija ekranlarida (chat, formalar, tekshiruvdagi e'lon) «Telegram kanalimiz» va «Telegram botimiz» tugmalari;
  mehmonga «Mening e'lonlarim» o'rniga — «E'lonni keyin o'zgartirish yoki o'chirish uchun hisobingizga kiring». Bot ham
  «E'loningiz joylandi» xabarida kanal tugmasini qo'shadi.
- Usta (xizmat) e'loni — hozircha avvalgidek kirib joylanadi (ish namunalari rasmlari hisobga bog'langan).

## 2026-12-25 — Bosh sahifa savoli: «qanday ish» / «qanday kasb egasi»

Ega: «Sizga nima kerak? deb turmasdan — Sizga qanday kasb egasi kerak, Sizga qanday ish kerak degan ma'noda tursin».

- Ko'k blokdagi savol endi kimga ko'rsatilayotganiga qarab: ish beruvchiga — «Sizga qanday kasb egasi kerak?», ish izlovchi va
  mehmonga — «Sizga qanday ish kerak?» (4 tilda).
- Tepadagi panel: kirill va rus tilida ham 390 px telefonda «Ish topdim» nomi to'liq sig'adi (avval «Ish topd…»).

## 2026-12-24 — Botda «O'zim haqimda e'lon» — ilovadagi kabi, CV'siz

Ega: «ko'pchilik CV nimaligini bilmaydi… «O'zim haqimda e'lon berish»ni bossa ilovada qanday bo'lsa, bu yerda ham xuddi shunday
bo'lsin; «CV bor» deb turmasin, umuman aloqasi yo'q — xohlagancha e'lon bersin».

- **«O'zim haqimda e'lon berish»** endi CV so'rovnomasi (11 savol) emas — ilovadagi ishchi e'loni: kasb → viloyat → tuman →
  tajriba → kutilgan maosh → o'zi haqida (ixtiyoriy) → ism (ma'lum bo'lsa so'ralmaydi) → telefon → tekshirish → joylash.
- Har safar yangi e'lon: boshqa kasbga — alohida e'lon (shu kasb va hududda bo'lsa — o'sha yangilanadi). Joylangach «➕ Yana
  e'lon berish».
- «Sizda CV bor», «Keling, professional CV tuzamiz», «CV (PDF)» tugmalari bot menyularidan olindi; /cv buyrug'i va eski «CV
  tuzish» tugmalari ham yangi e'longa olib keladi. «Mos vakansiyalarni ko'rish»da e'lon bo'lmasa — «Avval o'zingiz haqingizda e'lon
  bering».
- «Tayyor e'lonim bor»da ish izlovchining e'loni ham shu yerda to'ldiriladi (kasb, joy, tajriba, maosh, raqam matndan).
- Ilovadagi va botdagi ishchi e'loni bitta yo'ldan joylanadi (publishWorkerAs) — moderatsiya, kanal, statistika bir xil.
- Bazada: `0114` — bot suhbati turiga «worker» qo'shildi.

## 2026-12-24 — Botda «Tayyor e'lonim bor»

Ega: «tayyor e'lonim bor degan tugma ham qo'sh — o'zini e'loni bo'lsa tashlaydi, tekshiriladi, joylanadi; o'zing tekshirib
joylaydigan qil».

- **/start menyusida «📋 Tayyor e'lonim bor»:** e'lon matnini nusxalab tashlaydi yoki boshqa chatdan uzatadi (rasm bilan bo'lsa —
  rasm ostidagi yozuvdan o'qiladi).
- Bot o'zi topadi: turi (vakansiya, xizmat reklamasi yoki ish izlovchining o'zi haqida), kasb, joy, maosh («Oylik: 4 000 000
  so'm», «3-5 mln», «kelishiladi»), raqam (+998 90 123-45-67, 90-123-45-67, (93) 1234567), tashkilot nomi («Baraka» do'koni,
  … MChJ). «📋 E'loningizdan oldim» deb ko'rsatadi, faqat yetishmaganini so'raydi, keyin «Tekshiring» → «Joylash».
- Tavsif — e'lonning o'z matni: raqamlar, havolalar, @manzillar va #teglar olib tashlanadi (raqam alohida maydonda).
- Tekshiruv saytdagidek: taqiqlangan kasb va moderatsiya, kanalga chiqarish.
- Ish izlovchining o'zi haqidagi e'loni — rezyume suhbatiga yo'naltiriladi; turi tushunilmasa — «Bu qanday e'lon?» deb so'raladi.

## 2026-12-24 — Telegram bot orqali e'lon berish; tepada Telegram va «Yordam»; e'lonlarni ulashish

Ega: «telegram bot orqali e'lon berishni qo'shishimiz kerak… start bosishi bilan ishchi qidiryapman, ish qidiryapman, xizmatimni
reklama qilmoqchiman, xizmat qidiryapman… odamlar qochmasligi kerak»; «tepada telegram tugmasi… yordam degan tugma ham tursin,
bosilsa meni nomerim chiqsin»; «vakansiyalarni ulashish, e'lonlarni ulashish tugmasi bo'lsin».

- **Bot — /start menyusi:** «Ishchi qidiryapman» · «Ish qidiryapman» · «Xizmatimni reklama qilmoqchiman» · «Xizmat
  qidiryapman» (+ ilovani ochish, kanal, til). Tugallanmagan e'lon bo'lsa — «Davom ettirish» yoki «Yangidan».
- **Ishchi qidirish (vakansiya):** kasb → viloyat → tuman → maosh (tayyor oraliqlar yoki o'zi yozadi: «5 mln», «3-5 mln»,
  «kelishiladi») → ish haqida (o'tkazib yuborsa bo'ladi) → kim (shaxs yoki kompaniya) → telefon (bir bosishda) → ko'rib chiqish →
  joylash. Har savolda «3/7» kabi qadam, «Orqaga» va «Bekor qilish». Birinchi xabardan aqlli to'ldiradi: «Chilonzorda sotuvchi
  kerak, 4 mln» → kasb, tuman va maosh o'zi qo'yiladi. Joylangach: «Ko'rish» va «Ulashish» tugmalari.
- **Ish qidirish:** ikki yo'l — «O'zim haqimda e'lon berish» (botdagi rezyume suhbati) yoki «Mos vakansiyalarni ko'rish» /
  «Ilovada qidirish».
- **Xizmat reklamasi (usta e'loni):** nima ish qilasiz → xizmatlar (taklif qilinadi) → hudud → ism → telefon → joylash.
- **Xizmat qidirish:** «kran oqyapti» kabi yozadi → bot kerakli ustani tushunadi → hudud → 5 ta usta, har biri «Ko'rish» bilan.
- Bot e'lonni foydalanuvchining o'z nomidan joylaydi — saytdagi kabi tekshiruv, moderatsiya va kanalga chiqarish ishlaydi.
  Birinchi gapdan tushungani darhol ko'rsatiladi («✅ Oshpaz · Yunusobod tumani · 5 mln dan»); telefon qadamida ham «Orqaga» /
  «Bekor qilish» bor; joylangach «E'loningiz joylandi» ikki marta kelmaydi.
- **Tepada:** Telegram kanal tugmasi va «Yordam» — bosilsa: qo'llab-quvvatlash raqami (+998 77 455 80 45, bosilsa qo'ng'iroq),
  kanal, bot va «Taklif yoki shikoyat». Kompyuterda «Yordam» chap menyuda ham bor. Telefonda tugmalar ixchamroq (til — dumaloq
  «UZ»), brend nomi sig'adi; juda tor ekranda (390 px dan kam) kanal tugmasi o'rniga kanal «Yordam» oynasida.
- **Ulashish:** ishchi e'loni va xizmat e'loni sahifasida «Ulashish» (Telegram'da yuborish · boshqa ilova · havolani
  nusxalash); egasi oynasida «E'lonni ulashish»; «E'lonlarim» kartasidagi «⋮» menyusida — faqat saytda ko'rinib turgan e'londa.
- Bazada: `0113` — bot suhbati turlari (vakansiya, usta, qidiruv) uchun.

## 2026-12-24 — Yangi dizayn, 2-bosqich: Xizmatlar, vakansiya, E'lonlarim, qidiruv; rangli ikonka kvadratlari olib tashlandi

Ega (2026-12-23): «rangli ikonka kvadratlari» eng yoqmagani; bosh sahifadan keyin — qolgan bo'limlar ham shu uslubda.

- **Butun ilova:** belgilar orqasidagi rangli (och ko'k, yashil, sariq…) kvadrat plitalar olib tashlandi — 33 fayl: profil
  tugmalari, kasb tanlash, bo'sh holatlar, tezkor amallar, Xizmatlar va boshqalar. Qidiruv suhbatidagi tanlov qatorlari — har
  qatorda boshqa rangli plita o'rniga bitta ingichka ko'k belgi.
- **Xizmatlar (/ustalar):** bosh sahifa kabi — tepada rangli blok (savol, qidiruv, misollar) ekran chetidan chetigacha, ostida oq
  varaq: 16 bo'lim ro'yxat qatorlarida (belgi, nomi, e'lonlar soni, «>»), kompyuterda — uch ustun.
- **Vakansiya sahifasi:** telefonda kartasiz — ekran chetidan chetigacha, faqat ajratgich chiziqlar; bo'limlar havolalari
  (Vazifalar · Talablar · Sharoitlar · Manzil · Kompaniya) telefonda bir qatorga sig'adi.
- **E'lonlarim:** Faol · To'xtatilgan · Yakunlangan · Qoralama — ostiga chizilgan yorliqlar (ko'k plita o'rniga).
- **Qidiruv suhbati:** orqadagi och ko'k dog'lar olib tashlandi — oq fon.

## 2026-12-24 — Bosh sahifa tepasi: kasb rasmlari, jonli e'lonlar, kasb kartochkalari

Ega: «tepada bo'sh ko'k oyna o'rniga qiziqarli nimadir qo'yishimiz kerak — rasmmi, videomi?». Uchta namunadan (A — kasb
rasmlari fonda, B — jonli e'lonlar, C — kasb kartochkalari): «hammasini, A B C ni birlashtirib chiqar».

- **Fonda kasb rasmlari** (sotuvchi, oshpaz, haydovchi, santexnik, quruvchi, tikuvchi…) — har 5 soniyada almashadi, sekin
  yaqinlashadi (video kabi, lekin rasm — yengil; faqat joriy va keyingi rasm yuklanadi). Burchakda kasb nomi — bosilsa qidiriladi.
  Rasmlar — tayyor kasb rasmlari (yangi rasm yaratilmaydi); bittasi ham bo'lmasa — oddiy ko'k blok.
- **Qidiruv ostida jonli qator:** «Hozir N ta vakansiya — har kuni yangilari» va eng yangi haqiqiy e'lonlar o'zi suriladi (ish
  beruvchida — ishchilar); bosilsa e'lon ochiladi. «Kamroq harakat» tanlangan telefonda — surilmaydi.
- **Kasb kartochkalari:** rasmli kichik kartochkalar (yon tomonga suriladi), bosilsa o'sha kasb qidiriladi.
- Video qo'yilmadi: har ochilishda 1–2 MB yuklanib saytni sekinlashtirardi; rasmlar almashinuvi xuddi shunday ko'rinadi.
## 2026-12-24 — «Ish qidiryapman» ↔ «Xizmatlar»: usta kasbi o'zi xizmatga o'tadi

Ega: «oddiy ish kerak deb e'lon joylaydi-ku; xizmat joylamoqchi bo'lsa — avtomat xizmatga o'tib ketsin: masalan, men
santexnikman — xizmat bo'lib joylansin; ikkalasini bir-biri bilan bog'la».

- **«Ish qidiryapman»da usta kasbi tanlansa** (santexnik, elektrik, konditsioner, maishiy texnika, kompyuter/telefon, mebel,
  qulf, kafel/suvoq/gipsokarton, bo'yoqchi, payvandchi, tom, avto usta, gilam yuvish/klining — 110 kasb, `masters/trade.ts`)
  — darhol «Xizmat e'loni»ga, bo'lim oldindan tanlangan. U yerda: «Siz usta ekansiz — e'loningiz «Xizmatlar»ga joylanadi» va
  «Yo'q, men ishga kirmoqchiman» (qaytadi, kasb saqlangan, qayta o'tkazilmaydi). Ishga kiradigan kasblar (sotuvchi, haydovchi,
  oshpaz, farrosh, qorovul, tikuvchi, quruvchi, zavod elektrigi…) — avvalgidek «Ish qidiryapman»da. O'z e'lonini tahrirlayotgan
  — o'tkazilmaydi.
- **Xizmat e'lonida** pastda «Ish qidiryapsizmi? «Ish qidiryapman» e'lonini bering»; «ish kerak», «ishga kiraman», «ищу работу»
  deb yozsa — sariq oyna «Ishga kirmoqchimisiz?» va o'tish tugmasi.

## 2026-12-23 — Yangi dizayn, 1-bosqich: bosh sahifa (C + A)

Ega: «dizayni umuman yoqmaydi, oddiy multfilm bo'lib qolgan». Tanlovi: «zamonaviy, toza»; eng yoqmagani — rangli ikonka
kvadratlari; namunalardan — «C yoqdi, pasti A bo'lsin (vakansiyalar bo'limi)».

- **Bosh sahifa:** tepada ko'k blok — «Assalomu alaykum! Sizga nima kerak?» va qidiruv (mikrofon bilan); ostida oq varaq —
  Ish kerak / Ishchi kerak / Usta kerak ro'yxat qatorlarida (ingichka ko'k belgi, rangli plitalarsiz; tanlangan rol — ko'k nom va
  «Tanlangan»), sariq «E'lon berish — bepul», «Yangi vakansiyalar» (ish beruvchida — «Yangi ishchilar») va «Hammasi».
- **E'lon kartalari (bosh sahifada):** ixcham — lavozim, kompaniya · joy, maosh, sana, saqlash; rasm va katta tugmalarsiz,
  butun karta bosiladi.
- **Butun ilova:** fon oq (och ko'k emas); pastki menyu tekis — faol bo'lim belgisi va nomi ko'k, plitasiz.

## 2026-12-23 — Xizmat e'loni: bittadan savol, eng oson yo'l

Ega: «o'zini xizmatlarini reklama qilish juda qiyin bo'lib ketgan e'lon joylash. O'ta ortiqcha narsalar bor — hammasini
terib, saralab, eng oson usulga keltirib, tayyor holatda ber».

- **Endi:** 1) «Qanday xizmat ko'rsatasiz?» — yozadi yoki aytadi, pastda 4 tagacha aniq xizmat (bittasini bosadi) yoki
  «shu nom bilan»; 2) «Qayerda ishlaysiz?» — katta tugmalar; 3) «Qaysi tumanda?» — tugmalar; ism va telefon profilda bo'lsa
  so'ralmaydi; «Hammasi to'g'rimi?» — 4 ta ixcham qator (bosilsa o'zgartiriladi), izoh va ish rasmlari yig'ilgan
  «Qo'shimcha (ixtiyoriy)»da, e'lon rasmi o'zi, sariq «E'lon joylash».
- **Olib tashlandi:** 31 turli uzun ro'yxat, xizmat tugmalari oynasi, «Ro'yxatda yo'q ishni qo'shing», AI matn va savollar,
  alohida ism oynasi, viloyat/tuman ochiladigan ro'yxatlari. Uzun gap (ovoz bilan) — ustaning o'z so'zi e'lon matniga tushadi.
- Ustalar bo'limidagi «E'lon joylash» tugmalari ham sariq.

## 2026-12-23 — Telefon raqam orqali kirish: kod SMS bilan (Eskiz.uz)

Ega: «telefon nomer orqali kirishni ham qo'shish kerak, telefonga SMS kelsin». Tanlovlar: Telegram'ga ulanmagan raqamga —
SMS (ulangan raqamga avvalgidek bot orqali, bepul); kuniga eng ko'pi 500 ta SMS; firma — YaTT.

- **Kod qayerga:** raqam Telegram botiga ulangan bo'lsa — Telegram'ga; ulanmagan (yoki bot bloklangan) bo'lsa — SMS.
  Eskiz sozlanmagan bo'lsa — avvalgidek «raqamni Telegram'ga ulang».
- **Hisob:** SMS kodi tasdiqlangach raqami tasdiqlangan profilga kiradi; bunday profil bo'lmasa — yangi hisob (raqam
  tasdiqlangan holda). Raqam boshqa profilda tasdiqlanmagan holda tursa — kirilmaydi.
- **Pulni himoya:** raqamga 5 ta/sutka, IP'ga 10 ta/sutka, umumiy kunlik chek (`SMS_DAILY_LIMIT`, standart 500). Hisoblagich
  ishlamasa — SMS yuborilmaydi. Chek tugasa — «Telegram orqali kiring» va xavfsizlik jurnalida `sms.daily_limit`.
- **Sozlash (ega):** Vercel'da `ESKIZ_EMAIL`, `ESKIZ_PASSWORD` (ixtiyoriy `ESKIZ_FROM`, `SMS_LOGIN_TEMPLATE`). SMS matni
  Eskiz'da tasdiqlanishi kerak: «ishtopdim.uz saytiga kirish kodi: {code}. Kodni hech kimga bermang.»
- **Baza:** `0112_sms_login.sql` — `login_codes.telegram_user_id` bo'sh bo'lishi mumkin (faqat SMS kodi), `channel` ustuni.

## 2026-12-16 — Pastki menyu darhol almashadi; e'lon rasmi o'zi yaratiladi va kasbga saqlanadi

Ega: «pastdagi tugmalar… o'tganda unga-bunga aylanayapti, harakatlanyapti… juda qotyapti»; «ko'pchilik rasmsiz tashlayapti —
avtomatik rasm yaratilsin, yonida rasmsiz, o'z rasmimni joylash; tayyor rasm bo'lmasa yaratilsin, keyin o'sha kasbga saqlanib
qolsin, keyingi safar o'sha rasm chiqsin».

- **Pastki menyu:** bo'limlar orasidagi surilish animatsiyasi (View Transitions — brauzer ikki ekranni rasmga olib, server
  javobini kutib turardi), ko'k belgining kengayishi va barmoq bilan surib bo'lim almashtirish olib tashlandi. Bosilgan bo'lim
  darhol belgilanadi, kontent o'rnida darhol skelet, keyin sahifa — harakatsiz.
- **E'lon rasmi o'zi:** tekshiruv oynasida kasbning tayyor rasmi bo'lsa — darhol o'sha; bo'lmasa — hech narsa bosmasdan rasm
  yaratiladi va **kasbga saqlanadi** (keyingi odamlarga xarajatsiz o'sha chiqadi). Kutayotganda ham «O'z rasmim» va «Rasmsiz».
  «Rasmsiz» bosilsa — qayta yaratilmaydi. Xizmat (usta) e'lonlari — xizmat turiga eng yaqin kasbning umumiy rasmi
  (masalan, Kompyuter va orgtexnika → «Computer repair technician»).
- Prod: printer, konditsioner, gaz plita, optik tola, aviatexnik kasblarining avtoservis chizilgan eski rasmlari o'chirildi —
  birinchi e'londa yangisi (to'g'ri sahna, odamsiz) o'zi yaratiladi.

## 2026-12-16 — Xizmat joylash: tushunarli oynalar, yozayotganda aniq xizmatlar, 26 ta xizmat turi

Ega (ekran rasmi bilan): «bo'lmadi, bu vashshe yoqmayapti. Qanaqa qilib qidiradi, qanaqa topadi, tushunmaydi hech kim…
ketma-ketlikda, hammasini joy-joyida, maksimal udobno… hamma xizmatlar kirsin».

- **1-oyna «Qanday xizmat ko'rsatasiz?»**: bitta katta «Xizmatingizni yozing» maydoni (o'chiq «Davom etish» tugmasi va
  «Kasbingizni yozing — o'zimiz topamiz» yo'q). Yozayotganda pastda **aniq xizmatlar** chiqadi: «print» → «Printer ta'miri ·
  Kompyuter, telefon va orgtexnika»; bitta bosish — tur va xizmat tanlanadi. Ro'yxatda yo'q bo'lsa — «"…" — shu nom bilan
  joylash». Yozmasa — turlar **mavzu guruhlarida** (Ta'mir va qurilish, Texnika va avto, Uy xizmatlari, Transport, Ovqat va
  tadbirlar, Go'zallik va ta'lim, Biznes/IT), har qatorda misollar.
- Qadamlar nomi bilan: «1/5 · Xizmat turi», «2/5 · Qanday ishlar»…; 2-oynada tanlangan tur va «O'zgartirish».
- **0110 — yana 8 ta tur** (jami 26): avto usta, haydovchi va taksi, tikuvchi, bog' va hovli, enaga va qarovchi, foto-video,
  IT/dizayn/SMM, buxgalter/yurist/tarjimon. 14 ta yangi turning har biriga tayyor ishlar ro'yxati (4 tilda).
- Katalog (/ustalar) ham guruhlarda, qatorlarda misollar; tepada «+ Xizmatimni joylash». Joylash oynalarida bo'lim qatori va
  «Fikr» tugmasi yo'q (tugmalarni to'smasin).

## 2026-12-16 — «Xizmatlar»: bir martalik xizmatlarni taklif qilish (bosh sahifada 3-karta)

Ega: «printer ustasi o'zini xizmatini taklif qilyapti, unga oylikli ish kerak emas… ketring xizmatlari bo'lishi mumkin…
ish beruvchilar, ishchi izlovchilar yoniga, pastiga sal kichkinaytirib, chiroyliroq dizaynda qo'shish kerak».

- **Bosh sahifa:** ikki asosiy karta ostida ixchamroq turkuaz karta «Xizmat ko'rsataman» — «+ Xizmatimni joylash» va
  «Xizmatlar ›» (ro'yxat). Kompyuterda — butun qator.
- **Bo'lim qaytarildi va nomi «Xizmatlar»** (avval «Universal ustalar xizmati», 2026-11-24 «chalkashtiryapti» deb yashirilgan):
  endi alohida mini-ilova emas — asosiy ilova qobig'i ichida (yuqori panel, pastki menyu, «Orqaga»), tepada ixcham bo'lim
  qatori. Menyular, Profil, kompyuter yon menyusi, sitemap va kanal (ishchilar kanali) — yana yoqildi.
- **6 ta yangi xizmat turi (0109):** kompyuter/telefon/orgtexnika, tozalash, ketring va oshpaz, to'y va tadbirlar,
  go'zallik, repetitor. «Qanday xizmat ko'rsatasiz?» — yozganidan taniydi (printer → orgtexnika, ketring, gilam yuvish…).
- **Chatda «E'lon berish»:** rol tanlanmagan bo'lsa uchinchi variant — «Xizmat taklif qilish uchun» (yozganidan xizmat turi
  topilsa — oldindan tanlangan).
- Kanal posti: «🛠 Xizmat taklif qilinadi»; yopilganda «boshqa xizmatlar». Narxlar sahifasi havolasi «Xizmatlar» o'rniga
  «Tariflar» (nomlar to'qnashmasin).

## 2026-12-16 — E'lon rasmi: to'g'ri kasb sahnasi, erkak/ayol, «O'z rasmingizni yuklash»

Ega: «orgtexnika printer ustasi deb rasm yaratishga so'rov berildi… o'zini rasmini yuklash ham qo'shib qo'y, rasmni to'g'ri
yaratishi kerak, erkak bo'lsa erkak, ayol bo'lsa ayol».

- **Kasb sahnasi.** «technician / repair / ремонт / слесар» so'zlari hammasi «avtomexanik» turiga tushib, printer ustasi rasmiga
  avtoservis chizilardi. Yangi tur — `technician` (ustaxona stolida printer, kompyuter, telefon, maishiy texnika ta'miri);
  avtomexanik endi faqat mashinaga oid so'zlar bilan. Umumiy «technician» — kategoriya aniqroq bo'lsa (santexnik, avtoservis,
  tozalash, energetika…) kategoriya bo'yicha. Prod kasblari bo'yicha tekshirildi (~70 kasb avtoservisdan to'g'ri sahnaga o'tdi).
- **Erkak/ayol.** Ishchi va usta e'loni rasmida — bitta kattalar yoshidagi erkak yoki ayol (yonidan/orqadan, yuzi aniq
  emas): formada tanlangan jins, tanlanmasa profildagisi. Vakansiyada — talab qilingan jins (bo'lsa). Kasbning umumiy rasmi
  (hamma oladi) endi odamsiz — erkakka ham, ayolga ham mos.
- **«O'z rasmingizni yuklash».** «Rasm yaratish» tugmasi oldida (va tayyor rasm ostida «O'z rasmim»): galereya/kamera →
  telefonda kichraytiriladi → serverda turi tekshiriladi, qayta kodlanadi (EXIF/joylashuv olib tashlanadi, 1600 px, JPEG) va
  AI rasm tekshiruvidan o'tadi → e'lon shu rasm bilan joylanadi. AI pul ketmaydi; soatiga 20 ta (foydalanuvchi) / 30 ta (IP),
  faqat o'z saytimizdan (CSRF).

## 2026-12-15 — Statistika hodisalari bazadagi hisoblagich qatorida navbat kutmaydi

Qotishlar auditi davomi. 12:13 dagi 10 soniyalik umumiy sekinlashuvda loglarda check_rate_limit 8–10 s va «waiting for
ShareLock»: /api/e har hodisada bazadagi limit qatoriga UPSERT qilardi; operatorning umumiy IP'si ortidagi ko'p
foydalanuvchining hodisalari bitta qatorda navbatga turib, ulanishlarni band qilardi. Endi /api/e limiti — server xotirasida
(`allowRateLocal`, taxminiy); xavfsizlik va pul bilan bog'liq limitlar o'zgarmadi (bazada).

## 2026-12-15 — Bosh sahifa kartalari bitta bosishda ro'yxatni ochadi

Ega: «Ha, bitta bosishda ochilsin». Avval boshqa roldagi mehmon/foydalanuvchi «Ish qidiryapman» yoki «Menga ishchi kerak»ni
bossa faqat rol o'zgarib bosh sahifada qolardi — ro'yxat uchun yana bosish kerak edi (tushunarsiz holat). Endi: rol
yoziladi («Siz … paneliga o'tdingiz» — ekranni to'smaydi) va darhol o'sha bo'lim ro'yxati (vakansiyalar / ishchilar).

## 2026-12-15 — Qotishlar auditi: erta bosishlar, rol yozuvi, sekin tarmoq, haqiqiy telefon o'lchovi

Ega: «juda katta qotishlar, to'xtashlar va tushunarsiz holatlar… har qanday telefonda qotmasin, odamlar chiqib ketmasin».

Audit (server, baza, telefon; arzon Android — protsessor 4×/8× sekin, sekin 4G va 3G):
- Server: sovuq ishga tushish 0,4%, sahifalarning p95 ≤ 1 s; baza kichik (46 MB), lekin vaqti-vaqti bilan butun baza 2–17 s
  qotadi (eng oddiy so'rov ham) — 7 kunda bir necha marta «statement timeout» (qidiruv, kasb qidiruvi, vakansiya sahifasi).
- Telefon: bo'sh turganda yuk ~0%, bo'limlar orasida bosish 40–90 ms — doimiy qotish yo'q. Asosiy muammo — birinchi ochilish:
  sahifa 1–2,5 s da ko'rinadi, lekin JS yuklanguncha (sekin 4G'da yana 2,3–2,7 s, 3G'da 4,4–5,4 s) JS tugmalari bosilsa
  **hech narsa bo'lmasdi** — bosish yo'qolardi.
- «Ish qidiryapman» / «Menga ishchi kerak» bosilganda — butun ekranni 3 s xira oyna (backdrop blur) bilan to'sib turuvchi
  «Siz … paneliga o'tdingiz»: 8× sekin telefonda ~0,95 s qotgan kadrlar, bosish faqat yozuvni yopardi.

O'zgarishlar:
- **Erta bosishlar** (`early-boot.ts`, `<head>` skripti): sahifa jonlanguncha bosilgan tugma eslab qolinadi — darhol
  «bosildi» ko'rinishida (30–40 ms), tugma jonlangach o'zi bajariladi. Havolalar va manzilli formalar tegilmaydi.
- **Rol yozuvi** ekranni to'smaydi: yuqorida ixcham karta, xiralashtirish va soya animatsiyasi yo'q, 2,2 s; bosishlar
  ostidagi sahifaga o'tadi (8× sekin telefonda qotgan kadrlar 949 → 367 ms).
- **Sekin tarmoq** (2G/3G, «trafikni tejash»): pastki menyu bo'limlari fonda to'liq oldindan yuklanmaydi — odam bosayotgan
  so'rov navbat kutmaydi. Tez tarmoqda — avvalgidek (bo'limlar bir zumda ochiladi).
- **Haqiqiy telefonlardagi tezlik**: «perf» (bo'lim, LCP, eng sekin bosish, eng uzun qotish, jonlanish vaqti, erta bosishlar,
  tarmoq/qurilma) va «js_error» hodisalari /api/e ga; oddiy sahifalarning 25% i, muammoli — hammasi. Shaxsiy ma'lumot yo'q.

## 2026-12-15 — Kanal postidagi «Bog'lanish» yopilgan e'longa olib bormaydi

Ega: «telegramdan bog'lanish tugmasini bossam "sahifa topilmadi" chiqyapti… To'g'rila». Sabab: e'lon egasi uni kanalga
chiqqanidan keyin «E'lonlarim» → «O'chirish» bilan olib tashlagan, kanal posti esa eski tugma bilan qolgan.

- **Kanal posti e'lon holatiga mos.** E'lon o'chirilsa, to'xtatilsa, yopilsa yoki admin yashirsa — postdagi «📞 Bog'lanish» /
  «Ariza qoldirish» o'rniga «🔒 E'lon yopilgan — boshqa ishchilar» (vakansiya: «boshqa ishlar», usta: «boshqa ustalar»);
  «📝 E'lon berish» qoladi. E'lon qayta chiqsa — asl tugmalar qaytadi. Post o'chirilmaydi, faqat tugmasi almashadi
  (`editMessageReplyMarkup`). Egasi amalidan keyin — darhol; qolgan holatlar va oxirgi 30 kundagi eski postlar — fon
  qadamida, 10 daqiqada bir (`channel_posts.error = 'closed'` belgisi, migratsiyasiz).
- **«Sahifa topilmadi» o'rniga** — «Bu e'lon endi faol emas»: sabab, «Boshqa ishchilarni (vakansiyalarni) ko'rish» va
  «Vakansiya joylash» / «O'zim haqimda e'lon berish»; pastki menyu joyida (`/listing/[id]` va `/jobs/[slug]`).

## 2026-12-15 — Bosh sahifa va rang tizimi (Final UX redesign, 2-bosqich)

Ega: «Ikkita asosiy yo'nalish: ISH QIDIRYAPMAN — och ko'k… ISHCHI QIDIRYAPMAN — to'q ko'k… Mavjud bosh sahifadagi takroriy
elementlarni olib tashla… Chat va qidiruv funksiyalarini bitta mantiqiy tizimga birlashtir».

- **Rang tizimi.** Ish izlovchi (va mehmon): och ko'k fon, ko'k belgilar, faol holat — och ko'k plita va ko'k belgi.
  Ish beruvchi: to'q ko'k asosiy tugmalar va belgilar, faol holat — to'q ko'k to'la plita va oq belgi. Tokenlar:
  `--active` / `--active-foreground` (pastki menyu, yon menyu, yuqori menyu, E'lonlarim yorliqlari), ish beruvchi
  `--primary` chuqurroq to'q ko'k. Kontrast hammasida ≥ 5:1.
- **Bosh sahifa** — tartib: brend sarlavhasi → «Ish yoki ishchi kerakmi?» → och ko'k «Ish qidiryapman» kartasi →
  to'q ko'k «Menga ishchi kerak» kartasi → AI maydoni → «Yangi mos e'lonlar» → pastki menyu. Har kartaning ichida o'sha
  yo'nalishda e'lon berish («E'lon berish» / «Vakansiya joylash» — kerak bo'lsa rol o'zi almashadi). Tanlangan yo'nalish —
  «✓ Tanlangan». Olib tashlandi: tezkor bo'limlar, alohida sariq «E'lon berish», hudud tanlash (AI matndan tushunadi,
  eslab qolingan hudud o'zi qo'shiladi). «Qanday ishlaydi?» videosi — sahifa oxirida.
- **Qidiruv — bitta tizim:** bosh sahifadagi AI maydoniga yozilgan gap «Qidiruv» (/chat) suhbatini ochadi.
- Tanishuv tartibi ekrandagidek: «Ish qidiryapman» → «Menga ishchi kerak» → «E'lon berish» → AI maydoni.
- Testlar: home.spec (tartib, ranglar, tanlangan belgi, ≥ 44 px), chat-flow (kartadagi e'lon berish, AI maydoni), qolganlari —
  yangi matnlar.

## 2026-12-14 (tun) — E'lonlarim: to'rt holat, «⋮» menyu, xavfsiz o'chirish; «Fikr» tugmasi suriladi

Ega («Final UX redesign», 1-bosqich): «E'lonlarim bo'limini qayta ishlab chiq… barcha amallar real backend bilan
bog'lansin… mavjud e'lonlarni yo'qotma». Qarorlar (ega tanlovi): o'chirish — yashirish; «Fikr» tugmasi — «suzib yursin,
qayerga surib qo'ysa o'sha joyda tursin».

- Yorliqlar: **Faol · To'xtatilgan · Yakunlangan · Qoralama** (avval Faol · Yopilgan · Tugagan). Eski havolalar
  (?holat=yopilgan|tugagan, Telegram xabarlarida) «Yakunlangan»ni ochadi.
- Karta: nomi, joylashuvi, holati, ko'rishlar va murojaatlar soni (raqamni ochganlar + arizalar/takliflar), «⋮» menyu:
  Ko'rish · Tahrirlash · To'xtatish · Qayta faollashtirish (arxivda — Qayta joylash) · Ishchi topdim/Ishga joylashdim ·
  O'chirish. Amaldan keyin e'lon qaysi yorliqqa o'tgan bo'lsa — o'sha ochiladi. Kartadagi kichik tugmalar menyuga ko'chdi;
  «Yana e'lon joylash» va pastdagi «E'lon joylash» o'rniga — sarlavha yonida bitta tugma.
- O'chirish — tasdiqlash oynasi bilan; e'lon ro'yxatdan va saytdan yo'qoladi (vakansiya sahifasi ham), lekin bazada qoladi
  (arizalar tarixi saqlanadi). Ish beruvchi kabinetidagi va usta kabinetidagi «O'chirish» ham shunday.
- Ishchi e'loni endi to'xtatilishi va qayta faollashtirilishi mumkin («Ishga joylashdim» — arxivga).
- Qoralama: hali joylanmagan vakansiyalar, oxirigacha to'ldirilmagan e'lonlar — «Davom ettirish» bilan.
- «Fikr» tugmasini barmoq bilan surib istalgan joyga qo'yish mumkin — o'sha joyda turadi (telefonda eslab qolinadi).
- Baza (0108): deleted_at (vakansiya, ishchi, usta e'lonlari), worker_profiles.paused_at, delete_my_listing(),
  my_listing_contacts(); yopilgan vakansiya sahifasi o'chirilganlarga ochilmaydi. Mavjud ma'lumot o'zgarmaydi.
- Testlar: listing-manage (to'xtatish → qayta faollashtirish → o'chirish, ikki rol, qoralama, «Fikr» surish),
  listing_manage.test.sql (begona e'lonni o'chirib bo'lmaydi, murojaatlar faqat egasiga).

## 2026-12-14 (kechqurun) — Pastki menyu: bo'limlar orasida yumshoq o'tish

Ega: «pastdagi tugmalar bir-biriga o'tish juda qattiq o'tyapti, to'g'irla». Egaga uch variant video bilan ko'rsatildi
(hozirgi / A — shu / B — faqat so'nish).

- Sahifa endi butun ekran eni bo'ylab surilmaydi (telefonda ~400 px, 0.26 s — keskin edi). Eski sahifa ozgina (48 px) siljib
  so'nadi, yangisi shu tomondan ozgina kirib paydo bo'ladi — 0.32 s, sekinlashib to'xtaydi. Qaysi tomonga o'tilgani sezilib
  turadi. Barmoq bilan surishda ham xuddi shunday.
- Ko'k belgi (faol bo'lim) shu tezlikda o'tadi; «kamroq harakat» yoqilgan telefonda — animatsiyasiz, avvalgidek.
- Test: o'tish ozgina siljish va so'nishdan iborat, 0.4 s dan oshmaydi (tab-motion.spec).

## 2026-12-14 — Kanal postidagi «E'lon berish» → bosh sahifa → tugmalar bilan tanishuv → kanal taklifi

Ega: «e'lon berish bosilsa bosh menyuga olib borsin, keyin odam kirishi bilan tugmalar bilan tanishtirsin, keyin kanalga
qo'shilish so'rovi chiqsin».

- Kanal postidagi «📝 E'lon berish» (ish va ishchi postlari) endi bosh sahifani ochadi (avval — e'lon shaklining o'zi).
  Kanaldagi eski postlar ham: /post/worker va /post/vacancy kanal belgisi (utm) bilan ochilsa — bosh sahifaga qaytadi;
  saytning o'zidagi tugmalardan shakl avvalgidek ochiladi. Ustalar postidagi tugma o'zgarmadi.
- Tugmalar bilan tanishuv birinchi kirgan odamga yana o'zi chiqadi: 2026-11-30 dan beri «Qanday ishlaydi?» videosi yig'ilgan
  turadi, tanishuv esa video ko'rilmaguncha kutardi — natijada yangi odamga umuman chiqmay qolgan edi. Endi faqat video
  ochiq bo'lsa kutadi.
- Kanal taklifi tanishuv tugagach chiqadi (o'tkazib yuborilsa ham). Tanishuv kodi hali yuklanayotgan bo'lsa (sekin internet)
  ham kutadi — 12 s gacha; avval 2.5 s da tanishuvdan oldin chiqib qolishi mumkin edi.
- Tanishuv har odamga (har rol uchun) bir marta — avvalgidek; «?tour=1» bilan qayta ochiladi.

## 2026-12-13 (kechqurun) — Pastki menyu: bosilgan zahoti javob, tezroq surilish, bo'limlar keshi yangi

Ega: «sayt yumshoq va tezroq ishlashi kerak». O'lchov — sekin telefon va mobil internet (CPU 4×, 150 ms kechikish, 1.6 Mbit/s).

- Bosilgan bo'lim belgisi (ko'k plita) bosilgan zahoti yangi bo'limga o'tadi va yumshoq kengayib chiqadi: ~50 ms (avval —
  sahifa surila boshlaganda, sekin javobda ~0.3 s). Barmoq bilan surishda ham.
- Surilish 0.32 → 0.26 s.
- Bo'limlar keshi (60 s) yangi saqlanadi: foydalanuvchi faol bo'lsa (teginish, aylantirish, yozish, ilovaga qaytish), 20 s da
  ko'pi bilan bir marta eskirgan bo'limlar qayta yuklanadi (har biri 1–5 KB; yangisi bo'lsa — so'rov yo'q; trafik tejash
  rejimi va 2G da — yo'q). Sahifada 1 daqiqadan ko'p o'qib, keyin bo'lim bosilsa: surilish ~0.4 s kutib turish o'rniga
  ~0.1 s da boshlanadi, server kutilmaydi.

## 2026-12-13 — Pastki menyu: bo'limlar orasida yonga surilish va barmoq bilan surish (YouTube kabi)

Ega (YouTube videosi bilan): «pastdagi menyularga o'tish ham xuddi shunaqa silliq bo'lsin».

- Telefonda pastki menyudan bo'lim bosilsa (Bosh sahifa · Qidiruv · E'lonlarim · Profil), sahifa yonga suriladi: o'ngdagi
  bo'limga — eski sahifa chapga chiqadi, yangisi o'ngdan kiradi; chapdagisiga — teskarisi. 0.32 s, Android sahifa
  almashishi egri chizig'i. Yuqori panel va pastki menyu joyida turadi, ko'k belgi yangi bo'limga suriladi
  (View Transitions: `AppFrame` dagi `<ViewTransition>`, `tab-motion.ts`).
- Barmoq bilan surish: chapga — keyingi bo'lim, o'ngga — oldingisi. Sahifa barmoqqa ergashadi; ekran kengligining 1/4 qismi
  yoki tez silkitish — bo'lim almashadi, aks holda joyiga qaytadi. Yozish maydoni, xarita, yonga aylanadigan ro'yxat,
  ochiq oyna ustida va ekran chetida (tizimning «orqaga» imosi) — ishlamaydi. Birinchi/oxirgi bo'limda — «rezina».
- Oldindan yuklangan bo'lim bosilganda skelet qatlami chiqmaydi (u surilishni buzardi); javob 0.25 s dan kechiksa — avvalgidek
  skelet va bo'lim belgisi.
- Telefonda kontent gorizontal kesiladi (`overflow-x: clip`): o'ngga surishda sahifa ekrandan chiqib, brauzer ko'rinish
  o'lchamini o'zgartirib animatsiyani bekor qilardi.
- «Kamroq harakat» yoqilgan telefonda — surilish oniy. Kompyuterda o'zgarish yo'q.
- Cheklov: surilish davomida (0.32 s) bosish qabul qilinmaydi — brauzer animatsiya paytida bosishni sahifaga yetkazmaydi.
  `responsiveness.spec.ts`: oddiy havolada chegara 150 ms (o'zgarmadi), pastki menyu surilishida — 0.7 s (4× sekin CPU).

## 2026-12-13 — AI zaxirasi: Claude ishlamasa — OpenAI (e'lon tekshiruvi to'xtab qolmaydi)

Ega: «tekshiruvni OpenAI API'ga bog'lab qo'y». Sabab: 2026-12-12 21:15 dan Claude kaliti «invalid x-api-key» qaytarmoqda —
e'lonlarni avtomatik tekshirish to'xtab, e'lonlar qo'lda tekshiruvga tushib qolgan, rasm yaratilsa ham saqlanmagan.

- `aiJson` (moderatsiya — matn va rasm, yaratilgan rasm tekshiruvi, qidiruvni tushunish, hujjat tekshiruvi va b.): Gemini →
  Claude → **OpenAI**. Claude kaliti/hisobi ishlamasa (401/403/404, pul tugagan) — 10 daqiqa Claude chaqirilmaydi, to'g'ri
  OpenAI. Tarmoq/vaqt xatosida — shu so'rov OpenAI'da, keyingisi yana Claude'dan.
- OpenAI Responses API, qat'iy JSON sxema; javob zod bilan tekshiriladi — mos kelmasa natija qabul qilinmaydi (avvalgidek).
  Modellar: `gpt-6.2-sol` (asosiy), `gpt-6-luna` (tezkor); Vercel'da `OPENAI_TEXT_MODEL` / `OPENAI_FAST_MODEL`.
  Kalit — rasm yaratishdagi o'sha `OPENAI_API_KEY`; `OPENAI_TEXT_ENABLED=0` — o'chirish (E2E stendida o'chiq).
- Har chaqiruv `ai_usage_log`da `provider = openai` bilan.

## 2026-12-13 — Chat: ro'yxat ostidagi ikkinchi qidiruv maydoni hamma joydan olib tashlandi

Ega (skrinshot, «Qanday ish qilasiz?»): «2 ta qidiruv tugmasi — tepadagini olib tashla, hamma joydan».

- Chatdagi barcha tanlovlarda (kasb, «aynan qaysi biri», viloyat — qidiruvda ham, e'lon berishda ham) ro'yxat ostidagi alohida
  qidiruv maydoni yo'q. Ekranda bitta yozish joyi qoldi — pastdagisi. Ro'yxatda yo'g'i o'sha yerga yoziladi.
- «Qaysi viloyatda?» savoliga viloyat nomini yozish ishlamasdi (yozilgani yangi qidiruv bo'lib ketardi) — endi tanlangandek
  qabul qilinadi. Savol matni: «Pastdan tanlang yoki yozing».
- Ishlatilmay qolgan kod va matnlar olib tashlandi (tanlov komponenti ~110 qator yengillashdi).

## 2026-12-13 — «Qidiruv» — ChatGPT kabi suhbat oynasi

Ega (skrinshot): «Qidiruv oynasiga kelganda ChatGPT qidiruv suhbat oynasi bilan bir xil bo'lsin».

- Pastki menyudagi «Qidiruv» endi bosh sahifaning nusxasi emas (katta sarlavha, qidiruv formasi, tugmalar, eng yangi
  e'lonlar). Bo'sh suhbat: chapda yordamchining salomi («Assalomu alaykum! Nima qidiryapsiz? Tanlang yoki pastda yozing.»,
  vaqti bilan), ostida uchta tanlov — «Ish qidiryapman», «Ishchi qidiryapman», «E'lon berish» — va pastda doim yozish maydoni.
  Ish beruvchida «Ishchi qidiryapman» birinchi va ko'k. Bosh sahifa («/») o'zgarmagan.
- «Qidiruv» ochilganda «eng yangi e'lonlar» bazadan so'ralmaydi (ko'rsatilmaydi) — sahifa yengilroq.
- Tuzatildi: bosh sahifadan qidirib, keyin «Yangi suhbat» bosilsa ekran aylanib qolardi (yuklanish belgisi). Pufakchada
  oxirgi qator to'la bo'lsa vaqt pufakchadan chiqib qolardi — endi ichida.

## 2026-12-12 — Tezlik: brauzer lug'ati 34% yengil (64 → 42 KB)

Ega: «boshla» (til faylini bo'laklarga bo'lish).

- Brauzerga faqat client kodida ishlatiladigan tarjima kalitlari yuboriladi (`client-keys.json`, koddan avtomatik yasaladi;
  eskirsa test yiqiladi). Faqat serverda ishlatiladigan matnlar brauzerga ketmaydi.
- Kamdan-kam holatda kerakli kalit yo'q bo'lsa — to'liq lug'at o'zi yuklanadi (sahifa buzilmaydi).
- O'zbekcha lug'at: 278 → 172 KB, siqilganda 64 → 42 KB. Batafsil — `docs/PERFORMANCE_BASELINE.md` (E2).

## 2026-12-12 — Tezlik: chat birinchi qadami sahifa bilan birga (LCP 4,4 s → 1,1 s)

Ega: «ISH TOPDIM — ULTRA PERFORMANCE» (butun platformani o'lchab, eng og'irini birinchi tuzatish).

- O'lchov (lab, 4× sekin CPU, Slow 4G): 13 ta asosiy ekran. LCP 2,5 s dan oshgani faqat chat edi: `/chat?start=…` 4,4 s,
  kirgan holda 4,9 s, `/chat?post=new` 4,5 s. Qolganlari 0,85–1,44 s, CLS hammasida < 0.1.
- Sabab: sahifa avval faqat aylanuvchi belgi bilan kelardi, keyin skriptlar va ketma-ket ikkita server so'rovi kutilardi.
- Endi birinchi qadam (savol va kasblar ro'yxati) server javobining o'zida; skriptlar yuklangach suhbat serverga so'rovsiz
  davom etadi va ekranda hech narsa sakramaydi. Natija: **1,12–1,15 s**, CLS 0.
- O'lchov vositalari: `e2e/perf/lab.mjs` (hozirgi ekranlar, `LAB_ONLY`, `LAB_OUT`), `e2e/perf/seed.mjs` (lokal sinov ma'lumoti).
  Batafsil, qolgan ishlar bilan — `docs/PERFORMANCE_BASELINE.md` (E1).

## 2026-12-12 — Chat: mos ish topilmasa — «bo'sh ish o'rni yo'q ekan» va «E'lon joylash»

Ega: «mos ish chiqmasa — «hozircha bo'sh ish o'rni yo'q ekan, o'zingiz haqingizda e'lon joylang, ish beruvchilar siz bilan
bog'lanadi» deb «E'lon joylash» tugmasini chiqar; e'lon bo'lsa — 2 tasi, qolgani «Hammasini ko'rish» orqali, pastda
«E'lon berish» ham tursin» (ikkinchi qismi #201 da chiqqan).

- Matnlar (uz/oz/ru/en): «Hozircha bunday bo'sh ish o'rni yo'q ekan.» va «O'zingiz haqingizda e'lon joylang — ish
  beruvchilar siz bilan bog'lanadi.»; tugma — «E'lon joylash» (oldin «O'zingiz haqingizda e'lon qoldiring»).

## 2026-12-12 — Chat: «Endi nima qilamiz?» o'rniga darhol e'lonlar, «Barchasini ko'rish» va alohida «E'lon berish»

Ega («Endi nima qilamiz?» skrinshoti): «4 tami 2 tami mavjud e'lonni chiqarib, tagiga «Barchasini ko'rish», keyin
«E'lon berish» alohida ajralib tursin».

- Kasb va viloyat tanlangach oraliq savol yo'q — darhol natija: avval 2 ta e'lon (kartalar baland — «Barchasini ko'rish»
  va «E'lon berish» ham bir ekranga yaqin sig'sin), ostida **«Barchasini ko'rish · N ta»** (shu yerda ochiladi; ko'p bo'lsa —
  ro'yxat sahifasiga havola), keyin «yoki» chizig'i bilan ajralgan katta karta: ish izlovchiga **«O'zim haqimda e'lon berish»**
  (tanlangan kasb va viloyat bilan, oldingi «Endi nima qilamiz?» → e'lon kabi), ish beruvchiga **«Vakansiya joylash»**
  (kasb nomi bilan). Oldin e'lonlar ostida faqat kichik «+ E'lon joylash» yozuvi bor edi.
- Topilmagan holat o'zgarmadi; ish beruvchi havolasi endi kasb nomi bilan (yozilgan so'z emas).
- **Telegram kabi ikki tomonlama yozishma** (ega: «ilova ekrani o'rtasida qil, yozishmalar ikki tomonlama bo'lsin, xuddi
  Telegram kabi»): yordamchi pufakchalari chapda (oq), foydalanuvchiniki o'ngda (ko'k), pastki burchakda dumcha va ichida
  vaqt (soat:daqiqa); belgilar (avatar) olib tashlandi — kartalar, ro'yxat va tugmalar ekran o'rtasida, to'liq kenglikda
  (oldin chapdagi belgi ustuni sabab o'ngga surilib turardi). Xabarlarga yaratilgan vaqt (`at`) yoziladi.
- Testlar: chat-flow, guided-chat, search-scale, search-quality, simple-app, qa-user-pass, layout-overlap, listing-image,
  chat-post yangilandi (oraliq qadam yo'q); `readyStep` — har doim qidiruv.

## 2026-12-12 — Chat: bir bosishda yuboriladi, ortiqcha qidiruv yo'q, mayin uslub, pastki menyuda faqat ochiq bo'lim rangli

Ega (skrinshot va namuna rasmi): «2 ta qidiruv oynasi bor — tepadagini olib tashla, pastdagini Claude'dagidek 1 marta bossa
ketadigan qil, 2 marta bosyapman», «rang, dizayn, uslub xuddi shunaqa mayin bo'lsin», «pastdagi tugmalar — qaysi oynaga
o'tilsa, rangi o'zgarsin».

- **Bir bosishda yuborish.** Sabab: telefonda yuborish tugmasi bosilishi bilan yozish maydoni fokusni yo'qotardi →
  klaviatura yopilib, pastki menyu qaytib chiqardi → yozish qutisi sakrardi va bosish yo'qolardi. Endi tugma bosilganda
  fokus maydonda qoladi (`pointerdown`/`mousedown` → `preventDefault`), yuborilgach telefonda klaviatura o'zi yopiladi.
- **Kasb savolidagi ikkinchi qidiruv maydoni olib tashlandi** (ro'yxat ostidagi «Qidirish: masalan, sotuvchi»): kasb
  pastdagi yozish maydoniga yoziladi. E'lon berishdagi tanlovlarda qidiruv qoldi.
- **Mayin uslub:** ro'yxat — oq karta, yumshoq soya, har qator alohida yumaloq, boshida kategoriya belgisi (rangli fon);
  «Hammasini ko'rish» — och ko'k qator; yordamchi belgisi — sayt logotipi; savol pufakchasi oq, soyali; foydalanuvchi
  pufakchasi yonida belgi; suhbat orqasida yuqorida och ko'k dog'lar; yozish qutisi yumaloq, yuborish — qog'oz samolyot.
  Sarlavhada telefonda ham nom va qisqa shior (footer'dagi «Ish va ishchi topish oson.»), xabarlar va qo'ng'iroqcha —
  yumaloq tugmalar.
- **Pastki menyu:** faqat ochiq bo'lim rangli (ko'k plita, ko'k nom, ostida chiziq); oldin «Qidiruv» doim ko'k turardi.
  Menyu tepasi yumaloq, yumshoq soya.
- Testlar: e2e `chat-composer-touch.spec.ts` (sensorli ekran: bir bosish, fokus yuborilgandan keyin yo'qoladi),
  `chat-flow.spec.ts` yangilandi; tegishli 190 ta e2e va barcha unit testlar yashil.

## 2026-12-12 — Bo'sh qidiruvda mehmonga «Xabar olish»; vakansiya savollari o'lchanadi

Ega: «ilovani yanada soddalashtirish, odamlarni olib qolishimiz kerak». O'lchov (prod, 7 kun): ish qidiruvlarining 77 % i
bo'sh (670 dan 518), bo'shlarning 453 tasi kirmagan mehmonniki — ular uchun hech narsa saqlanmasdi va qaytishga sabab
qolmasdi; 4–10-dekabrda kelgan 182 kishidan keyingi kunlarda 21 tasi qaytgan.

- **Bo'sh natija, mehmon** (`start-chat.tsx`, `alertLoginHref` — `guided-logic.ts`): ««Oshpaz · Toshkent shahri» bo'yicha
  ish chiqishi bilan sizga xabar beramiz. Buning uchun bir marta kiring.» va **«Xabar olish»** tugmasi → kirish oynasi,
  kirgach `/chat?q=…&region=…` qidiruvni qayta bajaradi va saqlaydi (kunlik xabar — `run_saved_search_alerts`, 0021).
  Bu karta bor bo'lsa, «O'zingiz haqingizda e'lon» tugmasi ikkinchi darajali (bir xil ikkita ko'k tugma emas).
- **Kirgan foydalanuvchi**: «So'rovingiz saqlandi…» kichik kulrang izoh o'rniga qo'ng'iroqcha bilan ko'zga tashlanadigan qator.
- **Vakansiya yordamchisi**: har ko'rsatilgan savol bir marta `vacancy_step` (step, n, of) — 7 kunda 20 kishi boshlab, 2 tasi
  joylagan; qaysi savolda to'xtashi endi ko'rinadi. Savollar soni o'zgarmadi (ega qarori — 2026-11-24).
- Hodisalar: `alert_login`, `vacancy_step` (`analytics/events.ts`). Testlar: `guided-logic.test.ts` (havola), e2e
  `guided-chat.spec.ts` (mehmon → kirish → qidiruv saqlandi).

## 2026-12-12 — Trafik manbalari: odamlar qayerdan kelyapti

Ega: «30 kunda 1 000 haqiqiy foydalanuvchi» rejasi. Audit: 30 kunda 330 ta tashrifchi, lekin hech birining manbasi
yozilmagan — Telegram, Instagram yoki TikTok'dan qaysi biri ishlayotganini bilib bo'lmasdi.

- **Manba aniqlash** (`analytics/source.ts`): `utm_source/medium/campaign` → `?source=pwa` → `?app=android` → Telegram
  Mini App (`#tgWebAppData`, `tgWebAppStartParam` — kampaniya) → referrer (Google/Yandex — organic, Telegram/Instagram/
  TikTok/Facebook… — social, boshqa sayt — referral) → `direct`. Qiymatlar tozalanadi (kichik lotin, `_ . -`, 32 belgi).
- **`landing` hodisasi** (`analytics/landing.ts`, AnalyticsListener): sessiyada bir marta (yangi kampaniya havolasi bilan —
  yana bir marta), props: `src`, `med`, `cmp`, `path`. Admin panelda yo'q.
- **`ib_src` cookie** (90 kun, oxirgi tashqi manba; to'g'ridan-to'g'ri kirish o'chirmaydi). Server `post_publish`,
  `application_submit`, `employer_register` ga manbani shu cookie'dan qo'shadi (faqat Server Action / Route Handler'dan
  yoziladigan hodisalar — Server Component `after()` ichida cookie o'qib bo'lmaydi).
- **Admin → Statistika → «Trafik manbalari»**: manba bo'yicha noyob tashrifchilar, kirishlar, e'lon, ariza, ish beruvchi.
  Migratsiyasiz — `analytics_events` dan service role bilan (sahifa `analytics.view` ni tekshirgach), 50 ming qator chegarasi.
- **Telegram kanal postlari**: sayt havolalariga `utm_source=telegram&utm_medium=kanal` (Mini App havolasi — o'zgarmagan).
- Cookie siyosatiga `ib_src` qo'shildi (4 tilda), `updated` = 2026-12-05.
- Tayyor belgili havolalar: `docs/MARKETING_LINKS.md`.
- Testlar: `source.test.ts` (manba qoidalari, cookie qiymati), `admin/sources.test.ts` (jadval), `autopost.test.ts`.

## 2026-12-12 — Har kuni 21:00 da admin botiga «Bugungi o'zgarishlar»

Ega: «bugun nima qilganlarimizni hammasini tashla — kunlik admin botiga tashlab turish kerak, nima o'zgartirgan bo'lsak,
kechki soat 9 da».

- **Migratsiya 0107** (ega ruxsati bilan prod'da qo'llandi va tekshirildi, 2026-12-12 17:15; `APPLIED_UNTIL = 107`;
  `dispatch_daily_changes_cron`, pg_cron `ishuz-daily-changes`, `0 16 * * *` GMT = 21:00 Toshkent):
  `/api/cron/daily-changes` ni chaqiradi. Jadval o'zgarmaydi. Qaytarish: `supabase/rollbacks/0107_daily_changes_report.down.sql`.
- Har bir faol admin'ga (super_admin yoki admin) bitta bildirishnoma — saytda va Telegram botda (haftalik hisobot kabi,
  bildirishnoma navbati orqali). Matni — shu fayldagi bugungi sarlavhalar (sayt bilan birga chiqarilgan versiya,
  `outputFileTracingIncludes`). 21:00 dan keyin qo'shilgan o'zgarishlar ertangi hisobotga qo'shiladi. O'zgarish bo'lmagan
  kuni — «Bugun saytda o'zgarish bo'lmadi». Takrorlanmaydi (admin + kun kaliti); qo'lda sinash: `?force=1` (CRON_SECRET).
- Testlar: `daily-changes.test.ts`, `render.test.ts`, route testi, SQL `daily_changes_report.test.sql`,
  e2e `admin-daily-changes.spec.ts`.

## 2026-12-12 — Google Jobs: maosh tuzilmasi (Search Console ogohlantirishi)

Search Console: «Вакансии: структурированные данные — Отсутствует поле "maxValue" (в baseSalary.value)» (kritik emas).

- Sabab: "X so'mdan" vakansiyalarda JobPosting `baseSalary.value` da faqat `minValue` bor edi (yarim oraliq).
- Endi (`src/features/jobs/salary-jsonld.ts`): oraliq → `minValue` + `maxValue`; teng yoki faqat "…dan" → aniq `value`
  (eng kam summa — ko'paytirib ko'rsatmaydi); faqat "…gacha" → `baseSalary` berilmaydi (quyi chegara noma'lum, `value`
  qilsak haqiqiydan ko'p ko'rinishi mumkin). Prod'da hozir: 2 ta faol "…dan" vakansiya, "…gacha" yo'q.
- Saytdagi maosh ko'rinishi o'zgarmadi — faqat Google uchun yashirin ma'lumot. Test: `salary-jsonld.test.ts`.
## 2026-12-12 — Nomzodlar ro'yxati: kartada «Bog'lanish» tugmasi

Ega (nomzodlar ro'yxati skrinshoti): «ustiga bossa ochilib bog'lanish ko'rinadi — ko'pchilik ochish kerakligini tushunmayapti,
tugma qo'sh».

- Har bir nomzod kartasining pastida ikki tugma: «📞 Bog'lanish» (asosiy rang) — nomzod sahifasini ochib, darhol «Nomzod
  kontakti» bo'limiga olib boradi (`#contact`); «Batafsil ›» — nomzod sahifasi. Karta o'zi ham avvalgidek bosiladi.
- Profili yopiq nomzodda faqat «Batafsil». Ommaviy tanlash rejimida tugmalar yo'q (karta tanlaydi).
- Analitika: `applicant_open` (to: contact | details) — tugmalar ishlatilyaptimi, ko'rish uchun.
- Matnlar 4 tilda (uz, oz, ru, en). Test: e2e `applications.spec.ts` (mobil: tugmalar, rang, `#contact` ga o'tish).
## 2026-12-12 — Android ilova: logotip ekrani darhol yo'qoladi

Ega (ilova ochilishidagi logotip ekrani skrinshoti): «boshida kirishda shu oyna turmasin, srazi 1 sekundda kirsin ilovaga».

- Ilova logotip ekranini sahifa birinchi marta chizilguncha ushlab turadi. Ilovaning boshlang'ich manzili `/?app=android`
  esa kirish tekshiruvi, rejim va bosh ekran ma'lumotlari tayyor bo'lguncha birinchi baytni bermasdi.
- Endi aynan shu manzilga proxy hech narsa kutmasdan ~1 KB HTML qaytaradi: fon + sarlavha/kartalar skeleti darhol chiziladi
  (logotip ekrani shu zahoti yo'qoladi), sahifa yuklanib bir kadr chizilgach o'zi `/` ga o'tadi (`location.replace` —
  «orqaga» bilan qaytilmaydi; boshqa parametrlar, masalan utm, saqlanadi). Ilova belgisi (`ib_app`) shu javobda qo'yiladi.
  Foydalanuvchi ma'lumoti yo'q, kesh yo'q (`no-store`), `noindex`.
- Ilovani qayta yig'ish (AAB) shart emas. Logotip ekranining o'zini (rangi, davomiyligi) o'zgartirish — faqat yangi AAB bilan.
- Testlar: `src/lib/app-launch.test.ts`, e2e `app-launch.spec.ts`.

## 2026-12-12 — «Qanday ishchi kerak?» / «Kasbingiz qanday?»: ro'yxat ko'rinishi

Ega (ish beruvchilar reklamasi ochadigan oyna — /chat?start=workers): «mana shu oyna umuman yoqmayapti». Rasmli kartalar
sinab ko'rildi — ega: «yo'q, oldingisi tursin, tuzilishi o'zgarsin faqat» → «Ro'yxat, bir ustun».

- Tanlovlar o'sha-o'sha («Hamma ishchilar»/«Hamma ishlar» + 2 ta kasb, «Hammasini ko'rish · N ta», qidiruv), lekin ro'yxat:
  har biri alohida qator, o'ngda strelka, oralarida ingichka chiziq; «Hammasini ko'rish» — ro'yxatning oxirgi qatori;
  qidiruv — ostida. Ish qidirishda ham xuddi shunday.
- Xato tuzatildi: ishchi e'lonlarini kasb bo'yicha sanash ochiq mijoz bilan qilinardi — RLS sababli doim 0 edi ("topilmadi"
  dagi takliflar bo'sh chiqardi). Endi server kaliti bilan, simple_search_workers shartlari bilan (tashqariga faqat kasb va son).

## 2026-12-10 — /xodim-kerak: ish beruvchilar reklamasi uchun alohida sahifa

Ega: «birinchi 30 ta ish beruvchini olib kelamiz (kafe, do'kon, qurilish, ishlab chiqarish, yetkazib berish, xizmat
ko'rsatish) — reklamadagi tugma ish beruvchiga maksimal qulay oynaga olib o'tsin, chiqib ketmasin».

- `src/app/xodim-kerak` + `src/features/hire`: to'liq ekran (panel, menyu, chalg'ituvchi havolalar yo'q), birinchi ekranda
  yozuv bloki — 6 soha → 4 tadan tez lavozim (tayyor gap) yoki o'zi yozadi → «Davom etish»: rejim «ish beruvchi» bo'ladi va
  `/post/vacancy?q=…` — yordamchi shu gap bilan darhol boshlaydi (gate oynasi o'tkazib yuboriladi). Kirish — e'lon tayyor bo'lganda.
- Pastda: 3 qadam, e'lon nima beradi (tayyor nomzodlar, Telegram kanal, moslik bo'yicha saralash), savollar (narx —
  `listings_paid()` dan), yakuniy tugma; telefonda yozuv bloki ekrandan chiqsa — pastki yopishqoq «Vakansiya joylash».
- Har soha reklamasi — o'z havolasi: `?soha=kafe|dokon|qurilish|sex|yetkazib-berish|xizmat` — soha oldindan tanlangan
  (lavozimlar darhol ko'rinadi), sarlavha sohaga mos («Kafe yoki restoraningizga xodim kerakmi?»).
- Matnlar `welcome.hire.*` (uz, ru, en; oz — generator + `oz-overrides`: официант, курьер, цех, колл-марказ).
- Sahifa qidiruvda indekslanmaydi (`/for-employers` bilan takrorlanmasin); bosishlar: `home_chip` (hire_<soha>),
  `home_post_vacancy` (hire).
## 2026-12-10 — Odamlarni saytda olib qolish: kanal oynasi, kirishdan keyin e'lon o'zi joylanadi, chat qadamlari

Ega: «odamlar qayerda qolib ketyapti, qaysi tugmadan keyin chiqib ketyapti» → «odamlar qolsin, e'lonini joylasin».
3–10 dekabr statistikasi (~2250 tashrif): 517 tashrif kanal oynasidagi «Kanalga o'tish» bilan tugagan (saytga qaytgani
~6%); kirmasdan e'lon kartasigacha yetgan 34 kishidan taxminan uchdan ikkisi «Joylash»dagi kirishda to'xtagan; chatdagi
qaysi savolda to'xtalayotgani yozilmasdi.

- Kanal oynasi (ega o'sha kuni: "kanal so'rovi ekranda suzib chiqsin — 1-chi kirganlarga"): birinchi tashrifda — kirishi
  bilan (2,5 s); qaytib kelganda — 20 s dan keyin; e'lon joylangach — darhol (sessiyada hali chiqmagan bo'lsa). Biror
  maydonga yozayotgan bo'lsa — kutadi. Ko'rsatildi / «Keyinroq» ham yoziladi.
- Oyna ekran tagidan suzib chiqadi (ega: "suzib chiqsin", "umuman qotmasin"; to'lqin sinab ko'rildi — ega: "to'lqinsiz").
  Oyna kodi va server javobi oldindan tayyorlanadi, sahifa bo'shaganda chiqadi; animatsiya faqat transform/opacity.
  Lokal o'lchov (mobil 390): 60 kadr/s, tushib qolgan kadr yo'q. Protsessor 4 marta sekin bo'lganda: oyna paydo
  bo'lishidan oldin ~0,08 s chizish va oynadan 1,1 s keyin bitta ~0,07 s to'xtash — ikkinchisi oynasiz ham bor (bosh
  sahifaning fondagi kod yuklashi, alohida ko'riladi).
- Mehmon «Joylash» → kirish: javoblar serverda 1 soat (0106, `guest_post_handoffs`; kalit havolada, bazada xeshi, bir
  martalik). Telegram botdagi «Ochish» endi kirish so'ralgan sahifani ochadi (`telegram_web_logins.next_path`) — boshqa
  brauzerda ochilsa ham e'lon qaytadi va **o'zi joylanadi** («Joylash»ni qayta bosish shart emas). Yozuv yangilandi.
- Chatdagi har qadam (`chat_step`: savol, natija, karta, joylash holati) — qaysi savoldan keyin to'xtashayotgani ko'rinadi.

## 2026-12-10 — Play do'kon rasmlari yangi logotipda

Ega: «logotip Google'da va Play Market'da eski, o'zgartirish kerak». Sayt belgilari 2026-12-04 dan yangi (#177), lekin
Play do'koni rasmlari (2026-12-02) va Play'dagi `.aab` (2026-11-29) eski belgida qolgan edi.

- `docs/play-store/icon-512.png` — yangi belgi oq fonda (512×512, 32-bit PNG).
- `feature-graphic-{uz,ru}.png`, `screenshots-{uz,ru}/01–06.jpg` va `public/store/01–03.jpg`: sarlavhadagi eski belgi
  o'rniga yangisi qo'yildi (qolgan ekran o'zgarmagan; 04 da belgi yo'q edi).
- Google qidiruvi: Search Console'da bosh sahifa qayta indekslashga yuborildi (favicon fayllari allaqachon yangi).
- Ilova belgisi (telefondagi ikona) uchun `.aab` PWABuilder'da qayta yig'iladi — `docs/PLAY_MARKET.md`, 2-bo'lim.

## 2026-12-10 — Barcha kasblarga rasm (fonda, bosqichma-bosqich)

Ega: «hamma kasblarga rasm yaratib saqlab qo'y». 1876 ta tanlanadigan kasbdan 53 tasida rasm bor edi: rasm faqat
kasbga birinchi marta kerak bo'lganda (e'lon, soatlik cron — faqat faol e'lonlardagi kasblar) yaratilardi.

- 0105: ixtiyoriy "to'ldirish" rejimi. Admin «Kasblar» sahifasida «Barcha kasblarga rasm» — yoqish/to'xtatish va
  jarayon (N / 1876). Yoqilganda pg_cron har 15 daqiqada `/api/cron/profession-images?mode=backfill` ni chaqiradi:
  navbat — avval e'lonlarda ishlatilgan kasblar, keyin ommabop, keyin qolgani; hammasi tayyor bo'lgach o'zi to'xtaydi.
- Xarajat nazorati: standart O'CHIQ; o'z sutkalik chegarasi (`profession_images_backfill_daily`, 300), boshqa
  limitlarga (foydalanuvchi, admin tugmasi, soatlik cron) tegmaydi; provayder xatosida (429/5xx) shu chaqiruv to'xtaydi.
- Eski model yopilgani sababli qulflangan kasblar (400 invalid_value, 3 urinish) — shu rejimda bir marta qayta
  urinadi; boshqa sabab bilan 3 marta yiqilgani — urinilmaydi. Har yoqish/o'chirish — audit jurnalida.

## 2026-12-10 — E'lon rasmlari: yopilgan OpenAI modeli almashtirildi

Ega: «Nimaga e'lonlar rasmsiz joylanyapti». OpenAI gpt-image-1.5 ni 2026-12-01 da yopdi — shundan beri har rasm so'rovi
«400 invalid_value» (param: model) qaytardi. Kasb rasmi 3 urinishdan keyin qulflanib qoldi: 66 ta ochiq ishchi
e'lonidan 28 tasi rasmsiz (vakansiyalar — hammasi rasmli).

- `lib/ai/openai-image.ts`: standart model — `gpt-image-2.6-flare`; model yopilsa — `gpt-image-2.5-flare` bilan bir marta.
  Xato kodida model xatosi ajratiladi (`…_invalid_value_model`), u urinish sanalmaydi (provayder xatosi) va jurnalga
  ogohlantirish bo'lib tushadi. `LISTING_IMAGE_MODEL` — Vercel'da qo'lda almashtirish uchun (avvalgidek).
- Ega tanlovi: faqat kod. 3 marta xato bilan qulflangan eski kasb rasmlari (25 ta) qayta navbatga qo'yilmadi — ular
  admin paneldagi «Kasb rasmlari» yoki egasining roziligi bilan alohida qayta yaratiladi. Urinishi 3 dan kam bo'lganlari
  soatlik cron bilan o'zi tiklanadi.

## 2026-12-09 — Qidiruv: o'zini tanishtirgan uzun matndan ham kasb topiladi

Ega skrinshoti: ishchi Qidiruvga o'zi haqida yozgan (ism, tug'ilgan sana, "Moskvada 10 yildan oshiq ishladim … somsa va
tortlar pishirganman nima"). Javob: «пиширганман» degan kasbni tushunmadim.

- Sabab: uzun gapda kasb nomzodlari 14 ta bilan cheklangan — ism, shahar va kafe nomi ro'yxatni to'ldirib, «somsa», «tort»
  umuman qidirilmagan; tushunilmagan so'z sifatida eng uzun so'z (fe'l) ko'rsatilgan.
- `find/noise-words.ts`: fe'l shakllari (-dim, -ganman, -yapman, -moqdaman…) kasb nomzodi emas; uzun gapda familiya
  (-ova, -eva, -ovna…) ham. To'ldiruvchi so'zlar (nima, oshiq, keyin, endi…) — lotin va kirillda.
- Uzun gapda nomzodlar 22 tagacha. Natija (lokal, AI'siz): «Somsa ustasi».
- «X degan kasbni tushunmadim» — faqat qisqa so'rovda (≤ 6 so'z); uzun gapda oddiy savol «Kasbingiz qanday?».
- AI tahlilchisiga: matn odamning o'zi haqidagi hikoyasi bo'lishi mumkin — ish qidiradi, kasb — qilgan ishiga mos;
  ism, sana, telefon e'tiborga olinmaydi; xorijdagi sobiq ish joyi — qidiruv hududi emas.

## 2026-12-09 — E'lon berishdan oldingi tanlov oynasi: reklama sahifasi ko'rinishi

Ega: «shu oyna borku menga xunuk ko'rinyapti» (`/post/worker` — Instagram reklamasidan kelganlarning birinchi ekrani).

- «Siz ish qidiryapsizmi?» / «Sizga xodim kerakmi?» oynasi (`ModeGate`, `variant="post"`): umumiy rasm o'rniga navy
  sarlavha (bosh sahifa bilan bir uslub, `.hero-navy`) — kichik belgi («E'lon — 2 qadamda» / «E'lon — bir daqiqada»),
  sarlavha va izoh.
- E'lon nima berishini aytadigan 3 ta qisqa band (faqat haqiqatda bor narsa, «bepul» va'dasi yo'q): ish izlovchiga —
  2 qadam, «Tajribam yo'q» varianti, qidiruv + Telegram kanal (telefon kanalda ko'rinmaydi); ish beruvchiga — yordamchi
  to'ldiradi, arizalar va chat, Telegram kanal.
- Asosiy amal bitta: «Ha, …» — katta tugma; ikkinchi tanlov — ikkinchi darajali tugma (nomi o'zgarmagan, E2E mos).
  Pastda joy — suzuvchi chat tugmasi matnni yopmaydi. 4 tilda (uz, oz, ru, en).

## 2026-12-08 — Kanal posti: «📝 E'lon berish» tugmasi, kanal va Instagram havolasi

Ega: «kanalga boradigan xabar tagida e'lon berish ham tursin — alohida tugma; kanal havolasi, keyin Instagram yozuvi,
ostida Instagram havolasi».

- Har bir kanal posti (vakansiya, ishchi, usta) ostida ikkinchi tugma «📝 E'lon berish» — o'sha turdagi e'lon joylashga
  (`/post/vacancy`, `/post/worker`, `/ustalar/elon`; asosiy Mini App yoqilgan bo'lsa — Telegram ichida). Asosiy tugma
  («Ariza qoldirish» / «📞 Bog'lanish») joyida.
- Matn oxirida: «📢 Kanalimiz: @ish_topdim_uz» va «📸 Instagram: @ishtopdim» — bosiladigan havola. Manzillar Vercel'dagi
  `SOCIAL_TELEGRAM_URL` / `SOCIAL_INSTAGRAM_URL` dan; sozlanmagani ko'rsatilmaydi. Uzun tavsif qisqaradi — izoh 1024 belgidan
  oshmaydi. Rasm keyin almashganda ham ikkinchi tugma qoladi.

## 2026-12-08 — «Hali ish qidiryapsizmi?» (0104)

Ega: «ishchilar o'zini e'lonini joyladimi — ish topmaguncha tursin e'lonlari» (tanlov: «Hali qidiryapsizmi?» eslatma).
Ishchi e'loni 0094 dan beri muddatsiz — ishchi «Ishga joylashdim» demaguncha turadi. Ro'yxat eskirmasligi uchun endi egasidan
14 kunda bir marta so'raladi; javob bo'lmasa e'lon o'chmaydi.

- 0104: `worker_looking_checks` (oxirgi savol/javob, egasi faqat o'zinikini o'qiydi), `ask_still_looking()` — har kuni 10:15
  (Toshkent; `ishuz-still-looking`), ochiq e'loni 14 kundan eski bo'lgan har bir odamga BITTA xabar (bir nechta e'lon bo'lsa ham);
  `answer_still_looking(_for)` — «Ha» (e'lonlar turadi) yoki «Ishga joylashdim» (barcha ochiq ishchi e'lonlari yopiladi).
  Usta e'lonlari va vakansiyalarga tegmaydi. Sozlama: `still_looking_days` (14).
- Telegram: xabar ostida «✅ Ha, qidiryapman», «🎉 Ishga joylashdim», «E'lonlarim» — bosilganda bot o'sha xabarni javob bilan
  almashtiradi (ilova ochilmaydi). Ilovada javob berilgan yoki e'lon yopilgan bo'lsa, Telegram'ga yuborilmaydi.
- Ilovada: qo'ng'iroqchada xabar va «E'lonlarim» tepasida karta (bitta e'lon bo'lsa — birlik shaklida); «Ishga joylashdim» —
  tasdiqlab. Testlar: SQL, webhook unit, e2e.

## 2026-12-05 — Google'da faqat sayt nomi bilan emas, oddiy so'rovlar bilan ham chiqish

Ega: «Google'da ish qidirayotganlar nima deb yozsa ham biz chiqishimiz kerak, hozir faqat "ish topdim uz" desa chiqyapti»
(tanlov: «Hammasini»). Search Console (28 kun): faqat brend so'rovlari — sahifalar odamlar yozadigan so'zlar bilan atalmagan edi.

- Sarlavhalar odamlar yozadigan shaklda: «Toshkentda ish — yangi vakansiyalar», «Samarqandda ish», «Работа в Ташкенте»,
  «Buxgalter — ish e'lonlari va vakansiyalar» (`seo-pages/region-in.ts` — 14 ta hudud, 4 tilda «qayerda?» shakli).
- Yangi sahifalar: `/kunlik-ish`, `/tajribasiz-ish`, `/masofaviy-ish`, `/yarim-kunlik-ish` — sarlavha, foydali matn, mos
  e'lonlar (kunlik — faqat kunbay haqlilar; son faqat aniq bo'lsa), maslahatlar, savol-javob (FAQPage JSON-LD), «Ommabop
  qidiruvlar» havolalari. E'lon bo'lmasa ham foydali: «E'lon berish — bepul».
- `/maslahatlar` — 6 ta maqola: Toshkentda ish topish, tajribasiz birinchi ish, rezyume, suhbatga tayyorgarlik, kunlik ish,
  firibgar e'lonlar (Article JSON-LD). Matn o'zbekcha (kirillcha — avtomatik); ruscha/inglizcha interfeysda izoh va canonical
  o'zbekchaga. Uydirma statistika yo'q.
- `sitemap.xml` ga yangi sahifalar; pastki menyuda «Kunlik ish», «Masofaviy ish», «Tajribasiz ish», «Maslahatlar» endi shu
  sahifalarga olib boradi.

## 2026-12-04 — Yangi logotip hamma joyda

- Egasi bergan yangi belgi (to'q ko'k portfel, oq galstuk, ko'k xabar pufagi) — egasi tanlovi "A — faqat belgi": fonsiz,
  shaffof fonda. Sarlavha, chap panel, kirish, admin, hikoyalar, favicon, ilova belgilari (192/512, maskable, apple-touch),
  logo fayllari (SVG/PNG) va ijtimoiy tarmoq rasmi (`og-default`) yangilandi.
- Manba: `scripts/brand/source/ishtopdim-original.png` (asl rasm) va fonsiz `ishtopdim-mark-cut.png`
  (`scripts/brand/extract-mark.py`, OpenCV GrabCut); `build-brand.py` endi shu belgini kvadrat qilib kesadi.
- Vakansiya reklama kartasi va havola oldindan ko'rinishi (`/api/promo/vacancy/...?f=og|square|story`): eski chizilgan
  belgi o'rniga yangi belgi (oq plitada).
- `sw.js` versiyasi `v5` — o'rnatilgan ilovada eski belgilar keshdan chiqib ketadi.
- Play Market ilova belgisi va Telegram bot rasmi — egasi yangilaydi (yangi Android yig'ma, BotFather).

## 2026-12-04 — Nomzod kartasini bosganda profil darhol ochiladi

Ega: «Nomzod kartalari» (e'lon va ishchi kartalaridagidek). O'lchov (4× sekin protsessor, 120 ms tarmoq, 390 px, main bilan
yonma-yon, 3×5, ish beruvchi): «Ishchilar» ro'yxati va panel → nomzod profili (/workers/[id]) — ism **463 → 141 ms**,
**521 → 160 ms** da ko'rinadi; to'liq tayyor bo'lish vaqti avvalgidek (~0.5 s).

- `nav-preview`: yangi tur `candidate` — `WorkerCard` (ish beruvchi paneli, «Ishchilar» ro'yxati, saqlanganlar) havolasida ism,
  kasb/soha, joy, tajriba, rasm va «Hozir ish qidirmoqda»; bosilgan zahoti profil sarlavhasi shu ma'lumot bilan.
  `workers/[id]/loading.tsx` ham shuni ko'rsatadi (`CandidateLoading`). Rasm manzili faqat https yoki ilova ichidagi yo'l.
- Sessiyada bir marta bitta nomzod sahifasi JS'i oldindan yuklanadi; `?oldindan=1` ko'rish hisoblamaydi — aks holda soatlik
  cheklov (record_worker_view) tufayli ish beruvchining haqiqiy ochishi ham hisoblanmay qolardi (e2e tekshiradi).
- e2e `nav-instant.spec`: bosilgandan 0.4 s ichida ism va kasb; oldindan yuklash ko'rish emas; ochish — bitta ko'rish.

## 2026-12-04 — Qidiruv bo'limi yengilroq

Ega: «Qidiruv bo'limini yengillashtir». O'lchov (4× sekin protsessor, 120 ms tarmoq, 390 px, main bilan yonma-yon, 3×7
o'tish, Playwright izi o'chiq): Bosh sahifa → Qidiruv **413 → 366 ms** (mediana), Qidiruv → Bosh 291 → 272 ms.

- Sabab (CPU profili + modul baholash jurnali): Qidiruvni birinchi ochishda 64 ta modul baholanardi — jumladan ochilmagan
  oynalar (Radix Dialog, react-remove-scroll, aria-hidden), AI rasm oynasi (Radix belgi katakchalari, shikoyat tugmasi) va
  to'lov paneli. Endi 16 ta.
- `AiPromptBox` alohida faylda (`ai-prompt-box.tsx`): asosiy chat yozish maydoni uchun `ai-chat.tsx` ning oynalari, kartalari
  va qidiruv amallari baholanmaydi (`ai-chat.tsx` uni qayta eksport qiladi — boshqa joylar o'zgarmagan).
- `StartChat`: AI rasm (`ListingImageDraft`) va to'lov paneli (`CheckoutPanel`) — `React.lazy`; joylash savollari boshlanganda
  fonda oldindan yuklanadi (oxirgi qadamda kutish yo'q).
- `DraftGuard` (har sahifadagi Shell): qoralamalarni tekshirish sessiyada hisob bo'yicha bir marta — har o'tishda localStorage
  qayta ko'rilmaydi (hisob almashsa — yana tekshiradi; boshqa tab — use-draft.ts storage hodisasi).

## 2026-12-04 — Ishchi kartasini bosganda e'lon darhol ochiladi

Ega: «Ishchi kartasini ham» (vakansiya kartasidagidek tez). O'lchov (4× sekin protsessor, 120 ms tarmoq, 390 px, main bilan
yonma-yon, mediana 7): «Ishchi qidiryapman» natijasidan ishchi e'loniga (/listing/[id]) kasb ~0.51–0.70 s dan keyin ko'rinardi.

- **Darhol ko'rinish**: kartadagi kasb, ism, viloyat, kutilayotgan maosh va «Hozir ish qidirmoqda» — bosilgan zahoti
  /listing/[id] dagi o'rnida, qolgani skelet; haqiqiy e'lon shu joyga animatsiyasiz chiziladi. Kartalar: qidiruv natijalari,
  ixcham qatorlar, AI kartalari.
- Umumiy mexanizm: `vacancy-preview` → `nav-preview` (turlar: `vacancy`, `listing`); ma'lumot turi manzilga mos kelmasa
  ishlatilmaydi.
- **Server**: ishchi holati va sohalar e'lonning o'zi bilan bir vaqtda so'raladi (avval ketma-ket).
- **JS bo'laklari**: sessiyada bir marta bitta ishchi e'loni ham oldindan yuklanadi (vakansiyadagidek; /listing ko'rish
  hisoblamaydi).
- Natija: kasb va ism **0.13–0.17 s** da ko'rinadi (avval 0.51–0.70 s); sahifa to'liq tayyor bo'lish vaqti avvalgidek
  (mehmon ~0.52 s, kirgan ~0.6 s).
- e2e `nav-instant.spec`: sekin serverda bosilgandan 0.4 s ichida qatlamda kasb, ism va maosh; javob kelgach — haqiqiy e'lon.

## 2026-12-04 — E'lon kartasini bosganda vakansiya darhol ochiladi

Ega: «E'lon kartasini bosib ochishni tezlashtir». O'lchov (4× sekin protsessor, 120 ms tarmoq, 390 px, main bilan yonma-yon,
mediana 7): kartani bosgach lavozim ~0.63–0.82 s dan keyin ko'rinardi.

- **Darhol ko'rinish** (`vacancy-preview.tsx`): kartadagi ma'lumot (lavozim, maosh, ish beruvchi, joy) havolaning
  `data-preview` atributida; bosilgan zahoti vakansiya sahifasi shu ma'lumot bilan sahifadagi o'rnida, qolgani skelet.
  `jobs/[slug]/loading.tsx` ham shuni ko'rsatadi; haqiqiy sahifa xuddi shu joyga animatsiyasiz chiziladi (so'nib-yonmaydi).
  Kartalar: qidiruv natijalari, /jobs ro'yxati, bosh sahifa bo'limlari, AI kartalari.
- **Butun sayt bo'yicha**: ikkita CSS qoidasi (`group-has-[…]` va `body:not(:has(…)) header:has(…) … > span`) har DOM
  o'zgarishida butun sahifa uslubini qayta hisoblatardi (1062 element, 4× sekin telefonda ~80 ms — har bosish, menyu,
  bildirishnomada). Endi 11–77 element. Qaytmasligi uchun `css-perf-guard.test.ts`.
- **Server**: ish beruvchi nomi va aloqa raqami ko'ruvchi holati bilan bir vaqtda so'raladi (avval ketma-ket).
- **Navigatsiya avval ketadi**: bosishdagi qatlam havolaning o'z bosishidan (router.push) keyin chiziladi — so'rov kechikmaydi.
- **JS bo'laklari oldindan**: ro'yxat sahifasi tinchiganda sessiyada bir marta bitta e'lon sahifasi oldindan yuklanadi
  (`?oldindan=1` — ko'rishlar soniga qo'shilmaydi; e2e tekshiradi). Internetni tejash va 2G da — yo'q.
- Natija: lavozim va maosh **0.12–0.17 s** da ko'rinadi (avval 0.63–0.82 s); sahifa to'liq tayyor: mehmonda 0.75 → 0.69 s,
  0.63 → 0.57 s; kirgan foydalanuvchida 0.82 → 0.56 s, 0.65 → 0.53 s.
- e2e `nav-instant.spec`: sekin serverda ham bosilgan zahoti lavozim va maosh; haqiqiy sahifa kelgach — qatlam yo'q;
  oldindan yuklash ko'rish hisoblanmaydi (main'da yiqiladi, shu branchda o'tadi).

## 2026-12-04 — Bosish va o'tish: avtodrom12 dagidek silliq va tez

Ega: «Tugmalar bosilishi keyingi oynalarga o'tishi avtodrom12 loyihasiga o'xshagan silliq va tez bo'lsin». avtodrom12 da sahifa
bosilgan zahoti almashadi va 0.35 s da yumshoq paydo bo'ladi, ma'lumot keyin keladi. Bizda bosilgach ~0.3 s hech narsa
o'zgarmay turardi (skelet qatlami 70 ms taymerda — protsessor band bo'lsa kechikardi) va bo'limlar server javobini kutardi.

- Bosilgan zahoti javob: kontent o'rnidagi skelet qatlami taymersiz, bosishning o'zida chiziladi va 160 ms da yumshoq
  xiralashib chiqadi (`nav-progress.tsx`, `.nav-instant`).
- Yangi sahifa kontenti 220 ms da yumshoq paydo bo'ladi (`.route-in`, AppFrame) — faqat brauzer ichidagi o'tishda, birinchi
  ochilishda emas (LCP kechikmaydi); faqat shaffoflik, transform yo'q — sahifa ichidagi `fixed` panellar joyida qoladi.
  Filtr va sahifa raqami (o'sha sahifa) — animatsiyasiz. «Kamroq harakat» tanlanganda — hech biri yo'q.
- Pastki menyu bo'limlari to'liq oldindan yuklanadi (`prefetch={true}`) — bosilganda server kutilmaydi. Kesh 60 s
  (`staleTimes.static: 60`, avval 5 daqiqa): raqamlar bir daqiqadan ortiq eskirmaydi; server amallari keshni o'zi tozalaydi.
- O'lchov (4× sekin protsessor, 120 ms tarmoq, 390 px, main bilan yonma-yon, mediana 5): birinchi vizual javob
  mehmonda 180–200 → 60–80 ms, kirgan foydalanuvchida 270–310 → 70–90 ms; sahifa tayyor (kirgan): E'lonlarim 469 → 302 ms,
  Profil 509 → 346 ms, Qidiruv 552 → 424 ms. Menyudan tashqari havolalar (Talabalar) — avvalgidek (~400 ms).
- e2e: `nav-instant.spec` — bo'lim keshdan ochiladi (server so'rovisiz), kontent faqat shaffoflik bilan paydo bo'ladi,
  «kamroq harakat»da animatsiya yo'q; `motion.spec` yangi qarorga moslandi (avval: «o'tishda animatsiya yo'q»).

## 2026-12-04 — Mehmonga ☰ sayt menyusi bo'lim tanlangan bo'lsa ham

- Ega (telefon rasmi bilan): «Rasmdagidek bo'lmagan-ku» — «Ish qidiryapman»/«Ishchi qidiryapman» tanlangan mehmonda (ib_mode) yuqorida ☰ yo'q edi (2026-11-13 dan beri faqat rejim tanlanmagan mehmonga).
- Endi telefon va planshetda ☰ har bir mehmonda (`TopBar.menu`); kompyuterdagi sayt bo'limlari va «Ish joylashtirish» tugmasi avvalgidek faqat rejim tanlanmaganda (`site`). Kirgan foydalanuvchida ☰ yo'q (menyu — «Profil»da).
- e2e `home-market.spec`: rejim tanlagan mehmonda ☰ ochiladi, kirgan foydalanuvchida yo'q.

## 2026-12-04 — Tezlik, 2-bosqich: kam ishlatiladigan qismlar kerak paytda yuklanadi

Ega: «Tezlikni oshir». O'lchov: 4× sekin protsessor, 390 px, main bilan navbatma-navbat (A/B, mediana 8).

- **Telefon raqami libphonenumber'siz** (`src/lib/format/phone.ts`): O'zbekiston qoidalari (metadata v4: 9 xona, `(?:20|33|[5-9]\d)\d{7}`, "XX XXX XX XX") ichida. `normalizePhone` va `formatPhoneAsYouType("+998…")` — kutubxona bilan aynan bir xil (≈90 ming holat solishtiriladi). Kirish, chat va e'lon berish sahifalaridan ~150 KB ketdi. Boshqa davlat raqami yozish paytida guruhlanmaydi (u baribir qabul qilinmaydi); ustalar formalari boshqa telefon maydonlari kabi `phoneInputChange`.
- **Menyular** (sayt menyusi ☰, foydalanuvchi menyusi): `lazyMenu` — avval aynan shunday oddiy tugma, kursor/fokus/barmoq tekkanda Radix menyu yuklanadi, bosilganda ochiq holda qo'yiladi. Fonda oldindan yuklanmaydi (aylantirish paytida ortiqcha ish bo'lmasin).
- **To'lov oynasi** (`payment-sheet.tsx`), **Telegram kanal taklifi oynasi** (`channel-prompt-dialog.tsx`) — faqat ko'rsatiladigan bo'lganda yuklanadi; Radix oyna endi har sahifada emas.
- **Tanishtiruv** (`app-tour-gate.tsx`) — faqat u chiqishi mumkin bo'lganda (bosh sahifa va hali ko'rilmagan, yoki `?tour=1`).
- **Video-tushuntirish o'ynatkichi** (`intro-player.tsx`) — «Qanday ishlaydi?» bosilganda.
- e2e `home.spec` «tezlik» testi: suhbat kodi yo'qligi endi sahifaning o'z skriptlari bo'yicha (oldindan yuklangan /chat bo'laklari hisobga olinmaydi — vaqtga bog'liq edi).
- Natija (A→B): `/` — JS 285→245 KB, skript 414→378 ms; `/jobs` — skript 446→389 ms; `/chat` — JS 370→318 KB, TBT 195→174 ms.

## 2026-12-03 — Tezlik: umumiy qism yengillashtirildi (1-bosqich)

Ega: «Tezlik ishlash yumshoqligi huddi sendek bo'lsin», «seni nima ishlaring bo'lsa hammasini qil». O'lchov: 4× sekin protsessor, 390 px, main bilan navbatma-navbat (A/B).

- **Lug'at HTML ichida emas.** Brauzer tarjimalari (~280 KB) har sahifa HTML'i ichida kelardi (siqilganda HTML'ning ~75 %). Endi `/api/i18n/<til>-<versiya>.json` — `<head>`'da oldindan yuklanadi, bir yilga keshlanadi (versiya — mazmun xeshi), sessiyasiz (proxy ishlamaydi). Server chizishida lug'at to'g'ridan-to'g'ri. `src/lib/i18n/root.tsx`, `client-dict.ts`. Bosh sahifa HTML: 99 KB → 18 KB (gzip).
- **`@/lib/format` bo'lindi:** `core` (yengil), `phone` (libphonenumber), `date` (date-fns). Avval yuqori panel `initials` uchun butun modulni (≈190 KB) har sahifaga olib kelardi. `formatPhone`, `postedDay`, kartadagi sana (`formatDayMonth`) — kutubxonasiz, natija bir xil (testlar solishtiradi). Eslint: `@/lib/format` (hammasi) importi taqiqlangan.
- **Bosh sahifa suhbat kodini yuklamaydi:** `StartHome` alohida faylda (`start-home.tsx`), zaxira suhbat — `next/dynamic`.
- **«3 soat oldin» kutubxonasiz** (`formatRelative` → `core`): e'lon kartalari har ro'yxat sahifasida date-fns'ni yuklardi; natija date-fns bilan aynan bir xil (≈26 ming holat solishtiriladi).
- **React Query** provayderi ildizdan olindi — faqat uni ishlatadigan uch komponentda (`src/lib/query.tsx`).
- **To'lov oynasi** (`PaymentDialogHost`) — to'lov paneli faqat oyna ochilganda yuklanadi (`payment-host.tsx`).
- Natija (mediana, A→B): `/` — JS 384→294 KB, asosiy oqim band vaqti (TBT) 313→167 ms, skript 674→466 ms; `/jobs` — TBT 422→157 ms, skript 710→493 ms, HTML 119→39 KB.

## 2026-12-03 — Bosh sahifa: «Ishchi qidiryapman» / «Ish qidiryapman» — bo'limga o'tish

- Ega: «bossa bo'limga o'tsin — rolni o'zgartirsa o'tadi-ku, shunaqa bo'lib o'tsin».
- "/" sahifasida boshqa bo'lim tugmasi endi Profildagi rol almashtirishdek ishlaydi: rejim yoziladi, «Siz … paneliga o'tdingiz» yozuvi chiqadi va bosh sahifa o'sha rolda qayta chiziladi (avval suhbat ochilib, kasb so'ralardi).
- O'zi turgan bo'lim tugmasi — shu bo'limning barcha e'lonlari ro'yxati (/search).
- «Fikr» tugmasi: butun ekranli qatlam (yopilayotgan oyna foni, «Siz … paneliga o'tdingiz» yozuvi) paytidagi o'lchov tugmani ekrandan chiqarib yubormaydi; oyna yopilgach qayta o'lchanadi (CI'dagi feedback.spec uzilishi shundan edi).
- Kasb so'raydigan suhbat «Qidiruv» (/chat) bo'limidagi tugmalarda qoldi. Tanishuv matnlari (B1, B2) 4 tilda yangilandi; e2e testlar yangi xatti-harakatga moslandi.

## 2026-12-03 — Kanal posti: «📌 Lavozim:» / «📌 Kasbi:» qatori

- Telegram kanaliga chiqadigan vakansiya postida ish nomi endi alohida qatorda: «📌 Lavozim: **Elektrik**» (avval faqat «**Elektrik**» edi). Ega: «Lavozim deb, keyin elektrik desin — ajrab tursin».
- Ishchi e'loni postida ham shunday: «📌 Kasbi: **Elektrik**».
- 4 tilda kalitlar `bot.channel.position`, `bot.channel.profession`. Faqat yangi postlarga ta'sir qiladi; chiqib bo'lgan postlar o'zgarmaydi.

## 2026-12-03 · Kartalar yengilroq: Avatar holatsiz, "Hozir ishchi qidirmoqda" to'lqini 3 marta (`perf/light-cards`)

Ega: "boshla" (kartalarni yengillashtirish). O'lchov: lokal stend, 390 px, protsessor 4× sekin, /jobs 20 karta, A/B.

- `Avatar` — Radix'siz: harflar serverda, rasm bo'lsa ustidan (`loading="lazy"`, ochilmasa yashiriladi). Avval har
  avatar uchun kontekst, holat va rasmni oldindan yuklovchi effekt — ro'yxatda 20 karta; JS ishi ~15% kam (o'lchov).
- `LiveStatus` nuqtasi: to'lqin (`animate-ping`) cheksiz emas, 3 marta — 20 ta cheksiz animatsiya telefonni doim band
  qilardi: uslub hisobi −43%, asosiy oqimdagi umumiy ish −11% (bir xil build, A/B).
- Sinab ko'rilib, kiritilmadi: `content-visibility: auto` (kartalar ko'rinishga kirganda uslub ishi ko'paydi), har
  kartaga alohida Suspense (o'lchovda farq yo'q).
- Qolgani: sahifa ochilgan zahoti 1–2 s qotish asosan umumiy qobiq (yuqori panel, filtrlar, provayderlar) — kartasiz
  /jobs ham shunday; keyingi qadam — qobiqdagi mijoz komponentlarini kamaytirish.

## 2026-12-03 · «Fikr» — dumaloq tugma (B), silliqlik (`feat/smooth`)

Ega: "tezlik, ishlash yumshoqligi xuddi Claude'dek bo'lsin; «Fikr» tugmasi juda xunuk, siljishi qattiq". Tanlangani: B.

- **«Fikr» — pastki o'ng burchakda oq dumaloq tugma** (48 px, chegarali, yumshoq soya). Tilcha o'rniga.
  - Ildizda (`providers`) turadi: sahifa va skelet almashganda o'chib-yonmaydi (avval har o'tishda yo'qolib, qayta paydo
    bo'lardi — "qattiq siljish"). Qaysi sahifada chiqishini AppFrame'dagi `FeedbackAnchor` belgilaydi (admin, kirish
    oqimida — yo'q).
  - Pastga yopishgan panellar (pastki menyu, "Ariza yuborish" paneli, yozish maydoni) ustida turadi —
    `fab-position.ts`: tugma joyidan pastdan yuqoriga `elementsFromPoint` (butun sahifani aylanmasdan).
  - Pastga varaqlaganda yumshoq yashirinadi (200 ms), tepaga qaytganda chiqadi; sahifa oxirida va yozayotganda
    (klaviatura) — yashirin. Sahifa oxirida tugma uchun joy (`--fab-space`) — pastki havolalar ostida qolmaydi.
  - Suhbat ekranlarida (`/messages/[id]`, `/chat`, `/ai`) dumaloq tugma yo'q — "Yuborish"ni yopardi (CI topdi);
    «Xabar berish» u yerda ham ishlaydi. Sahifa varaqlanmasa — pastdagi tugma/maydon ustiga chiqadi (`interactiveTopUnder`).
  - Belgi (`FeedbackAnchor`) sahifa↔skelet almashinuvida bir lahza yo'qolsa ham tugma o'chmaydi (400 ms kutish).
- Arizalar va takliflar bo'limi tablari 44 px (a11y qoidasi; ma'lumot bo'lganda 36 px edi).
- **Varaqlash silliqligi:** ro'yxatdagi kartalar (e'lon, ishchi, usta, natijalar) endi ko'rinishga kirganda oldindan
  yuklanmaydi (`prefetch={false}`): varaqlaganda har karta uchun so'rov va tahlil asosiy oqimni band qilardi, internet
  ham sarflanardi; bosilganda skelet baribir darhol chiqadi. Telefonda (sensorli ekran) yuqori panel va bosh sahifa
  tugmalarida xira oyna (`backdrop-filter`) yo'q — arzon telefonlarda varaqlashni og'irlashtiradi; ko'rinishi deyarli bir xil.
  «Fikr» oynasi kodi varaqlash paytida emas, sahifa tinchiganda yuklanadi.
- O'lchov (lokal, 4× sekin protsessor, 390 px): tinch holatda varaqlash 60 kadr/s; sahifa ochilgan zahoti (1–2 s) React
  ishga tushishi hali ham sezilarli — keyingi qadam: e'lon kartalarini server komponentiga o'tkazish (kamroq JS).
- Testlar: `feedback.spec.ts` (tugma panellar ustida, sahifa almashganda o'sha element, varaqlaganda yashirinadi).

## 2026-12-03 · Ommaga chiqishdan oldingi tozalash: lotin manzillar, «Fikr» tilchasi, haftalik hisobot (`feat/launch-polish`, migratsiya 0101)

Ega: "sen qilishing kerak bo'lgan hammasini qil, professional qilib".

- **Manzillar faqat lotincha (0101).** Kirill sarlavhali e'lon, kompaniya va usta e'lonlarining manzili kirillcha edi
  (`/jobs/ҳамшира-мухаммадали-…`): Google'da foiz-kodlangan uzun havola, Telegram'da sinadi; kompaniya sahifasi esa
  umuman ochilmasdi (Next `params` kodlangan — `getCompanyBySlug` endi dekodlaydi).
  - `public.slug_translit` + yangi `slugify` (faqat `[a-z0-9-]`, tutuq belgisi olib tashlanadi: "O'qituvchi" → `oqituvchi`);
    ilovada `src/lib/slug-latin.ts` (usta e'loni manzili — xuddi shunday).
  - Eski manzillar `vacancy_slug_history`, `company_slug_history`, `master_slug_history` da (trigger — har qanday manzil
    o'zgarishida). `*_slug_redirect` funksiyalari faqat ommaga chiqqan narsaning hozirgi manzilini beradi.
  - E'lon sahifasi: eski kirill manzil `jobs/[slug]/layout.tsx` da — loading chegarasidan yuqorida, haqiqiy **308**
    (Google ham). Kompaniya va usta sahifalari, e'lon rasmi (`/api/promo/vacancy`) ham yo'naltiradi.
  - Mavjud 23 ta e'lon, 1 kompaniya (va bo'lsa, usta e'lonlari) lotin manzilga o'tkaziladi; moderatsiya, holat, muddat
    o'zgarmaydi.
- **«Fikr» tilchasi telefonda tor:** 22 px (bosish maydoni 44 px qoladi) — karta ichidagi yozuv va tugmalarni yopmaydi
  ("21 soat oldin" yopilardi). Ekran o'lchami oyna ochilgan paytda yoziladi (klaviatura kichraytirmasdan oldin).
- Google orqali kirish sozlamasi: Supabase bir lahza javob bermasa, oxirgi ma'lum qiymat (tugma o'chib qolmaydi, logda xato yo'q).
- Haftalik hisobot (rejalashtirilgan vazifa, dushanba 08:35): raqamlar, firibgarlik belgilari, fikrlar — faqat o'qish.
- Bosh sahifa tezligi tekshirildi: mehmon uchun `/` va `/jobs` bir xil (~30–40 ms TTFB, lokal); prod'dagi farq — kirgan
  foydalanuvchilar ulushi va sovuq ishga tushish. Kod o'zgarmadi.
- Testlar: `slugs.test.sql`, `slug-latin.test.ts`, `slug.test.ts`, `masters/slug.test.ts` (lotin), `latin-slugs.spec.ts`;
  `security_hardening`: anon ro'yxatiga 3 ta yo'naltirish funksiyasi (faqat manzil qaytaradi). `APPLIED_UNTIL = 100`.

## 2026-12-02 · «Fikr»: joyini barmoq bilan ko'rsatish va xatoda «Xabar berish» (`feat/feedback-context`, migratsiya 0100)

Ega: "nima yoqmagani, qayerni o'zgartirish kerakligini qanday bilamiz — biror tugma yoqmasa, ishlamasa, tasvirlashga
vaqti ketadi". Tanlangani: «Joyini ko'rsatish» va xatoda «Xabar berish»; hamma xabarga qurilma ma'lumoti o'zi qo'shiladi.

- «Joyini ko'rsatish»: oyna yopiladi, odam ekrandagi joyga bosadi (sahifadagi tugma ishlamaydi, sahifani surish mumkin).
  Brauzerning o'zida ko'rinib turgan ekran rasmi olinadi (`modern-screenshot`, faqat shu tugmada yuklanadi), bosilgan joy
  qizil doirada; joy nomi («Barcha filtrlar») ham yoziladi. Rasmda kiritilgan matnlar va telefon raqamlar yashiriladi.
  Rasm/joy bo'lsa — matn ixtiyoriy.
- Xato xabarida «Xabar berish» (fikr oynasi sahifada bo'lsa): bosilsa, oyna «Shikoyat» va xato matni bilan ochiladi.
- Avtomatik: telefon/planshet/kompyuter, Android ilova / Telegram / sayt, ekran o'lchami, brauzer (server), internet
  holati, oxirgi 15 daqiqadagi 5 ta xato (xato xabarlari, javob bermagan server amallari, sahifa skripti xatolari).
- `0100_feedback_context.sql`: `feedback.context` (jsonb, 8 KB gacha), `shot_path`; matn — rasm/joy/xato bo'lsa ixtiyoriy;
  yopiq `feedback` bucket (faqat JPEG, 1 MB, siyosat yo'q — faqat server kaliti).
- Admin panel: xato, bosilgan joy, rasm (`/admin/feedback/shot/[id]` — RLS orqali `reports.view`, keshlanmaydi), qurilma,
  oxirgi xatolar. Bildirishnoma/Telegram: matn bo'lmasa — xato yoki joy, "rasm bilan".
- Maxfiylik siyosati (4 til): qurilma turi, oxirgi xatolar va ekran rasmi haqida qator.
- Testlar: `feedback.spec.ts` (joyni ko'rsatish → rasm, faqat admin ko'radi; xato → «Xabar berish»), SQL testlari,
  `schema.test.ts`, `mask.test.ts`, `feedback-bus.test.ts`. `gen-prod-pending`: `APPLIED_UNTIL = 99`.

## 2026-12-02 · Taklif va shikoyat — har sahifada «Fikr» (`feat/feedback`, migratsiya 0099)

Ega: "taklif va shikoyat uchun oyna bo'lsin, har bitta oynada — bizga odamlarning taklifi, shikoyati muhim". Joyi — ega
tanlagan C varianti: o'ng chetda kichik «Fikr» tilchasi (tugma va matnni to'smaydi). Bildirishnoma — admin panel + Telegram.

- `0099_feedback.sql`: `feedback` jadvali. Yozish faqat server kaliti bilan (mehmon ham yuboradi). O'qish — `reports.view`,
  holatni o'zgartirish — `reports.resolve` (ikki bosqichli kirish). SQL testi: `supabase/tests/feedback.test.sql`.
- `features/feedback`: tilcha (AppFrame — har sahifada, skeletdan tashqari) va oyna: Taklif / Shikoyat, matn (3–2000),
  ixtiyoriy aloqa. Server amali: soatiga 5 ta (foydalanuvchi yoki IP), spam tuzog'i, sahifa yo'li saqlanadi.
- Tilcha yengil: bosish maydoni 44 px (ko'rinadigani 36 px), oyna (`feedback-sheet`) alohida bo'lak — sahifa tinchiganda
  yoki bosilganda yuklanadi, sahifaning ishga tushishini kechiktirmaydi; yopilganda fokus tilchaga qaytadi.
- e2e: `detail-pages` — "birinchi ekran" chegarasi faqat keng pastki panellardan (chetdagi tor tilcha emas);
  `nav-instant` — sahifa ishga tushgach bosiladi (skriptlar yuklanmasdan bosish — oddiy to'liq o'tish).
- Adminlarga (super_admin, admin, `reports.view` berilganlar) bildirishnoma: «Yangi taklif / shikoyat» + parcha, Telegram'ga
  fon ishi yuboradi.
- Admin panel: «Taklif va shikoyatlar» (`/admin/feedback`) — Yangi / Ko'rildi / Hal qilindi, yon menyuda soni.
- Maxfiylik siyosatiga qator qo'shildi (4 til), sana 2026-12-02.
- `gen-prod-pending`: `APPLIED_UNTIL = 98` (0098 prod'da bor), `pending.sql` — faqat 0099.
- Testlar: `e2e/specs/feedback.spec.ts`, `src/features/feedback/schema.test.ts`.

## 2026-12-02 · Audit 2: fon ishi har daqiqada bazani band qilardi, qidiruv bo'shliqlari (`fix/audit-2`)

Ega: "audit qil — qotayotgan, xato berayotgan joylarni top, qulaylik ko'paytir". Vercel (48 soat), Supabase loglari
(24 soat) va `pg_stat_statements` (3 kun) ko'rib chiqildi.

**Qotish (baza yuklamasi):**
- Moslik 2026-11-22 da o'chirilgach, `match_jobs` navbati to'lib qoldi (31 ta, ishlanmaydi). pg_cron dispatcheri "ish bor" deb
  har daqiqada `/api/cron/tick` ni chaqirardi: 48 soatda 3417 marta, p95 2,5 s. Har chaqiruv: moderatsiya (`moderation_claim`
  1442/kun, o'rtacha 224 ms), sozlamalar (`app_settings` 6185/kun, shundan ~5900 tick'dan), kanal, Google ping. Endi tick
  navbatdagi moslik vazifalarini "bajarildi (moslik o'chirilgan)" deb yopadi, dispatcher faqat haqiqiy ish bo'lsa chaqiradi.
- Google/Yandex ping holati o'zgarmagan bo'lsa bazaga yozilmaydi (avval har tick'da upsert).
- E'lon egasiga Telegram xabari: allaqachon yuborilganlar bitta so'rov bilan o'tkaziladi (avval har qadamda qayta insert →
  kuniga ~1080 ta 409 javob).
- `/api/e` (statistika hodisasi): foydalanuvchi ID'si JWT'dan, profil so'rovisiz (`getSessionUserId`).

**Qidiruv:**
- "haydovchi" kabi sohaning o'z nomi B toifa bo'limiga torayardi (taxallus) — bo'limsiz haydovchi vakansiyalari chiqmasdi. Endi
  butun soha; "B toifali haydovchi" — avvalgidek B toifa (`li` qo'shimchasi qo'shildi).
- /jobs bo'sh natijada: imlo xatosi ("oshpas" → Oshpaz) va ikkinchi yozuv ("psixolog" → «Психолог») bilan qayta urinadi.
  Topilsa — o'sha natijaga, "«…» — tushundim" qatori bilan (`jobs/text-fallback.ts`).
- Kasb tanlanganda bo'sh yo'nalishlar ro'yxati yopiq (avval ochiq turib, natijalarni pastga surardi).

**Ma'lumot (egaga aytildi, o'zgartirilmadi):** ikki faol «Nonvoy» (Baraka; biri masofaviy, tavsifi 12 belgi); 7 ta vakansiya
nomi kirillda, havolalari ham kirillda (slug bazada yasaladi — o'zgartirish migratsiya talab qiladi).

Testlar: `e2e/specs/search-fallback.spec.ts`, `matches.spec.ts` (navbat yopiladi), `understand.test.ts`,
`text-fallback-core.test.ts`.

## 2026-12-02 · Ilova tekshiruvi: mayda kamchiliklar tuzatildi (`fix/app-polish`)

Ega: "ilova qulay, professional ko'rinishda, xatolarsiz bo'lishi kerak". Prod telefon ko'rinishida (375 px) ko'rib chiqildi:
bosh sahifa, ishlar ro'yxati, vakansiya, kasblar, kompaniyalar, kirish, profil. Konsol xatosi yo'q, serverda jiddiy xato yo'q.

- `/jobs` kartasi: maosh ham, grafik ham "kelishiladi" bo'lsa, «Kelishiladi» ikki marta chiqardi. Endi grafik yozilmaydi
  (qidiruv kartasi bilan bir xil).
- Logotipsiz kompaniya belgisi (Avatar): harflar endi serverda chiziladi. Ilgari Radix ularni faqat JS yuklangach
  ko'rsatardi, sekin internetda kompaniyalar ro'yxatida bo'sh to'rtburchaklar turardi.
- Kirish oynasi: Google tugmasi serverda chiziladi (brauzer belgisi bo'yicha). Ilgari u JS yuklangach paydo bo'lib, telefon
  havolasini pastga surardi. Google tugmasi yo'q joyda (WebView, Instagram) sarlavhada Google aytilmaydi: "Telegram orqali
  bir bosishda".
- Mehmon "Profil" bo'limi matni: "Profilingiz, arizalaringiz va e'lonlaringiz shu yerda bo'ladi".
- Testlar: `e2e/specs/app-polish.spec.ts`, `google-login.spec.ts` (server HTML'ida tugma; WebView'da yo'q).
## 2026-12-02 · Google/Telegram havolasi brauzerda sayt bo'lib ochiladi (`fix/links-open-site`)

- Ega: Google natijasidagi ishtopdim.uz bosilsa, telefonda o'rnatilgan ilova ochilardi. Endi havola brauzerda sayt bo'lib
  ochiladi, ilova esa faqat o'z belgisidan ochiladi.
- `assetlinks.json` ga Android 15+ ning dinamik qoidasi qo'shildi (`dynamic_app_link_components`: hamma manzil chiqarilgan).
  Bog'lanish o'zgarmagan, shuning uchun ilova brauzer panelisiz ishlayveradi. Android 14 va eskisida foydalanuvchi ilova
  sozlamasida «Havolalarni ochish»ni o'chiradi. Qaytarish: `OPEN_LINKS_IN_APP = true` (`src/lib/asset-links.ts`).
- Test: `src/lib/asset-links.test.ts`.

## 2026-12-02 · Frankfurt: holat va qayta ko'chirishdan himoya (`docs/frankfurt-status`)

2 kundan keyingi rejali tekshiruv natijasi. Prod'da jiddiy xato yo'q, pg_cron 11/11 ishlayapti (pg_net javoblari 200),
zaxira muvaffaqiyatli, yangi kirishlar bor.

- `docs/FRANKFURT_MIGRATION.md`: «Holat» bo'limi qo'shildi — ko'chirish 2026-11-30 da bajarilgan, eski loyiha pauzada,
  tekshiruv natijalari yozilgan.
- `region-migrate.yml` (o'chirilgan workflow): `SUPABASE_DB_URL` endi yangi loyihaga qaraydi. Shuning uchun himoya
  qo'shildi: eski manzil eski ref'ga qarashi, yangi ref'ga qaramasligi va `NEW_SUPABASE_DB_URL` bilan bir xil
  bo'lmasligi shart, aks holda ish to'xtaydi. Workflow qayta yoqilsa ham yangi baza o'zini tozalab, o'zidan qayta
  yozolmaydi.

## 2026-12-02 · Silliq harakat: sichqonchada ham, bosganda ham (`fix/smooth-motion`)

Ega: "sichqonchani olib borganda silliq yurmayapti — hamma joyi yumshoq, silliq ishlasin, bosilsa ham". Sabab — CSS
o'tish ro'yxati. Tailwind v4'da siljish `transform` emas, alohida `translate` xossasi. Kartadagi
`transition-[transform,…]` siljishni o'tishsiz qoldirardi, shuning uchun karta sakrab ko'tarilardi. Bundan tashqari,
`press` (bosilganda kichrayish) bilan birga yozilgan `transition-colors` uning ro'yxatini almashtirardi: saytdagi barcha
`Button`larda va bosh sahifa plitalarida kichrayish hamda ko'tarilish sakrab bo'lardi. Migratsiya yo'q.

- `globals.css`: `.press` endi `opacity` ni ham silliq o'zgartiradi. `.lift` (bosiladigan karta) — ko'tarilish, soya,
  chegara va kichrayish 200 ms da o'zgaradi, bosilganda karta 0,99 gacha kichrayadi. «Harakatni kamaytirish» yoqilgan
  bo'lsa, siljish ham, kichrayish ham bo'lmaydi.
- `press` bilan birga yozilgan `transition-colors` va `transition-transform` olib tashlandi: `Button`, `fold`,
  `save-button`, `social-links`, kompaniyalar ro'yxati, `mode-chooser`, `hero`, `welcome-language`, chat tugmalari,
  `start-tile`.
- Bosh sahifa plitalari («Ishchi qidiryapman», «Ish qidiryapman», «E'lon berish») sichqonchada 1 px ko'tarilib soya oladi
  (`lift-sm`). Bosh sahifa kartalari `.lift` dan foydalanadi, sarlavha rangi silliq ko'karadi.
- Sinovlar: `motion.spec.ts` (tugma va plitada kichrayish, siljish, rang va soya o'tish bilan), `home.spec.ts` (kartada
  ham).

## 2026-12-02 · Bosh sahifa kartalari: tartibli, butun karta bosiladi, sichqonchada harakat (`fix/home-cards`)

Ega bosh sahifaning kompyuterdagi rasmini yubordi. U uchta muammoni aytdi: kartalar "tartibli emas" (bitta kartada katta
rasm bor, qolganlarida yo'q — qatorlar notekis); e'lon faqat «Ko'rish» tugmasidan ochiladi, kartaning o'zidan ochilmaydi;
sichqoncha ustiga kelganda harakat yo'q. Ikki variant ko'rsatildi (A — katta rasm o'rni, B — ixcham). Ega B ni tanladi.
Migratsiya yo'q.

- `ai-cards.tsx`: **butun karta bosiladi.** Sarlavha havolasi `::after` bilan kartani to'liq qoplaydi, saqlash va
  «Ko'rish» tugmalari uning ustida turadi. Klaviaturada fokus halqasi kartaning chetida ko'rinadi.
- **Sichqoncha ustiga kelganda** karta 2 px ko'tariladi, soyasi kuchayadi, chegarasi va sarlavhasi ko'karadi. Qurilmada
  «harakatni kamaytirish» yoqilgan bo'lsa, karta siljimaydi.
- **Bosh sahifa to'ri (B — ixcham).** Katta banner o'rniga sarlavha yonida 56 px plita turadi: rasm bo'lsa rasm, bo'lmasa
  kasb sohasining belgisi. Kartalar to'rda cho'ziladi (avvalgi `items-start` olib tashlandi), shuning uchun bir qatordagi
  kartalar bir xil balandlikda bo'ladi va «Ko'rish» pastda turadi. Chatdagi (tor ustun) kartalar avvalgidek: rasm bo'lsa,
  tepada banner.
- Sinov: `home.spec.ts` — rasm va belgi plitalari, bir qatordagi balandlik, sichqonchada siljish, kartaning bo'sh joyini
  bosganda e'lon ochilishi.

## 2026-12-02 · Ish beruvchi rejimida «Profil» — ish beruvchi profili (`fix/employer-profile`)

Ega ish beruvchi rejimida Profil → ✏️ ni bosdi va ishchi rezyumesini ko'rdi (kasb, umumiy tajriba, ish tajribasi,
ko'nikmalar, «Qayerlarda ishlay olasiz»). U so'radi: "Ish beruvchining profili shunaqa bo'lishi kerakmi?" Yo'q.

Sabab: tahrirlash havolasi joriy rejimga emas, ishchi profili bor-yo'qligiga qarab tanlanardi. Egada ham ishchi e'loni bor
(sinab ko'rgan), shuning uchun ish beruvchi rejimida ham rezyume ochilardi. Migratsiya yo'q.

- `cabinet-page.tsx`: ish beruvchi rejimida ✏️ → `/company/settings`. U yerda ish beruvchi profili: ism, telefon,
  manzil, o'zi haqida va kompaniya. Ish izlovchi rejimida avvalgidek `/profile/edit`.
- `/profile/edit`: ish beruvchi rejimida (ishchi e'loni bo'lsa ham) → `/company/settings`.
- `/profile`: ish beruvchi rejimida avval ish beruvchi kartasi ko'rinadi, rezyume ko'rinmaydi.
- Tasdiqlash o'chiq (ega 2026-12-01 o'chirgan) bo'lsa, quyidagilar ko'rinmaydi: ish beruvchi profilidagi «Tasdiqlash»
  bo'limi (hujjat yuborish formasi), kompaniya sozlamalaridagi «Tasdiqlash» tabi, bosh paneldagi «Tasdiqlanmagan» belgisi
  va «Tasdiqlash» havolasi. Avval yuborilgan so'rov yoki holat bo'lsa, ular ko'rinib turadi.
- Profil: «E'loningizda telefon raqam yo'q» eslatmasi ishchi e'loni haqida, shuning uchun u faqat ish izlovchi rejimida
  ko'rinadi.
- Sinovlar:
  - `cabinet.spec.ts`: ikkala profili bor odam ish beruvchi rejimida rezyume va hujjat formasini ko'rmaydi, ish izlovchi
    rejimida rezyumeni ko'radi.
  - `audit-2026-10-31.spec.ts`: tasdiqlash oqimi sinovida sozlama yoqiladi.
- CI: `npm audit` yangi zaiflik topdi — minimatch (high, GHSA-cf2h-pxjq-68xw). U `@sentry/nextjs` → `glob` orqali
  keladi va faqat build paytida ishlaydi. `package-lock.json` da glob 14.0.7 ga, minimatch 11.0.10 ga yangilandi.
  Boshqa paketlar o'zgarmadi.

## 2026-12-01 · AI belgisi — binafsha-ko'k va yengil harakat (`feat/ai-indigo`)

Ega: "sun'iy intellekt belgisi g'alati rangda — qimirlab turadigan qilib, rangini ideal qil". Ikki variant ko'rsatildi
(A — brend ko'ki, B — binafsha-ko'k). Ega B ni tanladi. Migratsiya yo'q.

- `globals.css`: AI tokenlari to'q sariqdan binafsha-ko'kka o'tdi. Yorug' mavzuda: `--ai` #4f46e5, `--ai-soft` #eef2ff,
  `--ai-bright` #a5b4fc. Qorong'i mavzuda: `--ai` #818cf8, ustidagi matn to'q. AI rangi ishlatilgan hamma joy
  o'zgardi: AI belgisi, «Yordamchi» tugmasi, «AI bilan vakansiya» sarlavhasi va «Yangi» belgisi.
- Uchqun 2,6 soniyada bir marta yengil jimirlaydi (`.ai-orb > svg`, `.ai-twinkle`; yuqori menyudagi «Yordamchi» ham).
  Qurilmada «harakatni kamaytirish» yoqilgan bo'lsa, uchqun qimirlamaydi.
- Sinov: `brand-contrast.test.ts` — AI juftliklari AA dan o'tadi.

## 2026-12-01 · Tezlik: bitta bosishda bazaga 4 baravar kam so'rov; nonvoy uchun «Nonvoyxona» (`perf/fewer-db-calls`)

Ega: "baza juda sekin, qotib ishlayapti — har tugma bosilganda". O'lchov ikki sababni ko'rsatdi. Birinchisi — Supabase
bepul (Nano: 0,5 GB, umumiy protsessor): bir vaqtda 15–20 so'rov kelsa, oddiy so'rov ham 1–6 soniya navbatda turadi.
Ikkinchisi — kodning o'zi bitta bosishda bazaga juda ko'p murojaat qilardi. Bu PR ikkinchisini tuzatadi. Migratsiya yo'q.

- **Sessiya — 1 so'rov.** `getSession` profil, rollar, ishchi va ish beruvchi profili hamda admin qatorini endi bitta
  PostgREST so'rovida oladi (ichma-ich tanlov, aniq FK bilan). Avval 5 ta alohida so'rov edi. RLS avvalgidek ishlaydi.
- **Rejim cookie'si.** `chooseMode` cookie'ni faqat qiymat o'zgarganda yozadi. Cookie yozilsa, Next butun sahifani qayta
  chizadi va oldindan yuklangan sahifalarni tashlab yuboradi.
- **Ortiqcha `router.refresh()` olib tashlandi.** Rejim o'zgarganda server amali sahifani o'zi yangilaydi, ikkinchi
  marta chizish shart emas. O'zgargan joylar: `guided.ts` (`commitRole`), `mode-switch`, `mode-gate`, `mode-chooser`.
- **/chat.** Bosh sahifadan qidiruv yoki tugma bilan kelinganda (`?q=`, `?start=`, `?post=`) darhol suhbat ochiladi.
  Shuning uchun ko'rinmaydigan "eng yangi e'lonlar" bazadan so'ralmaydi.
- Stendda o'lchandi: ish beruvchi «Ish qidiryapman»ni bossa, bazaga so'rovlar 60 tadan 16 taga tushdi (Auth so'rovlari
  hisobga olinmagan — prod'da JWT lokal tekshiriladi). Bosh sahifa ochilishida 21 tadan 7 taga tushdi.
- **Nonvoy (ega: "ish qayerda — nonvoyxonada ham qo'sh").** Ovqatlanish sohasidagi «Qayerda ishlaydi?» savoliga
  «Nonvoyxona» varianti qo'shildi: ish beruvchida ham, ishchida ham. `extraOptionsFor` nonvoy, tandir nonvoy, somsa
  ustasi va qandolatchida uni birinchi qo'yadi. Gapdagi «nonvoyxona» yoki «пекарня» so'zidan javob o'zi tanlanadi.
  Savol sarlavhasi «Qanday ovqatlanish joyi?» edi, endi «Qayerda ishlaydi?».
- Sinovlar: `requirements.test.ts` (nonvoy).

## 2026-12-01 · Bosh sahifa — oq kartalar, bitta ko'k tugma; kirish — bitta oyna (`feat/simple-login-home`)

Ega bosh sahifa va kirish oynasining rasmini yubordi: "sayt professional emas", "kirishda yozuvlar ko'p, soddalashtir".
U ikkita variantni tanladi: bosh sahifada «A — oq, bitta ko'k», kirishda esa rol oynasi olib tashlanadi. Migratsiya yo'q.

- **Bosh sahifa:** uchta tugma `look="flat"` (`start-tile.tsx`) bilan chiziladi — nur, shisha va gradient yo'q.
  «Ishchi qidiryapman» va «Ish qidiryapman» — oq karta, chegara va rangli belgi. «E'lon berish» — bitta to'liq ko'k tugma
  (avval sariq edi). Sarlavha biroz kichraydi (`text-3xl sm:text-4xl`). Oxirgi e'lonlar 6 ta: kompyuterda 3 ustun,
  telefonda 3 ta.
- **Kirish (`/auth`):** rol oynasi («Ish yoki ishchi qidiryapsizmi?») endi so'ralmaydi — darhol kirish usullari. Yangi
  foydalanuvchidan rol keyingi oynada, ism bilan birga so'raladi (`/start/salom`). Qaytgan foydalanuvchi oxirgi rolida
  ochiladi. Eski `?role=1` havolalari ham shu oynani ochadi.
- Tugmalarda faqat nomi qoldi («Telegram orqali kirish», «Google orqali kirish»). Sarlavha ostida bitta qator: «Telegram
  yoki Google bilan bir bosishda — kod va parolsiz.» Telegram bor joyda telefon raqam orqali kirish oddiy havola bo'lib
  turadi.
- `phoneLoginHref` endi rolni qabul qilmaydi. `role=1` quyidagi joylardan olib tashlandi: Google qaytish yo'li,
  «Ariza yuborish», raqam oynasining «Orqaga» havolasi, `/start/rol`.
- Sinovlar: `auth-links.test.ts`; `entry-flow.spec.ts` (bitta oyna: rol sarlavhasi yo'q, bitta havola, eski `?role=1`),
  `chat-flow.spec.ts` (oq kartalar, ko'k «E'lon berish»), `google-login.spec.ts`, `admin-password.spec.ts`.

## 2026-12-01 · Google natijasida sayt nomi va logotip; /jobs sarlavhasi va tavsifi (`feat/google-appearance`)

Ega Google natijasining rasmini yubordi: "ko'rinishini professionallashtirish kerak". Natijada sayt nomi o'rnida
«ishtopdim.uz», logotip o'rnida globus belgisi chiqqan, /jobs tavsifi esa sahifa matnidan tartibsiz olingan. Migratsiya yo'q.

- **Sabab:** bosh sahifa StartHome'ga o'tgach WebSite va Organization belgilari yo'qolgan edi — ular faqat ishlatilmaydigan
  `landing/home-page.tsx` da qolgan. Google sayt nomini va logotipni asosan shulardan oladi.
- `features/seo/site-jsonld.tsx` (yangi): WebSite (nom «Ish topdim», muqobil nomlar, url — bosh sahifa) va Organization
  (logotip 512×512, rasmiy ijtimoiy tarmoqlar). `(home)/page.tsx` ga qo'yildi.
- /jobs: sarlavha «Ish va vakansiyalar O'zbekistonda» (ru «Работа и вакансии в Узбекистане»). Tavsif aniq son bilan:
  «O'zbekiston: 22 ta faol vakansiya — …». Butun ro'yxat hech qachon noindex emas.
- Favicon joyida (16/32/48, `/icons/favicon-48.png`, 192, 512). Yangi domen uchun Google uni o'zi keyinroq yuklaydi.
- Sinovlar: `site-jsonld.test.ts`; `seo-search.spec.ts` (bosh sahifadagi belgilar, logotip va favicon ochiladi, /jobs
  sarlavhasi va tavsifi).

## 2026-12-01 · Google Indexing API — kalitsiz ulanish (`feat/google-keyless`)

Ega: "JSON kalitni sen kirib qilib ber". Maxfiy kalitni Claude yaratmaydi va hech qayerga kiritmaydi. Shuning uchun
kalitning o'zi kerak bo'lmaydigan yo'l tanlandi: Vercel OIDC → Google Workload Identity Federation. Migratsiya yo'q.

- `search-ping/core.ts`: `parseFederated`, `stsExchangeRequest`, `impersonationRequest`, `jwtIssuer` (xato tashxisi
  uchun faqat `iss`; token logga yozilmaydi).
- `search-ping/ping.ts`: Google tokeni ikki yo'l bilan olinadi. Asosiysi — federatsiya (`GOOGLE_WIF_AUDIENCE` +
  `GOOGLE_INDEXING_SA_EMAIL`). Zaxira — eski JSON kaliti. Vercel OIDC tokeni so'rov kontekstidan (`x-vercel-oidc-token`)
  yoki `VERCEL_OIDC_TOKEN` dan olinadi, paket qo'shilmadi. Cron marshrutlari (`/api/cron/tick`, `/api/cron/search-ping`)
  sarlavhani o'zi uzatadi.
- Google Cloud va Vercel env sozlandi (`docs/PLAY_MARKET.md` §5).
- Sinovlar: `ping.test.ts` (OIDC → STS → impersonation → Indexing; token yo'q; STS 5xx/400 — holat va log),
  `core.test.ts`.

## 2026-12-01 · Ishchi e'loni: 4 qadamdan 2 qadamga (`feat/worker-post-2-steps`)

Ega: "2 qadam" varianti. Avval: Kasb → Joy → O'zingiz haqingizda → Tekshirish. Migratsiya yo'q.

- **1/2 Kasb va joy:** joy kasb bilan bitta oynada, kasb tanlangach ostida ochiladi (silliq o'tish, `prefers-reduced-motion`
  hurmat qilinadi). «Kasbim topilmadi» ham shu oynada qoladi.
- **2/2 O'zingiz haqingizda va «E'lonni joylash»:** tepada «Kasb va joy: Buxgalter · Toshkent shahri» qatori. Alohida
  «Tekshirish» qadami yo'q: e'lon rasmi, kanal va raqam eslatmalari, kirish haqidagi ogohlantirish shu qadam oxirida.
  AI yordamchi tayyorlagan e'lon ham shu qadamda ochiladi, yetishmayotgan maydon bosilsa o'sha maydonga o'tadi.
- Eski havolalar (`?step=3/4`) va qoralamadagi eski qadam 2-qadamga tushadi (`useStep` chegarasi). Kabinetdagi «raqam
  yo'q» havolasi `step=2`.
- Sinovlar: 13 ta e2e fayl yangi oqimga moslandi (`post-forms` — «1/2 — Kasb va joy», joy shu oynada, «2/2»).

## 2026-12-01 · Kasb sahifalari: 3 ta e'londan — Google uchun alohida sahifa (`feat/seo-profession-pages`)

Google rejasi, 4-ish: «Quruvchi ishi», «Buxgalter ishi Toshkent» kabi so'rovlar uchun. Migratsiya yo'q.

- `/jobs?category=…&profession=…`: kamida 3 ta faol e'lon (`PROFESSION_PAGE_MIN`) bo'lsa — o'z canonical'i, sarlavhasi
  («Buxgalter — ish, Toshkent shahri»), h1 va tavsifi («Buxgalter: 3 ta faol vakansiya — …»), sitemap'da ham bor.
  Kam bo'lsa — canonical soha sahifasiga (1–2 e'lonli sahifa vakansiya sahifasining takrori, Google uchun juda bo'sh).
- «soha + kasb» bitta filtr hisoblanadi: «kasb + hudud» sahifasi noindex bo'lmaydi.
- Hozir prod'da hech bir kasbda 3 ta e'lon yo'q (eng ko'pi 2), shuning uchun yangi sahifa yo'q. E'lonlar ko'paygach o'zi
  ochiladi.
- Sinovlar: `listing-seo.test.ts` (`professionPagesWithJobs`), `seo-search.spec.ts` (1 ta → canonical soha; 3 ta →
  o'z canonical'i, tavsif, kasb + hudud indekslanadi).

## 2026-12-01 · Ruscha sahifalar tekshirildi; ro'yxat sahifasi h1'i mavzuga mos (`fix/ru-pages`)

Google rejasi, 3-ish. 11 ta ommaviy sahifa `?lang=ru` bilan tekshirildi (`html lang`, sarlavha, tavsif, canonical, h1,
ko'rinadigan matn): interfeys to'liq ruscha, o'zbekcha faqat foydalanuvchi yozgan e'lon matnida. Migratsiya yo'q.

- `/jobs` sahifalarining h1'i hammasida bir xil edi («Ish qidirish» / «Поиск работы»). Endi sarlavha bilan bir xil va mavzuga
  mos: «Ish: Toshkent shahri — vakansiyalar», «Работа: Ташкент — вакансии», «Строительство — работа и вакансии»
  (`jobsListTitle`, `features/jobs/metadata.ts`). h1 layout'dan sahifaga ko'chdi (layout `searchParams` ni bilmaydi);
  ko'rinish o'zgarmadi (sr-only).
- Sinov: `seo-search.spec.ts` (h1 — bitta, uz/ru, `html lang="ru"`).

## 2026-12-01 · Soha va hudud sahifalari: bo'shlari yashirildi, tavsifda aniq son (`feat/seo-listing-pages`)

Google rejasi, 2-bosqich. Sitemap'da 38 soha va 14 hudud sahifasi bo'lgan, ko'pi bo'sh (prod'da 20 e'lon 13 soha va
5 hududda). Bo'sh sahifa Google oldida saytga zarar qiladi. Migratsiya yo'q.

- `/jobs?category=…` va `/jobs?region=…`: 0 ta e'lon — `noindex` va sitemap'da yo'q; e'lon chiqishi bilan o'zi qaytadi
  (`features/jobs/listing-seo.ts`). Hudud sahifasi masofaviy e'lonlarni ham hisoblaydi — qidiruv bilan bir xil.
- To'la sahifa tavsifi: «Toshkent shahri: 15 ta faol vakansiya — Quruvchi, Hamshira, Sartarosh va boshqalar. Maosh, grafik
  va tuman bo'yicha tanlang.» (uz/ru/en/oz). Son va nomlar sahifadagi natijadan: `searchVacancies` so'rov ichida bir marta
  (React `cache`), metadata uchun qo'shimcha so'rov yo'q.
- Sinovlar: `listing-seo.test.ts`, `seo-search.spec.ts` (bo'sh soha — noindex; e'lon qo'shilgach — indeks, tavsifda son).

## 2026-12-01 · Sitemap Google uchun to'g'ri XML (`fix/sitemap-xml`)

Search Console 30-noyabrda yuborilgan `sitemap.xml` ni "Ошибка разбора, строка 114" bilan rad etgan — 0 sahifa topilgan.
Sabab: Next.js `<loc>` va hreflang `href` ni escape qilmaydi, `?category=it&lang=ru` dagi xom `&` XML'ni buzgan. Migratsiya yo'q.

- `sitemapUrl()` (`src/lib/seo.ts`): kirillcha slug'lar foiz-kodlanadi, `&` → `&amp;` (va boshqa XML belgilari).
  `sitemap.ts` dagi barcha manzillar shu orqali o'tadi.
- Sinovlar: `seo.test.ts` (escape va kirillcha slug), `seo-search.spec.ts` (brauzer XML'ni xatosiz o'qiydi, xom `&` yo'q,
  ikki marta escape ham yo'q).
- Chiqqandan keyin: Search Console'da sitemap qayta yuboriladi.

## 2026-12-01 · Google va Yandex: vakansiyalar darhol bildiriladi, bosh sahifa sarlavhasi, JobPosting (`feat/search-week1`)

Ega: "odamlar «ish kerak» deb izlasa bizning sayt chiqsin — 1-bosqichdan boshla". Migratsiya yo'q.

- **Indekslash xabarnomasi** (`features/search-ping`): oxirgi yugurishdan beri o'zgargan vakansiyalar — faol bo'lsa
  URL_UPDATED, yopilgan / muddati o'tgan bo'lsa URL_DELETED. Fon tick'ida (yangi e'lon tasdiqlangan zahoti) va kuniga
  bir marta (`/api/cron/search-ping`, Vercel cron 03:17 UTC). Holat — `app_settings.search_ping_state` (ommaviy emas);
  faqat vaqtinchalik xatoda (tarmoq, 5xx) qayta urinadi, 4xx'da oldinga suriladi. Lokal manzilda o'chiq.
  - IndexNow (Yandex; Bing bilan ulashiladi): env `INDEXNOW_KEY` (prod'da qo'yildi), kalit fayli `/indexnow-key.txt`.
  - Google Indexing API: env `GOOGLE_INDEXING_SA_JSON` (xizmat hisobi, egasi qo'yadi — `docs/PLAY_MARKET.md` §5),
    RS256 JWT → token; kuniga ≤180.
- **Bosh sahifa sarlavhasi va tavsifi** odamlar yozadigan so'zlar bilan: «Ish kerak? Vakansiyalar Toshkent va
  O'zbekiston — Ish topdim», ruscha «Работа в Ташкенте и Узбекистане — вакансии».
- **JobPosting:** tavsif HTML'da (paragraf, ro'yxat, sarlavha, qalin — `descriptionToHtml`, hammasi escape);
  `directApply` — halol `false` (ariza uchun avval kirish kerak).
- Testlar: `search-ping/core.test.ts`, `ping.test.ts` (holat: 5xx — joyida, 4xx — oldinga, lokal — o'chiq),
  `description.test.ts`; e2e `seo-search.spec.ts` (JobPosting maydonlari, muddati o'tsa yo'q, kalit fayli 404),
  `home-market.spec.ts` (yangi sarlavha).

## 2026-12-01 · Vakansiya sahifasidan «Reklama uchun tayyor» bloki olib tashlandi (`fix/remove-promo-panel`)

Ega: "Shu qator oyna nima keragi bor" → "Butunlay olib tashla".

- Ish beruvchining vakansiyani boshqarish sahifasi (`/employer/vacancies/[id]`) endi «E'lon ko'rinishi» bilan tugaydi:
  reklama rasmi (post/story), tayyor matn, «Rasmni yuklab olish», «Matnni nusxalash», «Telegramda ulashish» yo'q.
  `features/promo/promo-panel.tsx` o'chirildi.
- Rasm API (`/api/promo/vacancy/<slug>`, `/api/promo/worker/<id>`) qoladi — Telegram kanal posti va havola
  oldindan ko'rinishi (og:image) uchun ishlatiladi.
- Test: `tariffs.spec.ts` — sahifada blok va tugmalari yo'q; `promo-image.spec.ts` (rasm API) o'zgarmay o'tadi.

## 2026-12-01 · Ish beruvchini tasdiqlash o'chirildi (`fix/verification-off`)

Ega: "Shu narsani nima keragi bor — tekshiruv, tasdiqlash" → "O'chir".

- **Prod sozlama (bajarildi, 2026-12-01 ~08:20):** `app_settings.employer_verification_required` = `false` (Claude, bazadan;
  admin jurnalida yo'q — admin paneldagi «Ish beruvchini tasdiqlash majburiy» tugmasi bilan qayta yoqiladi). Endi
  vakansiya faqat avtomatik matn tekshiruvidan (moderatsiya — yoqilgan) o'tib chiqadi; STIR va admin kutish yo'q.
- Darvozada kutib qolgan 4 vakansiyadan ega tanlagan bittasi («Jurnalist») rasmiy yo'l bilan chiqarildi
  (`moderation_try_activate_vacancy`); qolgan 3 tasi (19-noyabr) — ega tanlamadi, yashirin qoldi.
- **Kod:** Profil (kabinet)dagi «Ish beruvchini tasdiqlash» qatori sozlama o'chiq bo'lsa ko'rsatilmaydi
  (`features/verification/required.ts` — sozlama ommaviy emas va `setting_bool` foydalanuvchiga yopiq (0056), shuning
  uchun serverda shu bitta kalit o'qiladi; xato bo'lsa — yoqilgan deb). Sahifaning o'zi to'g'ridan-to'g'ri havola bilan ochiladi.
- Test: `cabinet.spec.ts` — o'chiq: qator yo'q, yoqilgan: qator bor.

## 2026-12-01 · Kirish — bitta oyna; familiya so'ralmaydi; telefon faqat e'londa (`feat/simple-onboarding`)

Ega: "Kirish juda qiyin — 1 ta oynada kichik amaliyot bilan qil; familiya shartmas, nomer ham majburiy emas — majburiy
e'lon joylashda; familiyani so'rama, o'chirib tashla". Migratsiya yo'q.

- **Kirgandan keyin anketa yo'q.** Avval yangi foydalanuvchi kirgach rol ekrani → 4 qadamli ishchi anketasiga (ism,
  familiya, telefon, joy, kasb, tajriba) majburan o'tardi. Endi: ism (Google/Telegram'dan) va rol ma'lum bo'lsa —
  darhol asosiy ekran; biri noma'lum bo'lsa — **bitta oyna** `/start/salom`: «Ismingiz» + «Ish qidiryapman / Ishchi
  qidiryapman» + «Davom etish» va izoh «Telefon raqam faqat e'lon joylaganingizda so'raladi». Oqim qadami `profile`
  olib tashlandi, `hello` qo'shildi (`features/entry/flow.ts`); kirgan odamga til ekrani qayta ko'rsatilmaydi.
- **Telefon** — avvalgidek faqat e'lon joylashda (ishchi e'loni anketasi, vakansiya, chat orqali e'lon); kirish va
  arizada so'ralmaydi.
- **Familiya so'ralmaydi:** ishchi anketasi (endi «Savol 1/2»: ism, telefon), AI-yordamchi, ishchi e'loni shakli,
  AI e'lon, ustalar shakli. Profil tahririda — ixtiyoriy (eski familiyani o'chirish uchun). Bazadagi mavjud familiyalar
  o'zgarmaydi; anketa yakunida familiya talab qilinmaydi.
- Testlar: `flow.test.ts` (bitta oyna qoidalari, `hasName`), e2e `entry-flow.spec.ts` — bitta oyna (familiya/telefon
  yo'q, anketa yaratilmaydi), ism va rol bo'lsa oynasiz, ismsiz o'tib bo'lmaydi.

## 2026-11-30 · Telefon qadami Telegram orqali; ariza, kabinet, tanishuv qulayroq (`fix/phone-via-telegram`)

Ega: "SMS yo'lini tuzatish", "Qulaylik 4–6 + tanishuv oynasi". Migratsiya yo'q.

- **Telefon qadami (berk yo'l edi).** SMS provayder yo'q — Google orqali kirgan ishchi «Kod yuborish»da to'xtab qolardi.
  Endi saytda «Telegram orqali raqamni yuborish»: bot ochiladi (0085 bog'lash havolasi `sub_<token>`), bog'langach
  Telegram bilgan raqam darhol yoziladi, bilmasa bot «📱 Raqamni yuborish» tugmasini beradi. Sayt raqam paydo
  bo'lguncha 3 soniyada bir tekshiradi («Yubordim — tekshirish» tugmasi ham bor). SMS yo'li faqat
  `NEXT_PUBLIC_SMS_OTP=1` bo'lsa ko'rinadi. Band raqam boshqa profilga yozilmaydi.
- **Ariza (4).** Mehmon «Ariza yuborish»ni bossa — «Ish yoki ishchi qidiryapsizmi?» qayta so'ralmaydi: rol «ish izlovchi»
  bo'lib, darhol kirish usuli ochiladi; kirgach o'sha vakansiyaga, ariza oynasi bilan qaytadi.
- **Kasblar tartibi (5).** Bosh sahifa takliflarida ko'p qidiriladigan kasblar oldinda (Sotuvchi, Haydovchi, Oshpaz…),
  `common-professions.ts` — 30 ta; qolganlari alifbo bo'yicha.
- **Kabinet (6).** Ish izlovchi uchun tepada: «Yuborgan arizalarim», «Saqlanganlar», «Profilim (batafsil)» — pastki
  ro'yxatda takrorlanmaydi.
- **Tanishuv oynasi** o'zi faqat bosh sahifada boshlanadi (boshqa sahifada birinchi kirishda chiqib, ishni to'sardi);
  «Yordam»dan qo'lda ochish o'zgarmadi.
- Testlar: `link-phone.test.ts` (raqam yo'q — so'raladi / Telegram bilsa — yoziladi / band — so'raladi / bor — tegilmaydi),
  `common-professions.test.ts`; e2e — `onboarding-phone.spec.ts` (yangi), journey-apply, simple-mobile, tour.

## 2026-11-30 · Birinchi ekran telefonda: hech narsa tugmalarni yopmaydi (`fix/first-screen`)

Ega: "saytni qulay qilish" → telefonda mehmon / ish izlovchi / ish beruvchi yo'llari ko'rib chiqildi; ega 1–3 ni tanladi.

- **Cookie eslatmasi** pastdagi suzuvchi oyna emas — sahifa oqimida, kontent tepasida, ixcham (AppFrame). Avval telefonda
  vakansiyadagi «Ariza yuborish» panelini (z-index 40 > 30) va bosh sahifadagi «Qidirish» tugmasini yopib turardi.
  Matn qisqardi (4 tilda, ma'nosi o'sha: zarur cookie, til/rol/hudud, reklama kuzatuvi yo'q).
- **Video-tushuntirish** birinchi tashrifda ham yig'ilgan: sarlavha ostida kichik «▶ Qanday ishlaydi? · 0:29» (avval —
  287 px balandlikdagi oyna birinchi ekranning yarmini egallardi). Tugmalar bilan tanishuv video ko'rilmaguncha
  boshlanmaydi (`data-intro-pending`).
- **Tezkor bo'limlar** bazadagi son bilan («Yangi vakansiyalar · 21»); e'loni yo'q bo'lim («Kunlik ishlar», «Masofaviy» —
  bosilsa "e'lon yo'q" chiqardi) ko'rsatilmaydi. Sonlar — 0066 `vacancy_section_counts` / `worker_section_counts`
  (10 daqiqa kesh); o'qilmasa tugmalar avvalgidek, sonsiz. Migratsiya yo'q.
- Testlar: `quick-counts.test.ts`; e2e — cookie eslatmasi oqimda va sarlavhadan yuqorida, «Qidirish» birinchi ekranda;
  video yig'ilgan, bosilsa ochiladi; tanishuv kutadi.

## 2026-11-30 · Frankfurt ko'chirish kuni: sayt va baza Germaniyada (`feat/frankfurt-cutover`)

Ega: "hozir, kunduzi" (2026-11-30). Ko'chirish kuni (docs/FRANKFURT_MIGRATION.md §4, 4-qadam) birlashtiriladi. Migratsiya yo'q.

- Huquqiy matnlar sanasi (`updated`) → 2026-11-30 (4 tilda); `docs/GOOGLE_LOGIN.md` — yangi callback.
- `vercel.json`: sayt funksiyalari `bom1` (Mumbay) → `fra1` (Frankfurt) — yangi baza bilan bir hududda.
- Maxfiylik siyosati (4 til): «Serverlar Germaniyada (Frankfurt) joylashgan»; Vercel — «server qismi Germaniyada».
- Test: `vercel.json` hududi va siyosatdagi shahar mos kelishi shart (biri o'zgarib, ikkinchisi unutilsa CI to'xtaydi).
- README, SCALE, PROJECT_AUDIT, THREAT_MODEL — yangi hudud; FRANKFURT_MIGRATION — ko'chirish kuni tartibi aniqlashtirildi
  (ega kalitlarni almashtiradi, Redeploy'siz → Claude PR'ni birlashtiradi → hammasi bitta deploy'da).

## 2026-11-30 · Frankfurt: sinov ko'chirish o'tdi (`chore/migrate-cron-secret-from-vault`)

Ega: "frankfurtga ko'chiraylik", "qolganini o'zing qil".

- **Natija** (ISHUZ-EU, `mode = rehearse`): sxema 1:1 (ustunlar, 349 funksiya, siyosatlar, triggerlar, indekslar, cheklovlar,
  huquqlar, enum'lar), 123 jadval / 8727 qator 1:1, 113 fayl 12 bucket'da 1:1. Prod faqat o'qildi.
- `CRON_SECRET` GitHub sirida bo'lmasa — eski bazaning vault'idan olinadi (qiymat maskalanadi).
- Sxema barmoq izi funksiya matnini tekislaydi (CRLF, `--` izohlar, bo'sh qatorlar): prod'dagi 121 ta "farq" shundan edi, kod bir xil.
- Qayta ishga tushirish: replica rejimida FK kaskadlari ishlamagani uchun `auth.mfa_factors` qolib ketib, ikkinchi yuklash
  yiqilardi — endi auth'ning har jadvali alohida tozalanadi (mahalliy bazada ketma-ket 2 marta sinaldi).
- Fayllar qadami: `tee` xatoni yashirardi (`pipefail` yo'q edi) — endi xato bo'lsa ish qizil tugaydi va yakuniy rejimda kalit
  almashtirish to'xtatiladi; service kalitlardagi ortiqcha qator tashlanishi olib tashlanadi, format/rol/loyiha tekshiriladi,
  kalit qiymati hech qayerga chiqmaydi.
- Sinovda yangi bazaning cron'i o'chiq (u ham prod saytni chaqirayotgan edi — 07:35–07:50 UTC orasida tick ikki baravar
  ishladi; topilgach darhol to'xtatildi). `mode = final` cron'ni yoqadi; eski loyiha cron'ini o'chirish — yakuniy qadamlar ro'yxatida.

## 2026-11-30 · Kirish oynasi kompyuterda: chapda brend paneli (`feat/auth-desktop-panel`)

Ega: "kirish oynasini kompyuterda ideal qilish kerak, juda prostoy bo'lib qolgan".

- Katta ekranda (lg, 1024 px+) kirish oqimi (rol tanlash → kirish usuli → telefon/kod) ikki ustun: chapda to'q navy panel
  (`.hero-navy`, bosh sahifa sarlavhasi bilan bir xil), o'ngda — avvalgi forma, balandligi mazmunga qarab, markazda.
  Telefon va planshetda o'zgarish yo'q.
- Panel (`features/entry/components/entry-aside.tsx`): logo (bosh sahifaga), rolga mos sarlavha (ish izlovchi / ish beruvchi /
  hali tanlanmagan), kirgandan keyin nima qila olishi — 3 ta faqat mavjud imkoniyat; pastda bazadagi eng yangi 3 ta vakansiya
  va faol vakansiyalar soni (soxta raqam yo'q; 0 yoki xato — ko'rsatilmaydi; past ekranda (<760 px) ro'yxat yashiriladi).
  Admin panelga kirishda panel yo'q.
- `EntryScreen` ga ixtiyoriy `aside`; yangi matnlar `auth.panel.*` (uz, oz, ru, en).
- Tekshiruv: a11y (30/30, jumladan 1440 px da 44×44 bosish maydoni), entry/auth/telegram/google e2e, brend testlari.

## 2026-11-30 · Kirill nomli usta e'lonlari ochilmasdi (`fix/master-unicode-slug`)

- **Xato**: usta e'loni manzili sarlavhadan yasaladi va kirill sarlavha kirillcha qoladi (`кондиционер-устаси-…`), lekin
  sahifa slug'ni faqat lotin (`^[a-z0-9-]+$`) deb tekshirardi va Next.js'dan kelgan foiz-kodlangan parametrni (`%D0%BA…`)
  dekodlamasdi — bunday e'lonlar hammaga **404** berardi (vakansiyalarda shu xato avval `normalizeVacancySlug` bilan tuzatilgan).
  Prod'da (2026-11-30) 7 ta faol e'londan 3 tasi shunday edi; katalogda ko'rinardi, bosilganda ochilmasdi.
  (0097 tekshiruvidan keyin prod'ni ko'rib chiqishda topildi; vakansiya va kompaniya sahifalarida bu muammo yo'q.)
- **Tuzatish**: slug yasash, dekodlash va tekshirish bitta joyda (`features/masters/slug.ts`, `normalizeMasterSlug`): bir xil alifbo (lotin + `а-я ё ў қ ғ ҳ`).
  Slug'lar o'zgarmaydi — eski havolalar ishlayveradi. Testlar: `slug.test.ts` (yasalgan har qanday slug ochiladi),
  e2e `masters.spec.ts` (kirill nomli e'lon mehmonga 200 va sarlavha bilan ochiladi; tuzatishsiz stendda 404 bilan yiqildi).

## 2026-11-30 · Prod jurnalidagi xatolar tuzatildi (0097) (`fix/prod-errors`)

So'nggi 7 kunlik Vercel xato jurnali va Supabase maslahatchisi tahlili bo'yicha.

- **Usta sharhlari mehmonga ko'rinmasdi** (`[masters] reviews permission denied for table master_listings`):
  `master_reviews_read` siyosati anon'da huquqi yo'q `master_listings`'ni o'qirdi. **Migratsiya 0097** (ega ruxsati bilan prod'da qo'llandi, 2026-11-30; `APPLIED_UNTIL = 97`):
  `master_listing_is_active(uuid)` (SECURITY DEFINER, faqat ha/yo'q) siyosatda ishlatiladi; sahifa endi
  `master_reviews_public(listing, limit)` dan oladi — muallif hamma uchun bir xil «Ism F.» (avval mehmonga «—»),
  faqat faol e'lon, bloklangan muallif sharhi yo'q. Anon'ga `master_listings` huquqi berilmadi (telefon maxfiyligi).
  Testlar: `masters.test.sql` (mehmon o'qiydi / yashirilgan e'lon ko'rinmaydi / muallif o'zinikini ko'radi),
  `security_hardening` ruxsat ro'yxati, e2e `masters.spec.ts` (mehmon sharh va ismni ko'radi).
- **Teskari chiziqli yo'llar 500 berardi** (skanerlar: `/about%5C` → `MODULE_NOT_FOUND`): proxy endi darhol 404 qaytaradi
  (`isMalformedRequestPath`).
- **Xavfsizlik jurnaliga yozuv tushmasdi** (`[security] log_event 23514`): `reason_code` CHECK `^[a-z0-9_.]{2,64}$`, chaqiruvchi esa
  xato matnini berardi. `logSecurityEvent` endi har qanday matnni kodga keltiradi (`toReasonCode`).
- **Telegram (brauzer) orqali kirish ba'zan uzilardi** («verifyOtp: Email link is invalid or has expired», 2026-11-20 va 11-27):
  bir vaqtdagi ikkinchi magic-link oldingisini bekor qiladi — shunda bir marta yangi havola bilan qayta urinadi.
- **Kasb rasmlari: provayder limiti (429)** — 2026-11-20…26 da 78 ta 429 (eski provayder; 27-noyabrdan beri OpenAI bilan xatosiz).
  Endi limit kelsa shu chaqiruvdagi qolgan kasblar urinilmaydi va jurnalga xato emas, kasb id'siz ogohlantirish yoziladi.
- **/jobs qidiruvi**: 2026-11-29 da ikki marta statement timeout (o'rtacha 7–100 ms; atrofda qulf/vakuum yo'q — vaqtinchalik).
  `57014` bo'lsa so'rov bir marta qayta yuboriladi (`retryOnStatementTimeout`), foydalanuvchiga xato sahifasi chiqmaydi.

## 2026-11-29 · RLS tezligi: 13 ta siyosat (0096) (`perf/rls-initplan-rest`)

Supabase maslahatchisi tahlili (xavfsizlik va tezlik). Ma'lumot va mantiq o'zgarmaydi.

- **Migratsiya 0096** (ega ruxsati bilan prod'da qo'llandi, 2026-11-29; `APPLIED_UNTIL = 96`): 13 ta RLS siyosatida `auth.uid()`, `is_admin()`, `is_active_user()`, `has_admin_permission()`
  `(select …)` ichiga olindi — har qatorda emas, so'rov boshida bir marta hisoblanadi (auth_rls_initplan, 0055 davomi).
  Uchta kam chaqiriladigan funksiyaga `search_path` (moderation_internal, payme_error, trg_master_listing_touch).
- **Topilgan tuzoq**: o'z jadvalini ichki so'rov bilan o'qiydigan jadvallarning SELECT siyosatida `(select …)` bo'lsa,
  Postgres «infinite recursion detected in policy» beradi (sinovda vacancies UPDATE'da chiqdi). Shuning uchun 5 ta SELECT
  siyosati ataylab o'zgartirilmadi (vacancies_read_own, worker_profiles_read, employer_profiles_read, contacts_own,
  company_members_read) — test ularni ichki so'rovsiz qolishini ham tekshiradi.
- Yangi test `rls_initplan.test.sql`: public sxemada o'ralmagan `auth.uid()` faqat shu 5 ta istisnoda bo'lishi mumkin.
- Ataylab qoldirildi: `normalize_search_text`, `profession_relation` (IMMUTABLE, har qatorda chaqiriladi — SET inline'ni
  o'chiradi va sekinlashtiradi); `rls_enabled_no_policy` (faqat server jadvallari); 29 ta indekssiz tashqi kalit
  (ma'lumot hali kam — o'sganda qaraladi); xavfsizlik ruxsatlari ro'yxati — `security_hardening` testi nazoratida.

## 2026-11-29 · O'z domeni ishtopdim.uz — tayyorgarlik (`feat/domain-ishtopdim`)

Ega domen oldi (ACDN, 2026-11-28). Vercel'ga `ishtopdim.uz` va `www.ishtopdim.uz` (→ 308) qo'shildi. Migratsiya yo'q.

- `src/lib/canonical-host.ts`: APP_URL o'z domeniga almashtirilgach eski `*.vercel.app` dagi sahifalar 308 bilan yangi
  domenga o'tadi (yo'l va so'rov saqlanadi). `/api/*`, `/_next/*`, `/.well-known/*`, POST va preview deploylar — tegilmaydi
  (Telegram, Payme/Click, pg_cron qayta yo'naltirishga ergashmaydi). APP_URL hali Vercel manzili bo'lsa — hech narsa qilmaydi.
- Mini App manzili: o'z domeni Vercel'ga qo'shilishi bilan `VERCEL_PROJECT_PRODUCTION_URL` darhol unga o'tadi — DNS
  tayyor bo'lmasa Mini App ochilmay qolardi. Endi o'z domeniga faqat APP_URL orqali o'tiladi.
- Telegram kanal matnlaridagi sayt manzili — `NEXT_PUBLIC_APP_URL` dan (qo'lda yozilgan `ishuz.vercel.app` o'rniga).
- `docs/DOMAIN.md` — DNS yozuvlari va yangi domenga o'tish tartibi (kim nima qiladi).

## 2026-11-28 · Daromad hisoboti 1000 dan ko'p to'lovni ham sanaydi (`fix/revenue-report-paging`)

Migratsiya yo'q.

- Admin «To'lovlar» hisoboti `.limit(5000)` bilan o'qirdi, lekin Supabase (PostgREST) bir javobda ko'pi bilan 1000 qator
  beradi — davrda 1000 dan ko'p to'lov bo'lsa tushum va to'lovlar soni jimgina kam ko'rinardi. Endi sahifalab o'qiladi
  (50 000 tagacha; undan oshsa — ogohlantirish).
- Umumiy yordamchi `src/lib/supabase/read-all.ts` (haftalik hisobot ham shundan foydalanadi) + unit testlar.
- E2E stendi Supabase'dagi kabi `db-max-rows = 1000` bilan ishlaydi — bunday xatolar endi testda ko'rinadi
  (yangi test: 1 200 ta to'lov → 120 000 so'm; eski kodda 100 000 chiqib, test yiqildi).

## 2026-11-28 · Payme fiskal cheklari saqlanadi (0095) (`feat/payme-fiscal-receipts`)

Ega: "To'lov chekini saqlash" (to'lovni yoqishdan oldingi tayyorgarlik).

- **Migratsiya 0095** (ega ruxsati bilan prod'da qo'llandi va tekshirildi, 2026-11-28; `APPLIED_UNTIL = 95`) (`payment_receipts`): Payme `SetFiscalData` yuborgan chek — to'lov (PERFORM) yoki qaytarish (CANCEL),
  OFD holati, terminal, chek raqami, fiskal belgi, havola, sana. Yozish — faqat server; o'qish — to'lov egasi va
  `settings.manage` admin. Havola bazada ham tekshiriladi: faqat `https://…soliq.uz/`. To'lov o'chsa — chek ham.
- `/api/payments/payme` SetFiscalData: chekni saqlaydi (qayta yuborilsa — o'sha qator yangilanadi); saqlanmasa
  Payme'ga xato qaytadi (keyin qayta yuboradi — chek yo'qolmaydi). Begona havola saqlanmaydi.
- «To'lovlarim»: Payme to'lovida «Chekni ko'rish» / «Qaytarish cheki» (yangi oynada, soliq.uz).
- Admin «To'lovlar»: «Chek» ustuni — havola, «Chek xatosi» (sababi bilan) yoki «—».
- Testlar: SQL (`payment_receipts.test.sql` — RLS, havola tekshiruvi, takror), unit (fiscal, route), e2e (`payme-receipts`).

## 2026-11-28 · Kirill yozuvidagi maxfiylik siyosati to'ldirildi (`fix/oz-privacy-sync`)

Frankfurt tayyorgarligi paytida topildi. Migratsiya yo'q.

- Kirill (oz) maxfiylik siyosati lotindagidan orqada qolgan edi (2026-11-15): Google orqali kirish (ism va email),
  OpenAI (e'lon rasmi) va «AI natijasi haqida xabar berish» bandlari yo'q edi, «Supabase» kirillga o'girilib ketgan.
  Endi lotin matni bilan bir xil, sana — 2026-11-26.
- Yangi test (`legal-sync.test.ts`): to'rt tilda sana, bo'limlar soni, ro'yxat bandlari soni va ma'lumot uzatiladigan
  har bir xizmat nomi bir xil bo'lishi shart — bir tilga band qo'shilib, boshqasida unutilsa CI to'xtaydi.

## 2026-11-28 · Haftalik raqamlar hisoboti (`feat/weekly-report`)

Reja, 3-qadam ("o'zingga tegishlilarni bosqichma-bosqich davom ettir"). Migratsiya yo'q.

- **Admin bosh sahifasi** — «Haftalik raqamlar» kartasi: o'tgan hafta (dushanba–yakshanba, Toshkent) va undan oldingi hafta
  yonma-yon: yangi ish beruvchilar, yangi vakansiyalar, arizalar, bir faol vakansiyaga arizalar, tashrifchilar,
  TOP sotib olganlar, qayta to'laganlar, sof tushum (Payme/Click; hamyondan to'lov ichki — kirmaydi; qaytarilgani ayriladi).
  O'sish/kamayish — strelka bilan.
- **Har dushanba 09:00 (Toshkent)** — Vercel Cron (`vercel.json`, `0 4 * * 1`) `/api/cron/weekly-report` ni chaqiradi:
  har faol admin'ga (super_admin, admin yoki «analytics.view»; bloklanmagan) bitta bildirishnoma — saytda va Telegram'da
  (bildirishnoma navbati orqali). Takrorlanmaydi (admin + hafta kaliti). Faqat sonlar, shaxsiy ma'lumot yo'q.
  Himoya — `CRON_SECRET` (Vercel'da bor); qo'lda sinash: `?force=1`.
- Bazadan o'qish sahifalab (PostgREST bir so'rovda 1000 qator beradi; prod'da haftasiga ~1 600 hodisa).
- Tuzatildi: bildirishnomalardagi sana brauzerda «M11 16» bo'lib chiqardi (Chrome'da o'zbekcha oy nomlari yo'q) —
  endi «16-noyabr» (vakansiya muddati tugayotgani haqidagi xabarda ham).
- docs/FRANKFURT_MIGRATION.md — ko'chirishda `vercel.json` hududi `bom1` → `fra1`.

## 2026-11-28 · Ishchi e'loni bepul, vakansiya pullik (0094); Telegram testlari barqaror (`feat/workers-free-listings`)

Ega qarori: "ish beruvchi e'lon joylash va ishchi raqamini ko'rish uchun to'laydi; TOP — xohlasa"; ishchilar bepul;
birinchi vakansiya bepul; narxlar o'zgarmaydi (vakansiya 30 000, raqam ochish 5 000, Tezkor 49 000, Maksimal 99 000).

- **Migratsiya 0094** (ega ruxsati bilan prod'da qo'llandi va tekshirildi, 2026-11-28; `APPLIED_UNTIL = 94`): `worker_listings_paid()` =
  `listings_paid()` VA `app_settings.worker_listings_paid` (sukut — false). Ishchi e'loniga tegishli joylar (trigger,
  holat, narx so'rovi, to'lov qo'riqchisi, ommaviy tariflar) shu funksiyaga o'tdi; vakansiya — avvalgidek
  `listings_paid()`. Hozir prod'da `listings_paid = false` — xatti-harakat o'zgarmaydi; to'lov yoqilganda ishchilar bepul qoladi.
- Kabinet va «Tariflar» sahifasi ishchi va vakansiya bayrog'ini alohida o'qiydi (migratsiya hali yo'q bo'lsa — avvalgidek).
  Admin: «Vakansiya joylash pullik» (ishchi e'lonlari bepul qoladi).
- **Telegram testlari flaky'sining sababi topildi**: sahifa oqim bilan (streaming SSR) keladi — tayyor bo'lak avval
  yashirin `<div hidden id="S:n">` da turadi, Playwright ikki nusxani sanaydi. `streamed()` yordamchisi — oqim tugashini
  kutadi (telegram-fullscreen, telegram-startapp, tariffs). Foydalanuvchiga ko'rinadigan xato emas.
- docs/PAYMENTS_LAUNCH.md — ega qarori bo'yicha narx modeli.

## 2026-11-28 · TOP sotib olish oynasi soddalashtirildi; Payme fiskal chek va ishga tushirish ro'yxati (`feat/top-purchase-simplify`)

Ega: "o'zingga tegishlilarni bosqichma-bosqich davom ettir". Migratsiya yo'q.

- **TOP oynasi** (3-bosqichdan qolgan "saytda TOP sotishni soddalashtirish"): chegirma — eng tepada bir qatorda; narx
  bir marta — tarif kartasida; katta «Narxi» bloki o'rniga to'lov tugmalari ustida «Jami» qatori (muddat, kuniga);
  bo'sh hamyon haqidagi «0 so'm — yetmaydi» qatori yo'q (pul bor, lekin yetmasa — ko'rinadi). Telefonda Payme va Click
  tugmalari aylantirmasdan ko'rinadi.
- **Payme fiskal chek** (5-bosqich tayyorgarligi): Vercel'da `PAYME_FISCAL_CODE` (IKPU, 17 raqam),
  `PAYME_FISCAL_PACKAGE_CODE`, `PAYME_FISCAL_VAT` qo'yilsa — CheckPerformTransaction javobida `detail` (xizmat nomi,
  narx tiyinda, IKPU, qadoq kodi, QQS). Noto'g'ri formatdagi kod muhitni yiqitmaydi — detail yuborilmaydi.
  `SetFiscalData` metodi: tranzaksiya bo'lsa `success`, yo'q bo'lsa -32001.
- **Sinovlar**: Payme JSON-RPC route testi (kalit, buzilgan JSON, noma'lum metod, parametrlar, detail, SetFiscalData);
  SQL — takroriy bekor qilish, bekor qilinganni bajarish, sabab, noma'lum tranzaksiya, Click summa "50000.00",
  noma'lum buyurtma.
- **docs/PAYMENTS_LAUNCH.md** — ega olib keladigan kalitlar va kodlar, kabinet manzillari, sandbox, yoqish tartibi.

## 2026-11-28 · Frankfurtga ko'chirish tayyorgarligi: reja, avtomat va "texnik ishlar" rejimi (`feat/frankfurt-migration-prep`)

Ega: "boshla keyingi bosqichni" — 4-bosqich (ZRU-1125: Hindiston "yetarli himoya" ro'yxatida yo'q, Germaniya bor).
Prod'ga hech narsa qilinmaydi: ko'chirish faqat ega yangi loyiha ochib, sirlarni qo'yib, vaqtni tanlagach. Migratsiya yo'q.

- **docs/FRANKFURT_MIGRATION.md** — nima qayerda (tekshirilgan: 47 MB, 9 foydalanuvchi, 110 fayl, 11 cron, 2 vault siri,
  ~65 qatorda eski loyiha manzili), egasining qadamlari, sinov, yakuniy ko'chirish, qaytarish yo'li, pd.gov.uz uchun
  yig'iladigan ma'lumotlar ro'yxati.
- **Region migration** (GitHub Actions, faqat qo'lda): eski bazani faqat o'qiydi; yangisiga sxema (migratsiyalar) →
  sxema barmoq izi solishtiruvi → ma'lumot (`public`, `auth`; triggerlarsiz) → manzillar, vault → fayllar → jadvallar
  soni solishtiruvi. Tasdiq — yangi loyiha ref'i; eski loyihaga qarasa to'xtaydi.
- **Texnik ishlar rejimi**: Vercel'da `MAINTENANCE_MODE=1` — hamma sahifa va API 503 (uch tilda sahifa, Retry-After),
  faqat `/api/health` ochiq. Telegram webhook ham 503 oladi va xabarlarni keyin qayta yuboradi.

## 2026-11-27 · Firibgar e'lonlar admin tekshiruvida; kunlik daromad hisoboti (`feat/scam-moderation-revenue`)

Ega: "boshla keyingi bosqichni" — birinchi daromad yo'l xaritasidagi 3-bosqichning qolgan ikki ishi. Migratsiya yo'q.

- **Moderatsiya**: nomzoddan pul so'rash (hujjat, viza, o'qish, forma, depozit uchun; «oldindan pul to'laysiz»;
  «предоплата», «оплата за оформление») va chet elga ishga olib ketish («Rossiyaga…», «Koreyada ishlash…», «работа за
  границей», «ishchi viza qilib beramiz») — vakansiya admin ko'rmaguncha chiqmaydi. Muallif bloklanmaydi. Inkor («hujjatlar
  uchun pul olinmaydi», «oldindan to'lov yo'q») va Toshkentdagi «turk restorani», «Koreya restorani» — tushmaydi. AI
  ruxsat bersa ham ushlanadi; AI'ga ham bu qoida (nomzoddan pul — rad, chet elga ish — tekshiruv) aytildi. Faqat
  vakansiya: ish izlovchining «Rossiyada ishlaganman» degani shubha emas. Admin navbatida sabab oddiy tilda.
  Eski e'lonlar qayta tekshirilmaydi (prod'da bunday faol e'lon yo'q).
- **Admin «To'lovlar»**: kunlik daromad hisoboti — 7/30/90 kun, Toshkent vaqti: sof tushum (qaytarilgani ayrilgan),
  to'lovlar soni, o'rtacha to'lov, bugun; kunlik diagramma, nima uchun to'lashgani va to'lov tizimi (Payme/Click)
  bo'yicha, kunlar jadvali. Hamyondan to'lov — ichki, sanalmaydi. Pastda — oxirgi 200 ta to'lov (avvalgidek).

## 2026-11-27 · Gapdagi ish vaqti kasb deb tushunilmaydi; sanitar daftarcha so'ralmaydi (`fix/time-word-profession`)

Sinovda topildi (ega: "Ha, tuzat"): «Chilonzordagi kafemizga oshpaz kerak… soat 9 dan 18 gacha» gapidan yordamchi kasbni
«Soatsoz» deb oldi — «soat» so'zi kasb sinonimiga to'liq mos kelib, «Oshpaz»dan bir pog'ona oldinga chiqdi.

- Raqam yonidagi «soat» («soat 9 dan», «8 soatlik», «kuniga 9 soat», «soat 9:00 da») kasb nomzodi emas. Raqamsiz
  «soat ustasi» — avvalgidek kasb. Qidiruv, yordamchi va bosh sahifa chati — hammasi shu bitta funksiyadan foydalanadi.
- **Sanitar daftarcha** (ega: "daftarchani nima keragi bor — olib tashla"): oshpaz va boshqa restoran kasblarida, enagada
  bu savol endi so'ralmaydi — ish beruvchida ham, ish izlovchida ham (yordamchi, chat, oddiy forma). Avval berilgan
  javoblar e'lonlarda o'qilaveradi, ma'lumot o'chirilmaydi.

## 2026-11-27 · Telegram ichida to'lov yo'q; vakansiyada jinsi va yosh — ixtiyoriy (`feat/stage3-billing-prep`)

Ega: "ha boshladik" — birinchi daromad yo'l xaritasidagi 3-bosqich kod ishlari (to'lov yoqilishidan oldin). Migratsiya yo'q.

- **Telegram Mini App**: Google Play ilovasidagi kabi — pullik xizmat (TOP, e'lonni joylash, hamyonni to'ldirish, raqamni
  ochish) Telegram ichida sotilmaydi: to'lov oynasida narx va tugmalar o'rniga neytral izoh «Bu pullik xizmatni Telegram
  ichida xarid qilib bo'lmaydi…»; «Raqamni ochish» va «TOP» kartasida narx ko'rsatilmaydi. Sababi — Telegram qoidasi:
  Mini App ichida raqamli xizmat faqat Telegram Stars bilan. Saytda (brauzerda) hammasi avvalgidek. Bitta umumiy belgi
  (`usePurchaseLock`: "android" | "telegram") — barcha to'lov joylari shundan foydalanadi.
- **Vakansiya: jinsi va yosh** (Mehnat kodeksi — bu belgilar bo'yicha cheklov faqat ish talab qilsa): yordamchida,
  oddiy formada va ustada — «Farqi yo'q» birinchi, ostida «Ixtiyoriy. Faqat ish talab qilsa tanlang.» Savollar
  avvalgidek so'raladi (ega, 2026-11-24), faqat tanlov xolis. Admin vakansiya kartasida jinsi va yosh ko'rinadi.
- **Admin «Tezkor boshqaruv»**: «AI yordamchi (PRO) pullik» va uning narxi olib tashlandi — bu xizmat 2026-11-22 da
  to'xtatilgan (sotilmaydi, xabar yuborilmaydi), tugma faqat chalg'itardi.

## 2026-11-27 · Ikkala oyna har kimda, ingichka; kasb rasmi e'longa oldindan qo'yiladi (`feat/home-dual-tiles`)

Ega: "«Ishchi qidiryapman» tagiga yashil rangda «Ish qidiryapman» — ikkala panelda ham bo'lsin, kichikroq, ingichkaroq;
kirish menyusida ham shunaqa", "chiqar hammasini saytga" va "har bitta kasbga rasm yaratib olsak, birinchi qo'yib chiqsin — oddiy rasmni tanlab
«Joylash» bossa buzilmasin" → tanlovi: "Kerak bo'lganda + tugma". **Migratsiya: 0093**.

- **Bosh ekran**: har kimda (ish izlovchi, ish beruvchi, mehmon) uchta ingichka tugma ustma-ust — to'q ko'k «Ishchi
  qidiryapman», yashil «Ish qidiryapman», sariq «E'lon berish» (kompyuterda yonma-yon). Boshqa rol tugmasi ham ishlaydi:
  o'sha qidiruv boshlanadi va rejim almashadi. Tugmalar bilan tanishuv ekrandagi tartibda.
- **Kirish menyusi** (xush kelibsiz va kirishdagi rol tanlash; ega: "«Nima qidiryapsiz» emas — «Ish yoki ishchi
  qidiryapsizmi? Tanlang»; rang yo'q bo'lsin, nur soyadan chiqsin"): savol «Ish yoki ishchi qidiryapsizmi?», ostida
  «Tanlang.»; o'sha ingichka tugmalar oq, rang faqat ostidan taralgan yumshoq nurda (ko'k / yashil); "oxirgi tanlovingiz"
  belgisi qoladi.
- Qidiruv maydonidagi yozuv: «O'zingizga mos ish va ishchini toping».
- **Kasb rasmi**: e'lon tekshiruvida kasbning tayyor rasmi bo'lsa — oldindan qo'yiladi ("Bu — kasbingiz uchun tayyor
  rasm"), kutish va xarajat yo'q, «Joylash» kifoya. Rasm yo'q bo'lsa «Rasm yaratish» kasb rasmini yaratadi — keyingi
  odamlarga ham tayyor turadi. «Boshqa rasm» — faqat shu e'lon uchun. «Rasmsiz» bosilsa — qayta qo'yilmaydi.
- Kasb rasmlari endi OpenAI'da (e'lon rasmlari bilan bir xil; avvalgi Gemini kvota xatosi bilan bitta ham yaratmagan edi).
  Fonda: joylashdan keyin va soatlik vazifa (sutkada 30 tagacha). Admin → Kasblar → «Kasb rasmlari»: ommabop kasblarga
  oldindan yaratish (bir bosishda 4 tagacha, sutkada 200 tagacha) va yoqmaganini almashtirish; audit yoziladi.
- 0093: `claim_profession_image_by` (foydalanuvchi — e'lon rasmlari bilan umumiy kunlik chegara; admin — alohida);
  Gemini kvotasi sababli to'xtagan 61 ta urinish qayta ochiladi.

## 2026-11-26 · Google orqali kirish (`feat/google-login`)

Ega: "Google orqali kirishni ula". Migratsiya yo'q. Sozlash — [GOOGLE_LOGIN.md](GOOGLE_LOGIN.md) (faqat ega qiladi).

- Kirish oynasida «Google orqali kirish» tugmasi (Telegram'dan keyin, telefondan oldin). Tugma faqat Supabase'da Google
  yoqilgandan keyin chiqadi (`/auth/v1/settings`, 5 daqiqa kesh) — sozlanmaguncha sayt o'zgarmaydi.
- Telegram Mini App va ichki brauzerlarda (Telegram, Instagram, Facebook, Android WebView) tugma yashirin — Google u yerda
  kirishni bloklaydi.
- Yangi hisobga ism Google'dan olinadi (o'zgartirgan ism qayta kirganda saqlanadi); Google rasmi olinmaydi; email
  hech kimga ko'rinmaydi; til tanlangan tilga qo'yiladi.
- Bloklangan foydalanuvchi Google orqali ham kira olmaydi (sessiya darhol yopiladi → `/blocked`). Xato bo'lsa — kirish
  oynasiga qaytib, ogohlantirish. Har kirish xavfsizlik jurnaliga yoziladi; qaytish manzili IP bo'yicha cheklangan.
- Maxfiylik siyosati (uz, ru, en): Google orqali kirishda olinadigan ma'lumot va Google xizmat ko'rsatuvchilar ro'yxatida.
- E2E: stend gateway'i Google (PKCE) ni emulyatsiya qiladi — yangi hisob, qayta kirish, rad etish, soxta kod, bloklangan,
  webview.

## 2026-11-25 · Bosh sahifa rolga qarab: faqat o'z oynasi va uzun «E'lon berish» (`feat/role-home-tiles`)

Ega: "qaysi rolni tanlagan bo'lsa shunaqa oyna chiqsin… e'lon berish uzunchoq bo'lib ko'rinsin" → variantlardan «B».
Migratsiya yo'q.

- Rol tanlangan bo'lsa bosh sahifada (va «Qidiruv»ning bo'sh holatida) faqat o'z oynasi: ish izlovchida «Ish qidiryapman»,
  ish beruvchida «Ishchi qidiryapman». Ostida sariq «E'lon berish» — ikkalasi to'liq kenglikda, ustma-ust (kompyuterda
  yonma-yon).
- «E'lon berish»da endi «ishchi izlash uchunmi yoki ish izlash uchunmi?» deb so'ralmaydi: ish izlovchida o'z e'loni shu
  chatda boshlanadi, ish beruvchida vakansiya yordamchisi ochiladi.
- Rol tanlanmagan mehmonda — avvalgidek uchala tugma va savol.
- Tanishtiruvda (tugmalar bilan tanishuv) ko'rinmaydigan tugmaning qadami o'tkazib yuboriladi; yoritish halqasi sahifa
  keyinroq siljisa ham tugmaga ergashadi.

## 2026-11-25 · Play Market'ga tayyorgarlik: tekshiruvchi uchun test kirish, AI natijasiga shikoyat (`feat/store-readiness`)

Ega: "Play Market, App Store'ga chiqarish uchun tayyormizmi" → "Ha, boshla". **Migratsiya: 0092** (faqat yangi enum qiymati).

- **Tekshiruvchi uchun test kirish**: saytga kirish Telegram orqali, Google/Apple tekshiruvchisida esa Telegram yo'q.
  Vercel'da `STORE_REVIEW_PHONE` va `STORE_REVIEW_CODE` berilsa, telefon formasida shu raqam va doimiy kod faqat
  alohida demo hisobga («App Review», doimiy id) kiritadi. Boshqa hech kimning hisobiga kirib bo'lmaydi; urinishlar oddiy kod
  kabi cheklanadi; egasining raqami berilsa — o'chiq; har kirish xavfsizlik jurnaliga yoziladi. Demo hisob e'lonlari
  Telegram kanalga chiqmaydi.
- **AI natijasiga shikoyat** (Google Play talabi): AI yaratgan e'lon rasmi va AI yozgan «O'zim haqimda» matni ostida
  «AI natijasi haqida xabar berish». Shikoyat admin → Shikoyatlar navbatiga «AI natijasi» bo'lib tushadi (0092).
- **Maxfiylik siyosati**: OpenAI (e'lon rasmi) xizmat ko'rsatuvchilar ro'yxatiga qo'shildi; AI natijasiga shikoyat
  saqlanishi yozildi (uz, ru, en).
- **Do'kon rasmlari** qayta olindi (yangi dizayn). Namunaviy kompaniya nomi «Namuna Savdo», tasdiq belgisisiz — haqiqiy
  kompaniyaga o'xshash nom yoki soxta «Tasdiqlangan» belgisi ko'rsatilmaydi.
- `docs/PLAY_MARKET.md`: test kirishni sozlash va Play Console'dagi «App access» javobi.

## 2026-11-24 · "Menejer" — "Qanday menejer kerak?"; adminlarga rasm chegarasi yo'q (`fix/manager-and-image-limit`)

Ega: "meneger degan kasb bormi" → "Ha, tuzat"; "bugun rasm yaratish chegarasiga yetdingiz deyapti nimaga" →
"Adminlarga chegarasiz". **Migratsiya: 0091** (faqat funksiya almashtirildi; prod'ga qo'llandi va tekshirildi).

- **Menejer**: bazada bitta "Menejer" kasbi yo'q — 77 ta aniq menejer bor. Avval "menejer kerak" deyilsa tasodifiy
  "Tadbir tashkilotchisi (event menejer)" tanlanib qolardi, "meneger" esa umuman tushunilmasdi. Endi:
  - "menejer", "meneger", "menedjer", "менеджер", "manager" — bitta so'z;
  - qaysi menejerligi aytilgan bo'lsa ("savdo menejeri", "restoranga meneger") — darhol o'sha kasb;
  - aytilmagan bo'lsa — ish beruvchiga "Qanday menejer kerak?", ishchiga "Aynan qanday menejersiz?": avval 12 ta ko'p
    so'raladigani (savdo, ofis, HR, loyiha, SMM, restoran, marketpleys, mijozlar bilan ishlash, kontent, mehmonxona,
    ta'minot, operatsion), "Hammasi · 77 ta" — qolgani;
  - qidiruvda "menejer" — bitta kasbga bog'lanmaydi, e'lon sarlavhalaridan qidiriladi ("meneger" ham).
- **E'lon rasmi**: faol adminlar uchun shaxsiy sutkalik chegara (5 ta) va bir e'longa 3 urinish chegarasi yo'q — sinab
  ko'rish uchun. Oddiy foydalanuvchilarda o'zgarish yo'q; umumiy sutkalik chegara (100 ta) adminga ham amal qiladi.
  Chegara har kuni 05:00 da (Toshkent vaqti) yangilanadi.

## 2026-11-24 · Audit: jinsi va yosh kanalga ham, ishchiga ham; har kasbga aniq savol; asosiy tugma — savollar bilan (`fix/audit-requirements`)

Ega: "bir marta umumiy audit qilib chiq, xatolarni top, tuzat; har bitta kasb uchun so'rov ber; kanalga jinsi, yoshi
kelmayapti e'londa — hammasini detalniy tekshir, kamchilik qolmasin". **Migratsiya yo'q.**

Topilgan xatolar va tuzatishlar:
- **Ish beruvchining asosiy "E'lon berish" tugmasi** (menyu, sarlavha, bosh sahifa) `/post/vacancy` — oddiy 4 qadamli
  formaga olib borardi: u yerda kasbga xos savollar, jinsi, yosh, ish vaqti yo'q edi. Endi yangi e'lon — doim savollar
  bilan (AI bilan vakansiya); oddiy forma — "Oddiy forma" bosilganda (`?step=…`) va tahrirlashda.
- **Oddiy formada ham** (3-qadam, "Talablar"): kasbga xos savollar, jinsi, yosh chegarasi, ish vaqti (kerak bo'lsa);
  javoblar e'lon matniga ✅ bilan, tahrirda saqlangan qiymatlar ko'rinadi.
- **Kanal posti (vakansiya)**: "👤 Jinsi: … · Yoshi: …" — har doim (talab yo'q bo'lsa — "farqi yo'q"); tavsifdagi ✅
  bandlar ko'proq sig'adi (14 qatorgacha).
- **Ishchi e'loni**: jinsi va yoshi so'raladi (chatda: "Siz erkakmisiz yoki ayol?", "Yoshingiz nechada?" — "28",
  "1998" ham tushuniladi; oddiy formada ham — ixtiyoriy). E'londa birinchi ✅ band ("Erkak, 28 yosh"); profilda
  jinsi bo'lmasa — u ham yoziladi (ishchi qidiruvidagi filtr uchun). Profildagi tug'ilgan sana o'z-o'zidan e'longa chiqmaydi.
- **Kanal posti (ishchi)**: e'londagi ✅ bandlar ham chiqadi — jinsi va yoshi, kasbga xos javoblar, izoh (raqam va
  havolasiz, 6 tagacha).
- **Kasbga mos bo'lmagan savollar**: soha ichida kasb nomiga qarab aniqlashtirildi — ta'lim (avtoinstruktor — guvohnoma,
  murabbiy — mashg'ulot joyi, dotsent — ilmiy daraja, psixolog/metodist — ma'lumoti, raqs/musiqa — joy va portfolio),
  energetika (elektr — xavfsizlik guruhi, boshqalar — tungi smena), logistika (omborchi — 1C, yuklovchi — doimiy/bir
  martalik va tungi smena, logist — tillar), telekom (montaj — balandlik, sotuv — ish haqi turi, pochtalon — transport),
  tozalash (enaga — doimiy/bir martalik, ishchida sanitar daftarcha), yurist (advokat — litsenziya, boshqalar —
  ma'lumoti), davlat xizmati (politsiya, harbiy — harbiy xizmat), qurilish texnikasi operatorlari (ishchida — vaxta),
  "Boshqa" soha (doimiy yoki bir martalik). Endi 1876 kasbning hammasida ikkala rol uchun kamida bitta savol bor.
- Stendda har soha bo'yicha avtomatik yurib chiqildi (ish beruvchi va ishchi): savol chiqadi, e'lon joylanadi, jinsi va
  yosh bazada, ✅ bandlar matnda.
- Supabase maslahatlari ko'rildi: yangi xavf yo'q (eski, ma'lum ogohlantirishlar — alohida ro'yxatda).

## 2026-11-24 · Hamma kasblar uchun aniq savollar — ish beruvchiga ham, ishchiga ham (`feat/smart-questions-all`)

Ega: "hozir ustadan, kuryerdan, haydovchidan aniq kasbga mos so'raydi — hamma kasblardan, har bitta bosqich, har bir rol
uchun so'rash kerak, aniqlik bo'lsin". **Migratsiya yo'q.**

- Savollar katalogi (`requirements.ts`): 37 soha ("Boshqa"dan tashqari) — har biriga 1–2 aniq savol, **ish beruvchi** va
  **ishchi** uchun alohida. Masalan: oshpaz — qanday joy (kafe, restoran, oshxona, fast-food, to'yxona) va sanitar
  daftarcha; o'qituvchi — qayerda dars (maktab, o'quv markazi, bog'cha, onlayn, repetitorlik) va sertifikat (IELTS, CEFR);
  shifokor — muassasa va ma'lumoti; qo'riqchi — navbatchilik (kunduzgi/tungi/sutkalik) va harbiy xizmat; sotuvchi —
  savdo joyi va ish haqi (oylik/oylik+foiz/foiz), ishchida — kassa; buxgalter — 1C/Excel; IT — format va daraja
  (Junior/Middle/Senior); tikuvchi — ishbay/oylik va mashina (to'g'ri tikuv/overlok); elektrik va energetika — elektr
  xavfsizligi guruhi (II–V); konchi — vaxta; qishloq xo'jaligi — dala/issiqxona/ferma/bog' va mavsumiy/doimiy;
  muhandis — AutoCAD/Revit/SolidWorks; menejer — jamoa kattaligi; yurist — advokatlik litsenziyasi; olim — ilmiy daraja;
  telekom — balandlikda ish; go'zallik — foiz/oylik, ishchida o'z mijozlari va asboblari; dizayn, marketing, madaniyat
  (ishchi) — portfolio; hunarmand — o'z ustaxonasi; fotograf — doimiy/bir martalik; yuklovchi — doimiy/bir martalik.
- Savollar kasbdan keyin darhol, katalogdagi tartibda; gapdan va kasb nomidan tushunilgani so'ralmaydi ("kafe",
  "sanitar daftarcha", "IELTS", "maktab", "sutkalik", "armiya", "vaxta", "III guruh", "1C va Excel", "Junior"…).
- "Farqi yo'q", "Shart emas", "Yo'q" — e'longa yozilmaydi; qolgan javoblar — ✅ bandlar.
- Tungi va sutkalik navbatchilikda ish vaqti so'ralmaydi.
- Ishchi yozib javob bersa ("maktabda", "o'quv markazi", "ha, bor", "3 guruh") — tugmalardagi matnga qarab tanilaydi.
- Test: har soha ikkala rolda savolli; har savol, variant va e'lon qatori 4 tilda borligi tekshiriladi.

## 2026-11-24 · Kasbga qarab savollar: jinsi, yosh chegarasi, ish vaqti; ustalar bo'limi yashirildi; "Hozir ish qidirmoqda" — yashil (`feat/smart-questions`)

Ega: "aqli odamlarni lol qoldirsin — yozganiga qarab savol bersin, tanlagan kasbiga qarab savol bersin… e'londa jinsi, yoshi
(aniq yosh emas — yosh chegaralari), ish vaqti — ish beruvchi uchun, faqat ishga qarab so'ralsin: usta kerak desa —
qanaqa ustaligini so'raydi, shunga qarab ish vaqtini so'raydi yoki so'ramaydi; ustalar bo'limini olib tashla hozircha —
chalkashtiryapti; «hozir ish qidirmoqda» yashil bo'lsin". Tanlovlar: "Ha, shunday", "Ha, ishchiga ham", "Hamma joydan
yashir". **Migratsiya yo'q**: jinsi, yosh va vaqt ustunlari bazada bor edi (`vacancies.gender`, `age_min/max`,
`work_time_from/to`) — e'lon saqlangach egasining o'z RLS huquqi bilan yoziladi; moderatsiya triggeri bu ustunlarga qaramaydi.

- **AI bilan vakansiya** (`/post/vacancy?ai=1`): har kasbga — "Erkak kerakmi yoki ayol?" (Erkak / Ayol / Farqi yo'q) va
  "Yoshi qancha bo'lsin?" (18–25, 18–35, 25–45, 35–55 yosh, farqi yo'q yoki o'zi: dan–gacha, 14–80).
  "Soat nechadan nechagacha ishlaydi?" (08–17, 09–18, 10–19, boshqa vaqt, kelishiladi) — faqat kerak joyda: masofaviy,
  bir martalik va smenali/erkin grafikda so'ralmaydi.
- **Kasbga xos savollar** (kasbdan keyin darhol): haydovchi — guvohnoma toifasi va mashina kimniki (avtobus, samosval
  kabi texnikada mashina so'ralmaydi; traktorda — toifa ham); kuryer — nimada yetkazadi; tikuvchi — ishbay yoki oylik
  (ishbayda maosh savoli "oyiga taxminan qancha"); usta/quruvchi/elektrik/santexnik — doimiy yoki bir martalik (bir
  martalikda grafik va vaqt so'ralmaydi); IT/dizayn — ofisda, masofadan yoki aralash ("masofadan" — joy so'ralmaydi).
  Javoblar e'lon matniga ✅ bandlar bo'lib tushadi.
- **Gapdan tushunadi**: "C toifa", "С тоифа", "o'z mashinasi bilan", "bir martalik", "dona bay", "masofadan", "25-45 yosh",
  "25 yoshdan 40 yoshgacha", "от 20 до 35 лет", "soat 8 dan 17 gacha", "с 9 до 18", "qiz kerak", "yigitlar", "девушка" —
  qayta so'ralmaydi ("Tushundim:" qatorida ko'rinadi). Kasb nomidan ham ("C toifa haydovchi", "Piyoda kuryer"). Yosh va
  maosh soat deb adashtirilmaydi; "men" (o'zbekcha) va "ayollar kiyimi" jins deb olinmaydi. AI ulangan bo'lsa — faqat
  matnda asosi bo'lsa qabul qilinadi (`keepGender`, `keepAge`, `keepHours`).
- "Ish vaqti qanday?" (5/2, 6/1…) savoli → **"Ish grafigi qanday?"**; e'lon matnida "Ish grafigi: 5/2."
- Jarayon ko'rsatkichi — shu e'longa kerakli savollar soni (masalan, haydovchida 16, masofaviy ishda 13).
- Oxirgi ekran va oddiy formaning tekshirish sahifasi: kasbga xos javoblar, ish vaqti, jinsi, yosh — "O'zgartirish" bilan.
- Telegram kanal posti: "🕘 5/2 · 09:00–18:00", "👤 Ayol · 18–35 yosh".
- **Ishchi e'loni (chatda)**: kasbdan keyin — haydovchi: "Haydovchilik guvohnomangiz qaysi toifada?" va "Shaxsiy
  mashinangiz bormi?"; kuryer: "Nimada yetkazasiz?"; usta: "O'z asboblaringiz bormi?". Tugma yoki yozib ("C", "ha",
  "нет", "velosipedda"); gapda aytilgani so'ralmaydi. Javoblar e'londa ✅ ("Shaxsiy mashinam bor"; "yo'q" yozilmaydi).
  Kasb sohasi serverda aniqlanib kasb tanlovlariga qo'shiladi (`worker-extras.ts`).
- **"Universal ustalar xizmati" yashirildi** (`MASTERS_ENABLED = false`, `features/masters/flags.ts`): yon menyu, planshet
  belgisi, sayt menyusi, footer, bosh sahifa bo'limlari va tezkor havolalar, Profil, sitemap, Telegram kanalga
  joylash. E'lonlar bazada qoladi, eski havolalar (`/ustalar…`) ochiladi; e'lon egalariga "E'lonlarim"da o'z e'loni
  ko'rinaveradi. Qaytarish — bayroqni `true` qilish.
- **"Hozir ish qidirmoqda" — yashil** (nuqta ham); "Hozir ishchi kerak" — qizilligicha.
- Testlar: `requirements.test.ts` (yangi), guide-logic, post-logic, ai-guard, autopost, autopost-format; e2e —
  vacancy-guide (haydovchi, IT masofadan, kuryer, usta), chat-post (haydovchi, usta), masters/simple-app/ai-entry/home-market.

## 2026-11-24 · Kartadagi tugma: "Ko'rish →" (o'ng tomonda), ko'k shaffof shisha, e'lon sahifasi (`feat/open-btn-blue`)

Ega (telefon skrinshoti): "yanada kichiklashtir; rangini ko'k qil; to'rtta burchakdan soya bo'lsin, ichini to'la rang
qilma; 4 ta burchakdan quyosh nuri ozgina tushadi — shunaqa, ko'k rang shaffof bo'lib"; keyin: "rang yaxshi, yozuv
boshqacha, ochishni boshqacha qilish kerak" — tanlovi: ochilishi — **alohida sahifa**; yozuv — "Ko'rish bo'lsin, o'ng
tomonda" (**"Ko'rish →"**, kartaning o'ng tomonida). Migratsiya yo'q.

- "E'lonni to'liq ko'rish" o'rniga "Ko'rish →" (o'ng tomonda): e'lonning o'z sahifasi (vakansiya — /jobs/…, ishchi — /listing/…; u yerda
  hamma ma'lumot, telefon, ariza). Kartaning o'zida ochilish (2026-11-19) va uning server amali (`card-details.ts`) olib
  tashlandi.
- Tugma kichikroq (ko'rinishi 36px, bosiladigan joy 44px — a11y), yozuv ko'k (`text-primary-ink`).
- `.glass-blue` (globals.css): yupqa ko'k tus (to'la rang emas), ko'k chegara, to'rt tomondan yumshoq ko'k soya, ichida
  chetlardan yorug'lik, to'rt burchagida kichik oq "nur" dog'lari (ega so'rovi bilan bezak — faqat shu tugmada).

## 2026-11-24 · Kanalga usta e'lonlari — ishchi e'lonlari kanaliga (`feat/masters-channel`)

Ega: "Kanalga e'lon bordimi, ustalar joylagan?" — yo'q edi (kanalga faqat vakansiya va ishchi e'lonlari chiqardi); ega
tanlovi — "Ishchi e'lonlari kanaliga", "faqat yangilari", "universal ustalar xizmati bo'lsin nomi — ilovada ham, e'londa
ham". **Migratsiya 0090 prod'ga qo'llandi** (ega: "o'zing qo'lla"; `apply_migration`, 2026-11-24): `channel_posts.entity_type`
— `master` ham; qatorlar 88 → 88 (ma'lumot o'zgarmadi). `APPLIED_UNTIL = 90`.

- Bo'lim nomi — **"Universal ustalar xizmati"** (ru "Сервис универсальных мастеров", en "Universal masters service"):
  menyular, bo'lim sahifasi, admin; kanal postining boshida ham — "🛠 Universal ustalar xizmati".

- Faol, haqiqiy (demo emas), egasi bloklanmagan usta e'loni — ishchi e'lonlari kanaliga, bir marta: darhol katalogga
  chiqsa — joylangan zahoti; tekshiruvdan o'tgani — fon navbati bilan (oxirgi 24 soat). Sozlama — "Ishchi e'lonlari va
  ustalar": o'chirilsa, ustalar ham chiqmaydi; alohida kanal ko'rsatilsa — o'sha kanalga.
- Post: "🛠 Universal ustalar xizmati", kategoriya (yoki "Boshqa xizmatlar"da ustaning o'z yozgani), sarlavha, xizmatlar,
  joy, tajriba, narx, tavsif (avtomatik tavsif takrorlanmaydi). Ism va telefon yo'q — "📞 Bog'lanish" saytdagi e'lonning
  aloqa qismiga. Rasm — e'lon rasmi (AI) yoki birinchi ish namunasi; ikkalasi ham yo'q — rasmsiz.
- Admin "Telegram kanal": "Ishchi e'lonlari va ustalar (ISHCHI)".

## 2026-11-24 · Ustalar: e'lon rasmi (AI) — 0089 (`feat/master-images`)

Ega: "ustalarda ham rasm yaratish bo'lsin"; "bazani yangila" (2026-11-24). **Migratsiya 0089 prod'ga qo'llandi**
(Supabase, `apply_migration`, 2026-11-24): `listing_images.entity` — `master` ham, `claim_listing_image` — `master` ham.
Hech narsa o'chirilmadi (oldin 9 ta rasm qatori — keyin ham 9 ta); anon/authenticated'ga ruxsat yo'q (tekshirildi).
`APPLIED_UNTIL = 89`, `pending.sql` — bo'sh.

- "Usta bo'lish"ning oxirgi oynasida — "E'lon rasmi" (AI; ish joyi va asboblar, odam portreti emas; ixtiyoriy).
- Rasm — kartada (ish namunasi bo'lmasa) va e'lon sahifasida banner. Ish namunalari — alohida (faqat ustaning haqiqiy
  ishlari; AI rasm u yerga qo'shilmaydi).
- Sahna xizmat kategoriyasi bo'yicha (konditsioner, santexnika, elektr, maishiy texnika, ta'mir, bo'yoq, qurilish,
  payvand, qulf, yuk tashish, mebel). Xarajat chegaralari — vakansiya va ishchi e'lonlari bilan bir xil.
- Ortga qaytarish (kerak bo'lsa): `listing_images_entity_check` — ('vacancy', 'worker'), `claim_listing_image` — 0087 dagi
  ko'rinish (avval `entity = 'master'` qatorlarini o'chirish kerak).

## 2026-11-24 · Chatda tayyor xat va qadalgan e'lon, shifokor/o'qituvchi savoli, ustalar qidiruvi (`feat/chat-intro-professions`)

Ega (telefon skrinshotlari): "Chatda yozishni bossa — e'lon qadalib, «Assalomu alaykum»dan boshlanadigan rasmiy tayyor
matn"; "shifokor/doktor deb yozsam — doktorant PhD bo'lib joylandi; doktor desa — qanday doktor, o'qituvchi desa — qanday
o'qituvchi" (qo'shimcha savol — **faqat guruhlarda**, ega tanlovi: oshpaz, buxgalter kabi aniq kasbda so'ralmaydi);
"E'lonni to'liq ko'rish — kichikroq, sariq shishasimon"; "ustalarda qidirsam bo'lmadi; qanday yozmasin tanib topsin".
Migratsiya yo'q. (Ustalar e'loni rasmi — alohida, bazaga 0089 qo'llangach.)

- **Chat:**
  - Suhbat tepasida — qadalgan e'lon (rasm yoki belgi, sarlavha, hudud; bosilsa — e'lon sahifasi).
  - Yozish maydonida tayyor rasmiy xat (faqat hali yozmagan tomonga; o'zgartirsa bo'ladi): ish beruvchidan ishchiga —
    "Assalomu alaykum, {ism}! «…» e'loningizni Ish topdim platformasida ko'rdim. Sizni bizga kerakli xodim deb o'yladim…";
    ishchidan vakansiyaga va arizachiga ham. uz/ru/en.
  - Sarlavhadagi kichik "E'lon: …" yozuvi o'rniga — qadalgan karta.
- **Kasbni tushunish:**
  - "Shifokor", "doktor", "vrach" — "Shifokorlar" guruhi: "Aynan qanday shifokorsiz?" (avval "tushunmadim" /
    "Tayanch doktorant (PhD)"). Guruhning aynan yozilgan sinonimi endi qidiruvda ham guruhni topadi ("kamaz", "frontend").
  - Variantlar ro'yxatida yopiq holatda har yo'nalishdan bittadan (terapevt, kardiolog, pediatr); hammasi — qidiruv bilan.
  - Ish beruvchi yordamchisida ("shifokor kerak") — turli yo'nalishdagi 12 tagacha shifokor (doktorantlar emas).
- **Karta:** "E'lonni to'liq ko'rish" — kichikroq, sariq shishasimon, soyali.
- **Ustalar:**
  - Qidiruv: "konditsioner ustasi kerak", "santexnk", "сантехник", "kir yuvish mashinasi" — kategoriya tanib olinadi
    (lotin/kirill/rus, qo'shimchalar, imlo xatosi), natija o'sha kategoriyadan; sarlavha va chip ham.
  - "Qanday ustasiz?" — yozib ham bo'ladi: "Topildi: Konditsioner ustasi"; tanilmasa — "Boshqa xizmatlar", yozgani xizmat.

## 2026-11-23 · Bosh sahifa: "nurli shisha" tugmalar, pastki menyuda "Bosh sahifa", e'lon tanlovi (`feat/home-tiles-glass`)

Ega: tugmalar uchun variantlardan **1 — nurli shisha**; "Bosh sahifa qo'shilsin pastga"; "e'lon berish bosilganda
birinchisi 'Ishchi izlash uchun', ikkinchisi 'Ish izlash uchun' deb chiqsin". Migratsiya yo'q.

- **Uchta tugma (nurli shisha):** "Ish qidiryapman" va "Ishchi qidiryapman" — to'q ko'k oynali tugmalar, oq yozuv,
  dumaloq belgi; ichida burchakdan ko'k/turkuaz nur, pastda yumshoq dog', tepada ingichka yaltirash. "E'lon berish" —
  shu uslubda sariq. Bosilganda biroz ko'tariladi. 320px'da yozuv so'z o'rtasidan bo'linmaydi (test).
- **Pastki menyu (telefon) va yon menyu (kompyuter):** birinchi bo'lim — **"Bosh sahifa"** ("/"). Kirgan foydalanuvchi
  ham "/" da endi Bosh sahifani ko'radi (avval chatga o'tkazilardi). Suhbat — "Qidiruv" (/chat).
  - Bosh sahifadagi qidiruv, "Ish/Ishchi qidiryapman" va "E'lon berish" — "Qidiruv"da yangi suhbat bo'lib ochiladi
    (`/chat?…&from=home`; oldingi suhbat tozalanadi, manzil o'zi tozalanadi).
  - Kirgandan va profil tugagach — avvalgidek chatga (ega, 2026-11-20).
- **"E'lon berish" tanlovi:** savol "E'lon nima uchun: ishchi izlash uchunmi yoki ish izlash uchunmi?"; tugmalar
  tartibi — 1) "Ishchi izlash uchun" (vakansiya), 2) "Ish izlash uchun" (o'zim haqimda e'lon). Rus va ingliz
  tillarida ham.
- Brend qo'riqchisi: `home-start.tsx` uchun "blur" — ega so'rovi bilan istisno.

## 2026-11-23 · Bosh sahifa kompyuterda kengroq va oynali yon menyu (`feat/home-wide`)

Ega (kompyuter skrinshoti): "sahifa juda tor" — katta ekranda o'rtada ingichka ustun, ikki yon bo'sh; "yon bar oynani
dizaynini mukammal qil, oynali qilib, ranglar ketma-ketligini mukammal ishla" — variantlardan **A (och shisha)**.
Migratsiya yo'q.

- **Yon menyu (kompyuter, kirgan foydalanuvchi):**
  - Ekran chetidan ajralgan, yumaloq burchakli oynali (shisha) panel. Orqasidan ko'k, sariq va turkuaz rangli xira
    dog'lar ko'rinib turadi.
  - Ranglar bir tartibda: "E'lon berish" — sariq (bosh sahifadagi tugma bilan bir xil), tanlangan bo'lim — och ko'k
    plita va chap chiziq, qolgan bo'limlar — bir xil kulrang. Avvalgi jigarrang "Qidiruv" va turkuaz "Universal
    ustalar" o'rniga oddiy qatorlar.
  - Brend qo'riqchisi: `app-shell.tsx` uchun "blur" — ega so'rovi bilan istisno.

- **Kenglik:** bosh ekran (chat bo'sh holati) kompyuterda kengroq: 1024px'dan — 64rem, 1280px'dan — 72rem,
  1536px'dan — 80rem. Telefon va planshetda o'zgarish yo'q. Suhbat boshlangach — avvalgidek o'qish uchun tor ustun.
- **Joylashuv (keng ekranda):** qidiruv qatori bir qatorda (matn · hudud · "Qidirish"); tezkor bo'limlar bir qatorda;
  "Eng yangi vakansiyalar" — 2 ta karta yonma-yon; "Barcha vakansiyalar (N)" o'rtada; sarlavha kattaroq.
- **Video:** birinchi kirishda ochiladigan video kengaymaydi (o'rtada, avvalgi o'lchamda).

## 2026-11-23 · Qidiruv qatoridagi yozuv va yangi "E'loningiz joylandi" ekrani (`feat/home-hint-done`)

Ega: qidiruv qatoridagi "Kim kerak: oshpaz, haydovchi…" kesilib qolardi — "Yozing, o'zingizga mosini toping" bo'lsin va
sig'sin; "E'loningiz joylandi" ekranining dizayni yoqmadi — variantlardan **A (yengil)** tanlandi. Migratsiya yo'q.

- **Qidiruv qatori:** ichidagi yozuv — "Yozing, o'zingizga mosini toping" (ish beruvchi va ish izlovchida bir xil).
  Tor telefonda kesilmaydi, ikkinchi qatorga o'tadi (320px'da ham to'liq).
- **"E'loningiz joylandi" ekrani** (vakansiya, ishchi e'loni, AI bilan e'lon — bitta komponent):
  - Katta yashil ramka o'rniga — yumaloq belgi, "E'loningiz joylandi!" va qisqa matn.
  - Joylangan e'lonning kartasi: nomi, maoshi, joyi va "Faol · Qidiruvda ko'rinyapti". Bu yozuv faqat e'lon
    haqiqatan qidiruvda ko'ringanda chiqadi.
  - Bitta katta tugma ("Ishchilarni ko'rish"). Ostida yonma-yon ikkita kichik tugma: "E'lonni ko'rish" va "Ulashish".
    "Ulashish" telefonda ulashish oynasini ochadi, kompyuterda havolani nusxalaydi.
  - Tekshiruvdagi va to'lov kutayotgan holatlar ham shu uslubda; "joylandi" deyilmaydi.

## 2026-11-23 · Yangi bosh ekran: qidiruv qatori va sariq "E'lon berish" (`feat/home-search-first`)

Ega variantlardan tanladi: bosh sahifa — **C (qidiruv qatori)**, pastki menyu — **hozirgidek 3 ta**, rang — hozirgi ko'k,
faqat **"E'lon berish" sariq**. Migratsiya yo'q.

- **Bosh ekran (chat bo'sh holati, "/" va "/chat"):**
  - Sarlavha "Ishingiz shu yerdan boshlanadi!".
  - Qidiruv qatori: kasb + hudud ro'yxati ("Butun O'zbekiston", viloyatlar, "Masofaviy") + "Qidirish". Natija shu
    chatda chiqadi, tanlangan hudud qayta so'ralmaydi. Matnda hudud aytilgan bo'lsa ("Samarqandda oshpaz") — o'sha
    hudud olinadi. Viloyat shu qurilmada eslab qolinadi. Ish beruvchi rejimida qator ishchilarni qidiradi.
  - Uchta katta tugma: "Ish qidiryapman", "Ishchi qidiryapman" va sariq **"E'lon berish"**. "E'lon berish"da kimligi
    so'ralmaydi: ikkala variant chiqadi ("O'zim haqimda" / "Vakansiya").
  - Tezkor bo'limlar: Yangi vakansiyalar, Kunlik ishlar, Talabalar uchun, Universal ustalar, Masofaviy. Ish
    beruvchida: Barcha ishchilar, Tajribali, Yaqin ishchilar, Universal ustalar.
  - **"Eng yangi vakansiyalar"**: bazadagi haqiqiy 2 ta e'lon va "Barcha vakansiyalar (N)". E'lon bo'lmasa bo'lim
    ko'rinmaydi. Ish beruvchida — yangi ishchilar.
  - "Qanday ishlaydi?" videosi birinchi kirishda tepada ochiq (avvalgidek), ko'rilgach — pastda kichik tugma.
  - Pastdagi yozish maydoni bosh ekranda yashirin (ikkita matn maydoni bo'lmasin), suhbat boshlangach chiqadi.
- **Tanishuv (tugmalar bilan):** sariq "E'lon berish" telefonda ham tushuntiriladi, "Ishchi qidiryapman"dan keyin.
- **Rang:** `--highlight-hover` qo'shildi. Sariq ustida to'q matn (kontrast testida tekshiriladi).
- **Testlar:** e2e'da bosh ekrandan yozish endi qidiruv qatoridan (`homeSearch`). Yangi testlar: tartib va 320–1280px
  sig'ishi (tugma yozuvi so'z o'rtasidan bo'linmaydi), qator + viloyat → savolsiz natija, sariq tugma.

## 2026-11-22 · ISH TOPDIM 2.0 — 1-bosqich: qidiruv, matnlar, haqiqiylik (`feat/ish-topdim-2`)

Ega: "foydalanuvchi «ish kerak», «voditel», «oshpaz», «работа» deb yozsa ham mazmunan mos natijalarni topishi kerak";
"320px dan 1920px gacha hech qanday matn boshqa element ustiga chiqmasin"; "mavjud bo'lmagan ish o'rinlari, soxta
kompaniyalar va sun'iy statistikalar ko'rsatilmasin"; "Supabase'dagi ma'lumotlar saqlansin". Migratsiya yo'q.
Audit: `docs/ISH_TOPDIM_2_AUDIT.md`, hisobot: `docs/ISH_TOPDIM_2_FINAL_REPORT.md`.

- **"ish kerak", "работа":** "Kasbingiz qanday?" savolida birinchi tugma **«Hamma ishlar»** (ish beruvchida —
  «Hamma ishchilar»). "farqi yo'q", "hammasi", "любая", "все" deb yozish ham shu ma'noda tushuniladi.
- **Butun soha so'zlari:** "kuryer", "доставка", "IT", "айти", "call-markaz" yozilsa, shu sohaning hamma vakansiyalari
  chiqadi. Avval faqat "Piyoda kuryer" qidirilardi.
- **Bo'sh natijada:**
  - Shu kasbga tegishli so'z e'lon nomlarida qidiriladi ("Shunga yaqin ishlar").
  - Yaqini ham bo'lmasa — **"Hozir shu kasblarda ish bor:"**: haqiqiy, sanalgan e'lonlari bor kasblar, bir bosishda
    qidiriladi.
- **Kasbni tushunish:** "manual qa" endi "Manual QA" (avval "Manual terapevt"). Qisqa so'zlar (qa, hr, ux, it)
  tashlab yuborilmaydi. "grushik" → "gruzchik". "vakansiya" so'zi kalit so'z emas.
- **Moderatsiya xatosi:** katalogdagi "Sex boshlig'i" ("цех") va "tikuv sexi" kabi e'lonlar yashirilib, egasi
  bloklanardi. Yalang'och "sex" qoidadan olindi. "seks", "sexy", "sexual" o'z joyida.
- **Matnlar (434 tekshiruv: 320…1920px, uz/ru/oz, katta shrift):**
  - Profilda telefon raqami tahrirlash tugmasi ostida qolardi — tuzatildi.
  - Tariflarda narx pastki qatorga tegardi — tuzatildi.
  - CI'ga 768 va 1920 qo'shildi.
- **Chat:** Profilda rol almashtirilsa, oldingi rolning yarim qolgan suhbati tiklanmaydi. Avval ish beruvchi
  ekranida ishchi savoli ("Kasbingiz qanday?") kutib turardi.
- **Benchmark:** `npm run bench:search` — lokal stendda 1224 ta namunaviy vakansiya va 84 so'rov. Natija: 84/84,
  p95 ≈ 170 ms. Seed faqat `ishuz_e2e` bazasida ishlaydi.

## 2026-11-22 · Moslik olib tashlandi, e'longa izoh, chatdagi tuzatishlar (`feat/no-matching`)

Ega: "moslikni hamma joydan olib tashla, umuman kerak emas — ish beruvchilar uchun ham, ish qidiruvchilar uchun ham";
"mavjud e'lonlarni ko'rdi — tagida kichkina «+ E'lon joylash»"; "izoh yozish bo'lsin — obed, yo'lkira tekin… chiroyli
e'lon qilib taxlash kerak, keyin joylash"; "pastdagi yozuv har bitta so'rovda o'zgarsin, jo'natish belgisi qimirlab
tursin"; skrinshotlardagi xatolar. Moslik bildirishnomalari: "ular ham o'chsin". Migratsiya yo'q.

- **Moslik yo'q**: kartalardagi «Mos»/foiz belgisi, vakansiya va ishchi sahifasidagi moslik bloki, «Sizga mos» bo'limi,
  arizalardagi «Mosligi bo'yicha» saralash, vakansiya boshqaruvidagi «Mos ishchilar», «Moslik tahlili» sahifasi, «PRO
  kuzatuv» (mos ish chiqsa — xabar) va uning tugmalari olib tashlandi. Eski havolalar boshi berk emas: `/cabinet/matches` →
  E'lonlarim, `/jobs/…/moslik` → vakansiyaning o'zi, `/ai-alerts` → Profil. «Telegramni bog'lash» sahifasi — faqat ulash.
- **Bildirishnomalar**: «mos ish / mos nomzod topildi» xabarlari ro'yxatda va sonda ko'rinmaydi, Telegram'ga yuborilmaydi
  (o'qilgan, `skipped`/`matching_off`); moslik navbati ishga tushirilmaydi. «Yangi ariza» xabarida «· Juda mos» yo'q.
- Tariflar va to'lov oynasida «PRO kuzatuv» va «mos ishchilarga xabar» endi va'da qilinmaydi; PRO kuzatuvga yangi to'lov
  qabul qilinmaydi. Matnlardagi «mos» so'zi (sarlavha, yordamchi, bo'sh holatlar) oddiyroq so'zlarga almashtirildi.
  Saqlangan qidiruv xabari qoldi («Shu so'rov bo'yicha yangi ish chiqsa, xabar beramiz»).
- **Izoh**: vakansiya yordamchisida «Qo'shimcha izoh bormi?» qadami (Obed tekin, Yo'lkira tekin, Yotoqxona bor… yoki o'zi
  yozadi), ishchi e'lonida — chatda (tajribadan keyin) va /ai/post oynasida. «obed, yo'lkira tekin» → «✅ Obed tekin» /
  «✅ Yo'lkira tekin»: bandlarga ajratiladi, telefon/havola olib tashlanadi, takrorlar yo'q. E'lon sahifasida va
  ko'rinishida yashil belgili ro'yxat. «yo'q» deb yozsa — izohsiz.
- **Chat**: natijalar ostida kichik «+ E'lon joylash» (ish izlovchi — shu chatda, qidirgan kasbi bilan; ish beruvchi —
  vakansiya yordamchisi); pastdagi yozuv har savolga mos (telefon savolida «Masalan: 90 123 45 67» va raqam klaviaturasi);
  jo'natish strelkasi sekin tepaga qimirlab turadi (harakatni kamaytirish yoqilgan bo'lsa — yo'q).
- **Tuzatishlar**: arizalar filtri qatori sig'adi; «Ish qidiruvchi ko'rinishi»dagi tugma va joy nomi kesilmaydi; vakansiya
  sahifasidagi bo'limlar qatori («Manzil» va boshqalar) kesilmaydi.

## 2026-11-22 · E'lon rasmi — joylashdan oldin (`feat/image-before-publish`)

Ega: "nimaga rasm yaratilmadi? rasmni e'lon joylashdan oldin yaratish kerak, ma'qul kelsa joylash kerak". Sabab: OpenAI
hisobida balans yo'q edi (429 credit_balance_exhausted) — ega to'ldiradi.

- **Rasm endi tekshirish sahifasida**, «Joylash»dan oldin: «Rasm yaratish» → rasm shu yerda ko'rinadi → ma'qul bo'lsa —
  e'lon shu rasm bilan joylanadi; «Boshqa rasm» — yangisi; «Rasmsiz» — olib tashlanadi. Vakansiya (oddiy forma va AI bilan
  oson joylash), ishchi e'loni (forma, /ai/post, chatdagi e'lon kartasi) — hammasida. Joylangandan keyingi savol olib
  tashlandi. Tahrirda ham shu yo'l (yangi rasm eskisining o'rnini oladi).
- Rasm qoralama sifatida yaratiladi va joylanganda e'longa biriktiriladi; begona e'lon id'si qoralama bo'la olmaydi.
- **OpenAI tomonidagi xato** (balans tugagan, chegara, xizmat ishlamayapti) urinish hisoblanmaydi va «Rasm xizmati hozir
  ishlamayapti — e'lonni rasmsiz joylashingiz mumkin» deb aytiladi (avval e'lon «3 marta urinildi» deb qulflanib qolardi).

## 2026-11-22 · Chatdagi kartalar rasm bilan (`feat/card-images`)

Ega: "rasm yaratib bersin chiroyli qilib e'lonlar uchun, ilovada ham rasm bilan ko'rinsin". Tanlov: yangi e'londa rasm —
so'rab (hozirgidek), eski e'lonlarga yaratilmaydi.

- Chat natijasidagi vakansiya va ishchi kartalari tepasida rasm: haqiqiy ish joyi surati («Ish joyi surati»), bo'lmasa —
  egasi yaratgan AI e'lon rasmi (belgisiz — ega: "«AI rasm» yozuvi bo'lmasin"). Rasmsiz e'lon — avvalgidek.
- Ishchi e'loni uchun AI rasmda endi kameraga qaragan portret chizilmaydi — ish joyi va asboblari (odam bo'lsa — orqadan yoki
  uzoqdan): belgisiz rasm e'lon egasining o'z surati deb o'ylanmasin.

## 2026-11-22 · Ovozli video va tugmalar bilan ovozli tanishuv (`feat/intro-voice`)

Ega: "video ovozini ber, keyin ilovaga kirganda ilovani ovozli tushuntirsin, tugmalar nima vazifani bajarishini — uni ham
ovozini ber". Ovozlarni ega ElevenLabs'da yaratib yubordi ("Farruh — Confident", erkak ovozi).

- **Video-tushuntirish** endi ovozli: "Ha, yoqing" — ovoz bilan, "Ovozsiz" — yozuv bilan. Sahnalar ovozdagi gaplar bilan
  bir vaqtda almashadi (29 soniya).
- **Tugmalar bilan tanishuv** video tugagach yoki yopilgach boshlanadi (avval ikkalasi bir vaqtda chiqib qolardi): ikki
  katta tugma, yozish maydoni, Qidiruv · E'lonlarim · Profil, keyin yuqori panel (E'lon berish, xabarlar, til, kirish,
  qo'ng'iroqcha). Har biri yoritiladi va ovoz bilan aytiladi. Videoda "Ovozsiz" tanlansa — tanishuv ham jim.
- Eski (endi yo'q bo'lgan) tugmalar — "Bosh sahifa", "Ishlar", "Sohalar", "Boshqaruv"… — tanishuvdan olib tashlandi.

## 2026-11-22 · Kanal postida heshteglar yo'q (`fix/channel-no-hashtags`)

Ega (kanaldagi postni belgilab): "shu belgilagan narsani olib tashla"; "ishchi ish qidiryapti, ish beruvchi ishchi
qidiryapti deb kelsin".

- Post matni boshida endi oddiy yozuv: "💼 Ish beruvchi ishchi qidiryapti" (vakansiya) / "👤 Ishchi ish qidiryapti"
  (ishchi). Heshteglar (#kasb #tuman) va "VAKANSIYA · / ISHCHI ·" yo'q. Faqat yangi postlarga; eskilari o'zgarmaydi.

## 2026-11-22 · Korporativ uslub, chat ketma-ketligi, kanalda ishchi raqamisiz (`feat/corporate-chat`)

Ega: "har bir oyna jiddiy, korporativ bo'lsin (oq + to'q ko'k)"; "avval 2 ta variant — ish qidiryapman / ishchi qidiryapman,
keyin ketma-ket"; "tanlashda boshida 3 tasi, «Tanlash» bosilsa hammasi yoki qidiruvga yozsin"; "kanalga nomeri bilan
bormasin — «Bog'lanish» raqam ochishga olib borsin"; "tepada video bilan tushuntirsin, ovozga ruxsat so'rasin".

- **Uslub (K1)**: ish beruvchi paneli to'q ko'k (avval binafsha), ishchi — yorqin ko'k; burchaklar kichikroq, soyalar yassi.
- **Chat bosh ekrani**: tepada qisqa video-tushuntirish (animatsiya, yozuv; ovoz — keyin qo'shiladi), sarlavha va ikki katta
  tugma — «Ish qidiryapman» / «Ishchi qidiryapman». Tugma bosilsa rejim ham shunga o'tadi.
- **Ketma-ketlik**: kasb (ommabop 3 tasi + «Hammasini ko'rish» + qidiruv) → viloyat (3 tasi + qolgani + qidiruv) →
  «Endi nima qilamiz?»: ish izlovchiga «Mavjud e'lonlarni ko'rish» / «O'zim haqimda e'lon berish» (kasb va viloyat bilan
  boshlanadi), ish beruvchiga «Mavjud ishchilarni ko'rish» / «Vakansiya joylash». Bitta to'liq gap yozilsa — darhol natija.
- «Aynan qanday o'qituvchisiz?» va e'londagi viloyat ham shu tanlovda: 3 tasi, hammasi, qidiruv.
- «E'lon joylamoqchiman» (kimligi aytilmagan) — rejimdan taxmin qilinmaydi, ikkala variant chiqadi.
- **Ishchi e'loni sahifasi** professional ko'rinishda: sarlavha (kasb), kutilayotgan maosh, odam qatori, «Ma'lumotlar» /
  «O'zi haqida» bo'limlari (hudud, tajriba, soha, ish grafigi).
- **Vakansiya sahifasi** ham shu uslubda: «Vakansiya» yorlig'i, sarlavha, katta ko'k maosh, holat; ish beruvchi qatori;
  asosiy shartlar (bandlik, grafik, tajriba, manzil) ikki ustunda; raqamlar (joylangan, ko'rishlar, arizalar) — pastda
  kichik qatorda; bo'limlar havolalari — tab ko'rinishida (bo'limlar avvalgidek ochiq).
- Testlar: ochilgan raqam oldingi yugurishdan qolmaydi (ai-post), joylashuv sahifa boshidan o'lchanadi (detail-pages),
  oqimda kelayotgan yashirin sahifa nusxasi hisobga olinmaydi (motion).
- **Telegram kanal**: ishchi postida raqam yo'q, tugma — «📞 Bog'lanish» (saytda e'londagi raqam ochish bo'limi). Vakansiya
  postida raqam avvalgidek. Formadagi yozuvlar shunga moslandi.

## 2026-11-22 · Ishchi raqamini ochish (4-bosqich, `feat/contact-unlock`)

Ega (master prompt, 4-bosqich): "ish beruvchi ishchi raqamini 5 000 so'mga ochadi (narx — admin), bir marta to'lanadi,
raqam ochilgach ochiq qoladi; Payme/Click kalitlari bo'lmaguncha — bepul". Tanlov: A varianti (narx tugmaning o'zida);
bepul davrda ham raqam ochilganda chat ochilsin; raqami yo'q e'lon — eslatma va qidiruvdan yashirish.

- **E'lon sahifasi va chatdagi ishchi kartasi**: bepul davrda "Raqamni ko'rsatish" — raqam, "Qo'ng'iroq qilish" va
  "Chatda yozish". Pullik rejimda "Raqamni ochish · 5 000 so'm" → to'lov oynasi (balans yetsa — hamyondan bir bosishda,
  aks holda Payme/Click) → raqam va chat shu sahifaning o'zida. Mehmonga — avval kirish, keyin shu e'longa qaytadi.
- **Bir marta — doim ochiq**: juftlik (kim kimning raqamini ochgan) saqlanadi; qayta ochish bepul, ochishlar soni
  cheklanmaydi. Ikki marta to'lab qo'yilsa — ortiqchasi hamyonga qaytadi.
- **Chat faqat raqam ochilgan juftlik uchun**: "Chatda yozish" suhbatni ochadi, sarlavhada "E'lon: <kasb>".
- **Admin → Tezkor boshqaruv**: "Ishchi raqamini ochish pullik" (o'chiq; Payme/Click ulanmaguncha yoqilmaydi) va
  "Raqam ochish narxi" (5 000 so'm).
- Pullik rejimda ishchi raqami boshqa yo'llardan ham chiqmaydi: mehmon tugmasi, eski sahifa chaqiruvi, hisob raqami,
  saqlangan ishchilar, Telegram kanal posti. Ish izlovchi uchun hammasi bepul (vakansiya raqamlari o'zgarmadi).
- **Raqami yo'q ishchi e'loni** qidiruvga chiqmaydi; egasiga Profilda va E'lonlarimda "Raqam qo'shish" eslatmasi, holat —
  "Raqam yo'q — qidiruvda ko'rinmaydi". Raqam qo'shilishi bilan e'lon o'zi qaytadi.
- Baza: `0088_contact_unlocks.sql` (pending.sql da, 0087 bilan birga). Qo'llanmaguncha sayt avvalgidek ishlaydi.

## 2026-11-21 · E'lon chatning o'zida (3-bosqich, `feat/chat-post`)

Ega (master prompt, 3-bosqich): "e'lon berish shu chatning o'zida: bittadan savol, so'ng tayyor e'lon kartasi va «Joylash»
tugmasi; rozilik — tugma ostida yozuv". Tanlov: "kasb, viloyat, ism, tajriba — tajriba bormi degan joyiga yozsin;
«raqamingizni to'lagan» deyilmasin".

- **Ishchi e'loni chatda**: "o'zim haqimda e'lon bermoqchiman" (yoki "E'lonlarim"dagi "+ E'lon joylash", "topilmadi"
  blokidagi "O'zingiz haqingizda e'lon qoldiring") — alohida ekranga o'tmaydi. Savollar bittadan: kasb (yoziladi;
  tushunilmasa — yozilganidek qaytarib, yana so'raladi; guruh bo'lsa — "aynan qaysi biri?" tugmalari) → viloyat
  (tugmalar) → ism (hisobda bo'lsa so'ralmaydi) → tajriba (yozadi — "2 yil", "6 oy", "yo'q" — yoki tugma) → telefon
  (yoziladi, majburiy; chala bo'lsa qayta so'raladi). Gapda aytilgani qayta so'ralmaydi ("Men oshpazman, …").
- **Tayyor karta**: kasb, ism, joy, e'lon matni (faqat aytilganlardan), raqam o'rtasi yopiq. Ostida "Joylash" va
  rozilik: "«Joylash»ni bossangiz, e'loningiz va telefon raqamingiz ish beruvchilarga ko'rsatilishiga rozilik
  bildirasiz." (to'lov haqida so'z yo'q).
- **Mehmon**: "Joylash" — bir marta kirib qaytadi (javoblar shu qurilmada saqlanadi), chatda o'sha karta qaytadi.
- Natija chatda: joylandi / tekshiruvda / rad etildi / to'lov kerak — haqiqiy holat bilan.
- E'lon paytida boshqa narsa yozilsa ("menga haydovchi kerak", "vakansiya joylamoqchiman") — e'lon to'xtaydi, oddiy so'rov.
- Vakansiya — hozircha yordamchi bilan alohida ekranda (o'zgarmadi).

## 2026-11-21 · Chat juda sodda: bitta yozuv va strelka; kanal — oynada (`feat/chat-simple`)

Ega (telefondagi rasm bilan): "panel to'lib qolgan, ortiqcha narsalar kerakmas — bitta strelka pastga belgisi,
«O'zingizga mos ishni yoki ishchini toping», bo'ldi. Telegram kanal ekranga chiqsin — kirgandan keyin «Obuna bo'lish»
yoki «Keyinroq»". Tanlovlar: yozuv o'rtada (A), ustalar — Profilga, tanishtiruv — qaytarilsin.

- **Chatning bo'sh holati**: o'rtada «O'zingizga mos ishni yoki ishchini toping» (hamma uchun bir xil), ostida yozish
  maydoniga qaragan strelka va yozish maydoni. Olib tashlandi: hikoya doirachalari (endi faqat ish beruvchi panelida),
  ostki izoh, misollar, kanal qatori, "Universal ustalar" havolasi. Suhbat boshlangach sarlavha faqat ekran o'qigich uchun.
- **Telegram kanal oynasi** ("Kanalga o'tish" / "Keyinroq") endi birinchi ochilishda ham chiqadi — 2-bosqichdan beri
  til ekrani yo'qligi sababli umuman chiqmay qolgan edi.
- **Tanishtiruv** (tugmalarni tushuntirish, ovozli) yangi mehmonga yana chiqadi — u ham shu sababdan to'xtab qolgan edi;
  kanal oynasi tanishtiruv tugagach chiqadi.
- **Universal ustalar** — Profilda: mehmonga kirish tugmasi ostida, kirganga "Boshqa sozlamalar" ichida birinchi qator.

## 2026-11-21 · Bosh sahifa — darhol chat (`feat/chat-home`)

Ega (master prompt, 2-bosqich): "reklama sahifasi kerak emas — kirgan zahoti chat; jaydari tilda so'rasin; AI kimligini
o'zi aniqlasin; yetishmaganini bittadan so'rasin, hududni bosib tanlasin; natija kartalar bilan shu chatda". Keyin:
"muloyim, aniq, jaydari so'zlar bilan so'rasin — odamlar nima haqda so'ralayotganini aniq bilsin".

- **Bosh sahifa ("/") = chat** (mehmon ham, kirgan ham — bir xil ekran). Tepada savol: mehmonga "Ish kerakmi yoki
  ishchi? Yozing — topib beramiz.", ish izlovchiga "Qanday ish qidiryapsiz?", ish beruvchiga "Sizga qanday ishchi
  kerak?". Ostida bosiladigan misollar — maydonga tushadi, o'zi yuborilmaydi. Birinchi ochilishda ham til/rol ekrani
  yo'q (u faqat kirish oqimida). Reklama sahifasi (qidiruv paneli, "Bo'limlar", yangi vakansiyalar, raqamlar, rejim
  almashtirgich) olib tashlandi; admin joylagan hikoyalar (doirachalar) sarlavha ustida, "Telegram kanalimizga obuna
  bo'ling" qatori misollar ostida qoladi (ega: "Telegram kanal qolsin").
- **AI rolni o'zi aniqlaydi**: "men elektrikman, ish kerak" — ish qidiradi; "menga haydovchi kerak" — ishchi qidiradi.
  Aniq bo'lmasa — bitta savol, ikki tugma ("Men ish qidiryapman" / "Menga ishchi kerak"). Mehmonning tanlovi eslab
  qolinadi.
- **Yetishmagani bittadan**: kasb aytilmagan bo'lsa — "Qanday ish qidiryapsiz? Kasbingizni yozing — masalan: …";
  tushunilmasa — bir marta aniqlashtiriladi (yozilganidek: «Kosmonavt»). Hudud — viloyat tugmalari, "Butun
  O'zbekiston", ish uchun "Masofaviy". "Kunlik ish", "masofaviy ish" kabi so'rovda kasb so'ralmaydi.
- **Natija — chatda kartalar**: "Mana, N ta ish topdim:" — avval 3 tasi, "Yana N tasini ko'rsatish", ko'p bo'lsa —
  "Hammasini ro'yxatda ko'rish". Topilmasa — e'lon qoldirish va "Boshqa viloyatda qidirish", pastda shunga yaqinlari.
- **E'lon niyati**: "vakansiya joylamoqchiman" / "o'zim haqimda e'lon bermoqchiman" — qidirmaydi, e'lon tayyorlashga
  tugma beradi (yordamchiga faqat mazmun — kasb, joy — o'tadi).
- **Sekin telefon**: skriptlar yuklanmasdan yuborilsa ham matn yo'qolmaydi (`/?q=…`), yuklangach o'zi yuboriladi.
- Suhbat shu tabda 30 daqiqa saqlanadi; boshqa hisob bilan kirilsa — ko'rinmaydi.
- Tanishtiruvdan "Rol" qadami olib tashlandi (almashtirgich yo'q). Eski reklama sahifasi testlari olib tashlandi,
  qolganlari chatga moslandi.

## 2026-11-21 · Menyu 3 ta bo'lim, E'lonlarim yorliqlari, sodda Profil (`feat/simple-3-tabs`)

Ega (master prompt, ekranma-ekran tanlovlar): "asosiy navigatsiya faqat 3 ta bo'lim; E'lonlarimda faol, yopilgan,
muddati tugagan; profil juda sodda". Keyin: "bir-biriga ariza topshirish bo'lmaydi — bog'lanish faqat telefon orqali".

- **Pastki menyu**: ikkala rejimda bir xil — Qidiruv · E'lonlarim · Profil (avval 5 ta, rejimga qarab). "Qidiruv" —
  AI yordamchi bilan chat (/chat), ko'k pilyula; odamlar o'rtasidagi yozishma bilan adashmasligi uchun shunday nomlandi.
  Ishlar/ishchilar ro'yxatlari, e'lon sahifalari va e'lon berish — "Qidiruv" bo'limida; "Sizga mos" — "E'lonlarim"da.
  Arizalar va takliflar son belgilari menyudan olib tashlandi. Kompyuterning yon menyusi: Qidiruv · E'lonlarim ·
  Xabarlar · Profil.
- **E'lonlarim**: tepada 3 ta yorliq — Faol · Yopilgan · Tugagan (`?holat=`), har birida soni; 320 px da son nom
  ostiga tushadi. Pastda ish izlovchiga "Sizga mos".
- **Profil**: ism, rol, telefon (tasdiqlangan belgisi bilan), ismni o'zgartirish, til, ish beruvchida to'lovlar va
  chiqish. Qolgan hamma narsa (rolni almashtirish, saqlanganlar, xabarlar, xabarnomalar, PRO kuzatuv, sozlamalar,
  yordam) — bitta yig'ma "Boshqa sozlamalar" ichida. "Yuborgan arizalarim" va "Ishga takliflar" qatorlari olib tashlandi.
- Tanishtiruvda "Yordamchi" qadami endi "Qidiruv" bo'limini yoritadi.

## 2026-11-21 · Foydalanuvchi sifatida tekshiruv: topilgan xatolar tuzatildi (`fix/qa-findings`)

Ega: "odam sifatida ilovaga kir, odamlar nima qilmoqchi bo'lsa — hammasini qilib ko'r, xato top". Mahalliy stendda
6 xil foydalanuvchi (mehmon, ish izlovchi, ish beruvchi; uz/ru/en) × 74 sahifa (444 ochilish) va 8 ta to'liq yo'l
(chat, e'lon berish, arizalar, rol almashtirish, chiqish) o'tildi.

- **Pastki menyu**: ish izlovchida "Sizga mos" ochilganda "Ishlar" ham birga yonib turardi — endi faqat bittasi.
  Unit-test: har rejimda istalgan sahifada ko'pi bilan bitta faol bo'lim.
- **Chat: uzun gap tushunilmasdi**: "Toshkentda sotuvchi ish kerak, tajribam 2 yil, oylik kamida 4 million, Chilonzor
  yoki Yunusobod…" — "sotuvchi" so'zi umuman qidirilmas, "Qanday ish?"ga "chilonzor" yozilib, shu so'z bo'yicha
  qidirilardi. Endi uzun gapda avval bitta so'zlar tekshiriladi, to'ldiruvchi so'zlar (tajriba, maosh, hafta, tuman…)
  tashlanadi, viloyatning tuman nomlari kasb deb olinmaydi (ruscha gaplar ham).
- **Chat izohi**: kasb tushunilmasa ("asdkjhqwe") "Hududni tanlang" emas — "Qanday ish kerakligini aniq yozing";
  hammasi tushunilsa — "Javoblarni tekshiring va «Qidirish»ni bosing".
- **Ruscha tor ekran**: bildirishnomalardagi "Отметить все как прочитанные" va ustalar sarlavhasidagi
  "Разместить объявление" 390 px ekrandan chiqib ketardi; o'rtadagi "Найти/Подать" (va kirillchada "Излаш/Эълон")
  320 px da kesilardi — endi "Поиск" / "Излаш", ustalarda telefonda qisqa "Объявление".
- **Sahifa nomi (h1)**: e'lon joylashning 1-qadamida va taklif havolasi sahifasida yo'q edi (ekran o'qigichi uchun).
- E2E: `qa-user-pass.spec.ts` — yuqoridagilar qaytmasin.

## 2026-11-21 · Chat ChatGPT kabi sokin: 2 ta ixcham qator, oq kartalar (`feat/chat-clean`)

Ega: "ChatGPT va biznikini solishtir — katta kartalar balo battar, 2 ta qator bo'lsin, uzunasiga, kamtarin va chiroyli;
tagidagi yozuvlar keraksiz; e'lon berish bosilsa — alohida ekranga; qidiruv oynasi ranglari yemagan, bolalarcha;
yozayotganda ustiga hech narsa chiqmasin".

- **Asosiy chat**: salom va savol — oddiy matn (pufakcha yo'q); ikkita ixcham qator bitta guruhda — "Ish izlash" /
  "E'lon berish" (ish beruvchida "Ishchi izlash" / "Vakansiya berish"), izohsiz. Izlash bosilsa — yozish maydoni darhol
  fokusda (klaviatura ochiladi). E'lon berish — darhol alohida ekran (yordamchi). "Yoki pastga yozing…" va pastdagi
  izoh olib tashlandi. Ustalar — ish beruvchining Izlash qadamida kichik havola.
- **Yozish maydoni**: sokin chegarali, dumaloq tugma (matn bo'lmasa — xira). Telefonda yozilayotganda pastki menyu
  yashiriladi va maydon ekran tagiga tushadi — orada bo'shliq, ostidan matn ko'rinmaydi.
- **Natijalar**: "N ta topildi" — oddiy qalin matn; "Ko'rish" — sokin tugma; yorliqlar kulrang. Topilmadi — oq karta,
  "+ O'zingiz haqingizda e'lon qoldiring" ekrandan chiqmaydi (to'liq kenglik, qatorga o'raladi).
- **Kartalar** (chatdagi): oq, sokin; qizil "Hozir ishchi qidirmoqda" chat kartasida yo'q (e'lon sahifasida bor);
  "E'lonni to'liq ko'rish" — sokin tugma.

## 2026-11-20 · E'lon rasmi (AI): «Rasm yaratilsinmi?» (`feat/listing-image`)

Ega: "e'lon berayotganda oxirida so'rasin — e'lon rasmi yaratilsinmi? Ha bo'lsa, e'lonni avtomatik o'qib, mos real rasm
joylashsin; kanalda ham, ilovada ham ixcham ko'rinsin" (provayder — ChatGPT / OpenAI, ega tanlovi).

- **0087** (`supabase/prod/pending.sql` orqali): `listing_images` (bitta e'longa bitta rasm, holati), ochiq
  `listing-images` bucket, `claim_listing_image` — navbat va xarajat chegarasi: bir kishiga sutkada 5 ta, umumiy 100 ta
  (`app_settings`), bir e'longa 3 urinish; faqat server.
- **Qachon**: e'lon joylangach (yordamchi bilan ishchi e'loni, oddiy forma, vakansiya) — "E'lon rasmi yaratilsinmi?
  Ha / Yo'q". Ha → 20–60 s, keyin tayyor rasm ko'rsatiladi.
- **Rasm**: OpenAI `gpt-image-1.5` (medium, 1536×1024 ≈ $0.05). So'rov e'londan avtomatik — kasb, kasb turi va ish joyi;
  rasmda yozuv yo'q (AI harflarni xato chizadi). Yaratilgan rasm moderatsiyadan o'tadi.
- **Ko'rinishi**: kanal posti rasmi — fon AI surat, chapda soya, yozuvlar (kasb, kompaniya, joy, maosh) shablondan;
  kanalda allaqachon chiqqan post rasmi almashtiriladi. E'lon sahifasida — ixcham keng banner.
- **Yoqish**: Vercel'da `OPENAI_API_KEY` (bo'lmasa savol chiqmaydi, bazaga so'rov ham yo'q). Avval 0087 qo'llanadi.
- E2E stendida OpenAI — soxta (shlyuzda), pul ketadigan so'rov yo'q.

## 2026-11-20 · Rolga mos ilova: menyu, chat, kirish savol bilan (`feat/role-chat`)

Ega (kechqurun): "ishchi panelida Ishchilar nimaga kerak — o'rniga qiziqarli narsa; men ishchiman — «ish yoki ishchi»
nimaga kerak, menga ish qidirish va o'zim haqimda e'lon kerak; Izlash bosilsa pastga strelka — yozing va toping,
chiqmasa «+ e'lon qoldiring»; E'lon berish — «Qanday ish qidiryapsiz?» yozsin, keyin telefon; bitta odam ikkala rolda
bo'lsa adashmasin, ma'lumotlari alohida; kirishdagi rasmlar yoqmayapti — savol bilan kirsin; Telegram'da «Ochish»
bosilsa saytga olib borsin".

- **Kirish ekrani** rasmsiz: "Assalomu alaykum! Nima qidiryapsiz?" → «O'zingizga mos ish qidiryapsizmi?» /
  «Korxonangizga ishchi qidiryapsizmi?» — bitta bosishda (JS'siz ham). Rol ekrani (/auth, /start/rol) — xuddi shunday.
- **Pastki menyu rejimga qarab**: ish izlovchi — **Sizga mos** · Ishlar · Izlash/E'lon · E'lonlarim · Profil;
  ish beruvchi — Ishchilar · **Arizalar** · Izlash/E'lon · E'lonlarim · Profil (tanlov — ega). Bo'limlarda "Orqaga" yo'q.
  "Sizga mos" va "Arizalar" — kirmagan yoki e'lonsiz foydalanuvchiga ham ochiladi: nima bo'lishi va bitta tugma.
- **Chat rolga mos**: ish izlovchi — Ish izlash / E'lon berish (o'zim haqimda); ish beruvchi — Ishchi izlash /
  Vakansiya berish (+ "Usta kerakmi?"). Izlash → "Pastga yozing va toping" + qimirlaydigan strelka, yozish maydoni
  yoritiladi. Topilmasa — "+ O'zingiz haqingizda e'lon qoldiring" (yozgani bilan). E'lon berish → "Qanday ish
  qidiryapsiz? Pastga yozing" → yordamchi (/ai/post yoki /post/vacancy?ai=1) shu gap bilan darhol boshlanadi.
- **Rollar aralashmaydi**: E'lonlarim, Profil va "Sizga mos" — faqat joriy rol; boshqa roldagi e'lonlar — soni va bir
  bosishda o'tish qatori (e'lon "yo'qoldi" deb o'ylamasin). Ish beruvchi vakansiyalari sahifasida ham shunday.
- **Telegram orqali kirish**: botdagi "Ochish" endi Mini App emas — saytni ochadi va o'sha brauzerni ham kiritadi
  (bir martalik havola, 5 daqiqa, 0085 jadvali — yangi migratsiya yo'q). Havola yaratilmasa — avvalgidek Mini App.

## 2026-11-20 · Sodda ilova: 5 ta bo'lim va chat — asosiy ekran (`feat/simple-nav`)

Ega: "ilova chalkash — kirgan odam hech nimani tushunmaydi, ketma-ketliklar chalkash, yozuvlar tushunarsiz. Pastda faqat
Ishchilar, Ishlar, E'lonlarim, Izlash va e'lon berish, Profil — bo'ldi. Kirish oynasidan kirgandan keyin chatga kirsin,
chatda tanlansin: ish qidirish yoki e'lon berish".

- **Pastki menyu** — ikkala rejimda va mehmonda bir xil: Ishchilar · Ishlar · **Izlash/E'lon** (o'rtada, chat) ·
  E'lonlarim · Profil. Xabarlar va bildirishnomalar — yuqori panelda (hamma uchun); alohida "Yordamchi" belgisi olib
  tashlandi. Kompyuterdagi yon menyu va planshetdagi yuqori menyu — xuddi shu bo'limlar (+ Xabarlar).
- **`/chat` — asosiy ekran**: "Assalomu alaykum, Ism! Nima qilmoqchisiz?" → [Izlash] [E'lon berish].
  Izlash → Ish / Ishchi: so'rovnoma va bazadagi haqiqiy e'lonlar shu suhbatda; yoki "Usta" → Universal ustalar
  (pastki menyuda yo'q, shu yerdan). E'lon berish → "Men ish izlayapman" (`/ai/post`) yoki "Menga ishchi kerak"
  (`/post/vacancy?ai=1`) — ikkalasi yordamchi bilan; rejim o'zi qo'yiladi, "Siz kimsiz?" deb qayta so'ralmaydi.
  Pastda yozish maydoni (tanlovsiz ham yozish mumkin).
- **Yo'naltirish**: kirish oqimi tugagach (ikkala rol) — `/chat`; kirgan foydalanuvchi "/" ni ochsa — `/chat`.
  Mehmon uchun "/" — avvalgidek ochiq bosh sahifa.
- **"Ishchilar"** ish izlovchiga ham to'siqsiz ochiladi (qidiruvdagi rejim tushuntirish oynasi olib tashlandi).
- Kirgan foydalanuvchining avvalgi bosh sahifasi ("Bo'limlar", "Yangi ishlar", "Sizga mos ishlar") endi ochilmaydi;
  mos e'lonlar — Profil → "Mos ishlar". Tanishtiruv (tour) chatda ham ishlaydi; ekranda yo'q tugmalar qadami o'tkaziladi.
- Analitika: `nav_chat`, `chat_choice`; `home_view` — "/" va "/chat" da. Test: E2E `simple-app.spec.ts`, eski menyu
  va bosh sahifa testlari yangi tartibga moslandi.

## 2026-11-20 · Ishchi bir nechta e'lon joylay oladi — 100 tagacha (`claude/multi-worker-listings`, 0086)

Ega: "men ishchiman — menga faqat 1 ta e'lon joylay olyapman; 10 ta, 100 ta joylasin kerak bo'lsa". Tanlov (ega): har
biri alohida e'lon (o'z kasbi, hududi, maoshi, raqami), bir kishiga 100 tagacha.

- **Baza (0086)**: har e'lon — `worker_profiles` qatori; shaxsning asosiy qatori (`is_primary`) — avvalgidek arizalar,
  takliflar, rezyume. Qidiruv, e'lon sahifasi, kanal, moderatsiya, raqamlar, rasm qo'shimcha e'lonlar uchun o'zgarishsiz
  ishlaydi. `save_simple_worker_listing`: `new_listing` (yangi e'lon; shu kasb va hududda e'loni bo'lsa — o'sha yangilanadi,
  takror bo'lmasin; 100 tadan ortig'i — `too_many_listings`) va `worker_id` (o'z e'lonini tahrirlash). Taklif qaysi
  e'londan yuborilsa ham shaxsga yoziladi. Maosh/tuman yozish huquqi — egasining barcha e'lonlari.
- **"E'lonlarim"**: barcha ishchi e'lonlari ("O'zim haqimdagi e'lonlar (N)"), har birida o'z "O'zgartirish" va "Ishga
  joylashdim"; pastda **"Yana e'lon joylash"** → `/post/worker?new=1` (bo'sh forma, "Yana bitta e'lon").
  `/post/worker?listing=<id>` — o'sha e'lonni tahrirlash (begonaniki — "Sahifa topilmadi").
- **AI bilan joylash** (bosh sahifa → Yordamchi): har joylash — yangi e'lon (avval eskisining ustiga yozardi).
- "Mening ishchi profilim" so'rovlari (sessiya, onboarding, bot, admin) — asosiy qator.
- Testlar: SQL `multi_worker_listings.test.sql` (22 tekshiruv), E2E `multi-worker-listings.spec.ts`.

## 2026-11-20 · Telefon raqam kanalda ham — bosilsa qo'ng'iroq (`claude/phones-everywhere`)

Ega: "hammaga majburiy qil telefon nomer kiritsin — ishchi qidiruvchi ham, ish qidiruvchi ham; telefon nomerlar 100%
ko'rinsin hammaga; kanalga kelyapti, nomer yo'q; kanalda nomer ustiga bossa telefon qilishga o'tsin — raqamlarni qo'shib
yozish kerak, masalan 998932728766".

Holat (prod, faqat o'qildi): yangi e'londa raqam ikkala formada ham allaqachon majburiy va doim ko'rinadi. Faol
e'lonlardan 2 ta vakansiya va 2 ta ishchi e'lonida raqam ko'rinmaydi — eski "ko'rsatilmasin" tanlovi; ular egalarining
roziligisiz ochilmadi (quyidagi eslatma).

- **Kanal posti — raqam bo'shliqsiz** (`+998932728766`): Telegram uni bosiladigan qiladi, bosilsa qo'ng'iroq
  (`dialable`). Avval "+998 93 272 87 66" edi — bosilmasdi.
- **Ishchi e'loni ham raqam bilan** (avval kanalda raqam yo'q edi): e'londagi raqam(lar) (`worker_listing_phones`, ikkalasi).
  Faqat `WORKER_CHANNEL_PHONES_FROM` dan keyin saqlanganlari — shu paytdan forma "raqam Telegram kanalidagi postda ham
  chiqadi" deydi; avvalgilarga "kanalda ko'rsatilmaydi" deb va'da berilgan edi (qayta joylasa — raqamli chiqadi).
- **To'liq formadagi vakansiya** (e'londa raqam qatori yo'q): kompaniya / ish beruvchi aloqa raqami — onboarding'da
  majburiy, "E'lonlarda ko'rsatiladi"; saytda ham shu raqam ochiq (0084).
- Matnlar 4 tilda: ishchi formasi (kanal izohi, "raqam hammaga ko'rinadi"), AI e'lon oldindan ko'rinishi, suhbat savoli
  ("ko'rsatish yoki yashirishni keyin tanlaysiz" — endi tanlov yo'q), admin "Telegram kanal" tavsifi.
- **"E'lonlarim" eslatmasi**: raqami ko'rinmaydigan eski e'lon kartasida — "Telefon raqamingiz bu e'londa ko'rinmayapti…
  «O'zgartirish»ni bosing" (qayta saqlansa raqam majburiy va ochiq).
- Testlar: `autopost-format.test.ts` (+2: ishchi raqamlari, `dialable`), `autopost.test.ts` (+2: to'liq forma vakansiyasi —
  kompaniya / ish beruvchi raqami; ishchi raqami — faqat yangi matndan keyin saqlangani), E2E `employer-my-listings.spec.ts`
  (+1: eslatma chiqadi va raqam ochilgach yo'qoladi).

## 2026-11-20 · "E'lonlarim"da barcha e'lonlar; e'lon joylangan zahoti kanalga (`claude/my-listings-channel`)

Ega: "e'lon joylangan — E'lonlarimda ko'rinmayapti, e'lon egasi o'z e'lonlarini, barcha e'lonlarini ko'rolmayapti; e'lon
joylagandan keyin srazu kanalga xabar bormayapti".

Sabab (prod ma'lumoti, faqat o'qildi): e'lon ish izlovchi rejimida "O'zim haqimda e'lon" sifatida joylangan (har kishida
bitta — qayta joylash o'shani yangilaydi), egasi esa ish beruvchi rejimida — u yerdagi "E'lonlarim" faqat vakansiyalarni
ko'rsatardi. Kanal: bu e'lon 17-noyabrda kanalga chiqqan edi, kanal esa har e'lonni faqat BIR marta yuborardi — qayta
joylangani hech qachon qayta chiqmasdi.

- **Ish beruvchi "E'lonlarim"** (`/employer/vacancies`): vakansiyalar ro'yxati ostida **"Boshqa e'lonlaringiz"** — o'zi
  haqidagi (ishchi) e'lon va usta e'lonlari, holati va "O'zgartirish" bilan (bo'lmasa bo'lim yo'q). `getMyListings(session,
  { vacancies: false })` — vakansiyalar ikki marta so'ralmaydi.
- **Kanalga darhol** (`postListingNow`): joylash amali muvaffaqiyatli bo'lib e'lon ommaga chiqqan zahoti (after) — shu
  e'lon kanalga, fon navbatini kutmasdan. **Qayta joylangan** (yangilangan) e'lon ham yana chiqadi — oxirgi postidan
  **24 soat** o'tgan bo'lsa (kanal ketma-ket qayta joylashdan to'lib ketmasin); urinishlari tugab xato bilan qolgani —
  darhol. O'sha `channel_posts` yozuvi shartli qayta band qilinadi (migratsiyasiz; ikki server nusxasi bir vaqtda olmaydi).
  Tekshiruvdagi / ish beruvchi tasdig'ini kutayotgan e'lon yuborilmaydi; kanal sozlamasi (o'chirilgan tur, alohida kanal)
  hisobga olinadi.
- **Ish beruvchi tasdiqlanganda** (admin → verifikatsiya "tasdiqlash") kutib turgan vakansiyalari kanalga va egasiga
  darhol (after → `runChannelAutopost`).
- Testlar: `autopost.test.ts` (+5) — yangi e'lon darhol va bir marta; 3 kun oldin chiqqan qayta joylansa — yana, 2 soat
  oldin chiqqani — yo'q, o'sha kuni yana — yo'q; xato bilan tugagani — qayta; ommaviy bo'lmagan / o'chirilgan tur — yo'q;
  alohida kanal. E2E `employer-my-listings.spec.ts` — ish beruvchi "E'lonlarim"ida o'zi haqidagi e'lon (holati,
  "O'zgartirish"), vakansiya ikki marta chiqmaydi; ishchi e'loni bo'lmasa bo'lim yo'q.

## 2026-11-20 · Telegram orqali kirish: "brauzerga qayting" o'rniga "Ochish" (`claude/tg-login-open`)

Ega: "Telegram orqali kirishda «saytga qayting, ochiladi» deyapti — demasin, pastda «Ochish» tursin, bossa ilova ochilsin".

- Botda "✅ Kirish" bosilgach **o'sha xabar o'zgartiriladi** (eski "Kirish / Bekor qilish" tugmalari qolmaydi): "✅ Kirish
  tasdiqlandi! Pastdagi «Ochish»ni bosing — Ish topdim shu yerning o'zida ochiladi." va pastda **"Ochish"** — Mini App
  (bosh sahifa), Telegram ichida initData bilan o'zi kiradi. Xabarni o'zgartirib bo'lmasa — yangi xabar, o'sha tugma bilan.
  Kirishni boshlagan brauzer ham avvalgidek o'zi kiradi.
- Matn 4 tilda (`notifications.telegram.web_login_ok`).
- Test: `webhook/web-login.test.ts` (3) — tasdiq → xabar o'zgaradi + Mini App tugmasi, "qayting" yo'q; o'zgartirib
  bo'lmasa — yangi xabar; muddati o'tgan — tugmasiz izoh.

## 2026-11-19 · Tanishtiruvga o'zbekcha ovoz (`claude/tour-voice`)

Ega ElevenLabs'da ("Farruh — Confident") 20 qatorni bitta faylda yozdirib yubordi. Pauzalar bo'yicha bo'lindi: qatorlar orasidagi
pauza 0,33–0,40 s, gaplar orasidagi 0,2–0,3 s; kesish joylari matn uzunligiga moslab tanlandi (dinamik moslash), E1/E2 chegarasi
W1 bilan taqqoslab tuzatildi. Tekshiruv: bir xil boshlanadigan qatorlar ovoz konverti o'xshashligi — W1/E1 0,97, W7/E7 0,90,
W6/E6 0,77 (bog'liq bo'lmagan juftlik — 0,14). Fayllar: `public/tour/uz/<kod>.mp3` (mono, 64 kbit/s, jami 788 KB), boshi va
oxiridagi jimlik qirqilgan. `TOUR_AUDIO.uz` — 20 kod; kirill o'zbekcha ham shu ovozni ishlatadi. Ruscha va inglizcha — hali
matn bilan. Testlar: unit (har qadam uchun fayl mavjud), E2E (ovozni o'chirish tugmasi, "Boshlash"dan keyin ovoz yuklanadi,
ruscha — ovozsiz).

## 2026-11-19 · Birinchi kirgandagi tugmalar tanishtiruvi (`claude/app-tour`)

Ega: "1-chi kirganlarga tugmalar vazifasini tushuntirsin — o'sha tilda; matnlarini tashla, ovozlarini men yozaman".

- `AppTour` (providers): bosh sahifada, xush kelibsiz ekranidan keyin, **har panel uchun bir marta** (`ib_tour` = w/e).
  Fon xiralashadi, navbatdagi tugma halqa bilan yoritiladi, yonida — nomi va vazifasi, "3 / 11". Tugma pastki yarmida
  bo'lsa karta ustida, aks holda ostida; boshida va oxirida — o'rtada. "Kerak emas" / "O'tkazib yuborish" / Escape ham
  eslab qolinadi; `?tour=1` — qayta ko'rsatadi.
- Qadamlar (`features/tour/steps.ts`): ish izlovchi — salom, rol, Bosh sahifa, Ishlar, Ish beruvchilar, Sohalar / Xabarlar,
  Profil, Yordamchi, Til, Kirish / qo'ng'iroqcha, yakun; ish beruvchi — Boshqaruv, E'lonlarim, E'lon (+), Ishchilar, Profil, ….
  Maqsad — `[data-tour]` belgili ko'rinadigan element; ekranda yo'q tugma (mehmonda "Xabarlar") o'tkazib yuboriladi.
  Telefonda pastki menyu, kompyuterda yuqori menyu.
- Matnlar 4 tilda (`easy.tour.*`). **Ovoz**: ega yozib beradi — `public/tour/<uz|ru|en>/<kod>.mp3` + `TOUR_AUDIO` ro'yxati;
  o'zbekcha ovoz lotin va kirill uchun bitta. Ovoz bo'lsa kartada ovozni o'chirish tugmasi chiqadi (tanlov eslab qolinadi).
- Telegram kanali taklifi tanishtiruv ochiq paytda chiqmaydi — tugagach chiqadi.
- E2E `tour.spec` (4): mehmon ish izlovchi / ish beruvchi / kirgan ish beruvchi qadamlari ketma-ketligi, yoritish tugma ustida,
  karta ekranda, bir martalik, Escape, `?tour=1`, ruscha. Boshqa testlarda `ib_tour` "ko'rilgan" (storageState, asGuest).
## 2026-11-19 · Ishga tushirishdan oldin ekranlar tekshiruvi (`claude/launch-readiness`)

Ega: "hozir hamma narsa tayyormi — yozuvlar ustiga chiqib ketmaganmi, shriftlar katta bo'lib ko'p joy egallamayaptimi?"
23 ta asosiy ekran (mehmon / ish izlovchi / ish beruvchi) × 4 til, 360 px: gorizontal siljish, ekrandan chiqqan va kesilgan
matn — yo'q. Topilgan va tuzatilgan:

- **Rus tilida "Откликнуться" tugmasi karta chetidan chiqib ketardi** (qizil holat va tugma joy talashardi): holatga faqat
  qolgan joy (`flex-1`), tugma doim to'liq.
- **"Ishlar" ro'yxati kartalarida qizil "Hozir ishchi qidirmoqda" yo'q edi** (bosh sahifada bor) — `VacancyCard`ga qo'shildi.
- **Sahifa sarlavhalari telefonda 30 px** (Profil, Ish beruvchilar, Sohalar, Saqlanganlar, …), "Xabarlar" esa 26 px —
  hammasi `text-page` (26 px) / kompyuterda 30 px. Vakansiya nomi telefonda 24 → 20 px (uzun nom 4 qatorni egallamasin).
- **Soha plitkalarida uzun so'z harf o'rtasidan bo'linardi** ("программирова / ние"): `softHyphenate()` — bo'g'in bo'yicha
  yashirin belgilar ("прог-рам-ми-…"), tugma nomi asl matn (`aria-label`); unit test.

## 2026-11-19 · Yordamchi: topilganlar yashirin — "Ko'rish" (ko'z) bilan ochiladi (`claude/assistant-results-toggle`)

Ega (skrinshot bilan): "2 ta ish topildi yoniga «Ko'rish» ko'z bilan — ichiga yashirib qo'y, bossa e'lonlar ko'rinsin".

- Yordamchi javobida yashil "N ta ish topildi" yonida ko'k **"Ko'rish"** (ko'z belgisi) tugmasi. Kartalar va "Hammasini
  ko'rish" yashirin turadi; bosilsa ochiladi, tugma "Yashirish" (ko'z ustidan chiziq) bo'ladi.
- Ochilgan holat sahifa ichida eslab qolinadi: e'lonni ochib, orqaga qaytilganda ro'yxat ochiq turadi (yangilansa — yopiq).
- Topilmaganda va "shunga yaqin" bo'limida o'zgarish yo'q.
- E2E: `quickSearch()` endi "Ko'rish"ni bosadi (`show: false` — bosmaydi), yangi `showFound()`; `assistant-chat` — avval
  kartalar yo'q, "Ko'rish" → bor, "Yashirish" → yana yo'q.

## 2026-11-19 · Yordamchi kartasi: alohida rangda, "E'lonni to'liq ko'rish" — telefongacha (`claude/assistant-job-card`)

Ega (skrinshot bilan): "1 ta ish topildi — tartib bilan, rangli, alohida rangda, ichida telefonigacha ko'rinsin; sodda va
chiroyli; nomi tagida yashil «E'lonni to'liq ko'rish» — bosilsa hamma ma'lumot tartib bilan".

- Yordamchi javobida o'z kartalari (`ai-cards.tsx`): och rangli fon, lavozim · qizil "Hozir ishchi qidirmoqda" · maosh ·
  ish beruvchi · hudud (to'liq, kesilmaydi) → yashil **"E'lonni to'liq ko'rish"**. Bosilganda shu kartaning ichida qatorma-qator
  (rangli belgilar bilan): manzil (+ xarita), ish grafigi, tajriba, bandlik turi · shakli, (ma'lumot, yosh/jins), joylangan sana,
  "Ish haqida" (to'liq matn), qulayliklar, **telefon** (katta "Qo'ng'iroq qilish" + raqam, ikkalasi `tel:`), "Ariza yuborish",
  "E'lon sahifasini ochish". Ishchi kartasi ham shunday (hudud, tajriba, maosh, o'zi haqida, telefon).
- Telefon faqat bosilganda ochiladi — limitlar o'sha-o'sha (mehmon — IP, kirgan — 0074). Server amallari `openVacancyCard`
  (sahifadagi ochiq maydonlar + raqam), `openWorkerCard` (raqam). `RevealPhone` — `initial` natija va kirgan foydalanuvchiga
  "Kirish" tugmasisiz (`loginHref = null`).
- "1 ta ish topildi" — yashil belgili yorliq.
- E2E (`assistant-chat`): yopiq kartada raqam yo'q; ochilganda tavsif, qatorlar, ikki `tel:` havola va ariza havolasi.

## 2026-11-19 · Ish taklifi: vakansiya tanlanmaydi — "Qanday vakansiya taklif qilmoqchisiz?" (`claude/offer-free-title`)

Ega (skrinshot bilan): "taklif yuborishda o'z joylagan e'loni bo'yicha yuboryapti — uni tanlamasin… «Qanday vakansiya taklif
qilmoqchisiz» deb chiqsin".

- Nomzod sahifasidagi "Ish taklifi yuborish" oynasida ish beruvchining vakansiyalari ro'yxati (radio) va "Yangi taklif" tanlovi
  olib tashlandi. O'rnida bitta majburiy maydon: "Qanday vakansiya taklif qilmoqchisiz?" (o'zi yozadi), maosh (dan/gacha) —
  ixtiyoriy, xabar — oldingidek. Taklif `vacancy_id = null`, `title` — yozilgani bilan yuboriladi (`send_offer` o'zgarmadi).
- Ishlatilmay qolgan matnlar (`choose_vacancy`, `new_offer*`, `already_offered`, `no_vacancies`, `post_vacancy`, `offer_title`)
  4 tilda olib tashlandi; yangi kalit `workers.offer.what_vacancy`.
- E2E (`applications.spec`): ro'yxat yo'q, bo'sh maydon — xato, yozilgan lavozim taklifga tushadi.

## 2026-11-19 · Raqam ustiga bosilsa — qo'ng'iroq; egasi oynasi soddalashtirildi (`claude/tap-to-call`)

Ega (skrinshot bilan): "ustiga bossa vizov ketsin, keyin sal oynani soddalashtir".

- **Egasi oynasi** (`/listing/[id]`, o'z e'loni): uch qator — holat (kichik belgi) → "E'londagi raqam" va har bir raqam alohida
  qatorda yashil telefon belgisi bilan (bosilsa `tel:` qo'ng'iroq) → pastda "E'lonni o'zgartirish ›" butun qator.
  Avval: belgi, katta tugma va ikki raqam bitta uzun qatorda " · " bilan.
- **Raqamning o'zi ham bosiladi:** katta "Qo'ng'iroq qilish" tugmasi ostidagi raqam matni ham `tel:` havola —
  ishchi e'loni (`CallBlock`), mehmonga ochilgan raqam (`RevealPhone`), vakansiyadagi ish beruvchi kartasi, kontakt kartasi.
- `telHref()` (`@/lib/format`) — bitta joyda; unit test. E2E: egasi raqami `tel:`, ochilgan raqamda tugma + raqam (2 havola).

## 2026-11-19 · Prod baza: 0084–0085 qo'llandi (`claude/prod-applied-85`)

Ega: "SQL'ga o'zing joyla" va Supabase ulanishini ISHUZ loyihasiga berdi. Avval faqat o'qish bilan tekshirildi: 0068–0083
bor (0082 — beshala qidiruv funksiyasida `uz_fold`, `uz_fold('Ўқитувчи') = 'oqituvchi'`), 0084–0085 yo'q. Keyin Supabase MCP
`apply_migration` bilan tartib bilan qo'llandi: `0084_public_listing_phones`, `0085_telegram_web_login` (repodagi fayllar
bilan bir xil). Keyin tekshirildi: beshala yangi funksiya — faqat `service_role` (anon/authenticated — yo'q), security
definer; `telegram_web_logins` — RLS yoqilgan, anon/authenticated o'qiy olmaydi; noma'lum e'lon — 0 qator, noma'lum token —
`invalid`. `APPLIED_UNTIL = 85` — pending.sql endi bo'sh (faqat holat jadvali).

## 2026-11-18 · Qizil "Hozir … qidirmoqda", telefon hammaga, Telegram orqali kodsiz kirish (`claude/phones-status-tglogin`)

Ega: "vakansiya tagiga «hozir ish qidirmoqda»ni jirniy qizil… telefon raqam hammaga ko'rinsin, e'lon joylayotganda
kiritish majburiy, qo'lda… Telegram orqali kirishda kod terib yurmasin, shunday kirib ketsin". Tanlovlar: qizil yozuv —
ikkalasida; raqam — "Raqamni ko'rsatish" tugmasi bilan (OLX kabi).

- **Qizil qalin holat** (`LiveStatus`): vakansiya kartasi va sahifasida "Hozir ishchi qidirmoqda" (faqat faol e'lon),
  ishchi kartasi, e'lon va nomzod sahifasida "Hozir ish qidirmoqda" (faqat holati `active`; "takliflarga ochiq" — yo'q).
  Qidiruv natijalariga ishchi holati server kaliti bilan qo'shiladi (faqat ochiq e'lonlar, faqat holat).
- **Telefon hammaga (0084):** mehmonga "Raqamni ko'rsatish" — bosilganda IP bo'yicha limit (soatiga 20, sutkasiga 60,
  fail-closed) bilan `listing_phones_public` (faqat server kaliti): vakansiyada rozilik berilgan raqam, ishchida e'londagi
  raqam(lar) yoki "hamma" ko'rinishidagi hisob raqami. Sahifada raqam oldindan yo'q; ro'yxatlar raqamsiz (0074 kabi).
  Kirgan foydalanuvchi — avvalgidek (shaxsiy limit).
- **E'londa raqam majburiy va qo'lda:** vakansiyada hisob/kompaniya raqami oldindan qo'yilmaydi; ishchi formasida kirgan
  foydalanuvchi ham raqamni o'zi yozadi (`listingPhone` majburiy, eski oyna — "raqam kerak"). "Raqamim ko'rinsin" belgisi
  o'rnida ochiq ogohlantirish: "Raqamingiz e'londa hammaga ko'rinadi" (vakansiyada — Telegram kanalda ham; ishchida —
  kanalda yo'q, va'dadagidek). Eski e'lonlar rozilik qoidasida qoladi (egasi qayta saqlasa — yangi qoida).
- **Telegram orqali kodsiz kirish (0085):** sahifa bir martalik so'rov yaratadi → `t.me/<bot>?start=w_<token>` → bot
  qaysi brauzer so'rayotganini ko'rsatib "✅ Kirish"ni so'raydi → brauzer (httpOnly cookie'dagi kalit bilan) har 2 s va
  sahifaga qaytganda holatni so'raydi va sessiya oladi. Token/kalit faqat xesh, 5 daqiqa, bir marta tasdiqlanadi va bir
  marta ishlatiladi; havola boshqaga o'tib qolsa ham sessiyani faqat so'rovni boshlagan brauzer oladi. Bot yoki 0085
  sozlanmagan bo'lsa — eski havola. Telefon + kod usuli qoladi.
- Testlar: SQL (`listing_phones_public`, `telegram_web_login`), unit (yordamchilar), E2E `phones-status.spec` (qizil holat,
  mehmon raqami, kodsiz kirish — haqiqiy status yo'li va sessiya; E2E shlyuzida magic link qo'shildi).
- Prod: `pending.sql` — 0082, 0083, 0084, 0085.

## 2026-11-18 · Pastki menyu: "Ish beruvchilar", "E'lonlarim", "Ishchilar"; har kirishda kanal taklifi (`claude/nav-employers-channel`)

Ega (skrinshotlar bilan): "Nomzodlar bo'limida barcha ishchilar chiqsin… bu yerda e'lonlarim bo'lsin, vakansiyalar emas…
har kirganda Telegram kanalga ulanish tugmasi chiqsin… o'rtadagi arizalar o'rniga ish beruvchilar ro'yxati bo'lsin, qisqa va
tushunarli, alohida belgi bilan".

- **Ish izlovchi menyusi:** Bosh sahifa · Ishlar · **Ish beruvchilar** (bino belgisi, `/companies`) · Xabarlar · Profil.
  "Arizalar" — bosh sahifadagi **"Arizalarim"** qatorida (soni, yangi taklif bo'lsa — matnda) va Profilda; yangi takliflar
  belgisi — Profil tugmasida. `/companies` — "Ish beruvchilar": har biri bitta qisqa qator (logotip/bosh harf, nomi,
  tasdiqlangan ✓ va davlat belgisi, soha · hudud, "N ta ish").
- **Ish beruvchi menyusi:** Boshqaruv · **E'lonlarim** (avval "Vakansiyalar"; sahifa sarlavhasi ham) · E'lon · **Ishchilar**
  (avval "Nomzodlar") — darhol barcha ishchi e'lonlari (butun O'zbekiston; filtr va qidiruv natijalar sahifasida).
- Menyu nomlari biroz zichroq (`tracking-tight`, yon bo'shliqsiz): "Ish beruvchilar" 360 px ekranda ham to'liq sig'adi.
  Rus/kirill: "Компании" / "Ташкилотлар" (to'liq nom sig'maydi; sahifa sarlavhasi — to'liq).
- **Kanal taklifi:** ilovaga har kirishda (sessiyada bir marta, ~2.5 s dan keyin) "Telegram kanalimizga qo'shiling" oynasi —
  Telegram belgisi o'z rangida, "Kanalga o'tish" (Mini App'da Telegram'ning o'zida ochiladi) va "Keyinroq". O'tilsa — 30 kun
  so'ralmaydi; Telegram orqali kirgan va kanalda bor foydalanuvchiga chiqmaydi (bot `getChatMember`, soatiga 20 tagacha);
  tanishtiruv tugamagan bo'lsa va admin/kirish sahifalarida — chiqmaydi. E2E: `channel-prompt.spec`, `nav-roles.spec`.

## 2026-11-18 · Qidiruv kirill/lotin, rol almashganda katta yozuv, kanalda to'liq e'lon (`claude/search-roles-channel`)

Ega (skrinshotlar bilan): "bazadagi e'lonni qidirsam topmayapti… ish beruvchidan ish izlovchiga o'tsa ekranda mayin katta
yozuvda… kanalga rasm kelyapti — ishchimi u, ish beruvchimi bilib bo'lmadi… rasm tagiga to'liq yozilsin, nomerlar bilan".

- **Qidiruv (0082).** "Men oqituvchiman menga ish kerak" — "Ўқитувчи" e'loni (kasbi ro'yxatdan tanlanmagan, nomi kirillcha)
  chiqmasdi. Ikki sabab: (1) lug'at tutuq belgisisiz "oqituvchi" ni "O'qituvchi" guruhining o'z nomi deb bilmay, "Katta
  o'qituvchi" ni tanlardi — endi taqqoslash tutuq belgisiz (`find/queries.ts`); (2) bazadagi zaxira moslik faqat lotin/rus
  nomini `lower()` bilan solishtirardi — endi `uz_fold()` (kirill → lotin, tutuq belgilari olib tashlanadi) va
  `custom_profession` ham (5 ta qidiruv funksiyasi, idempotent yamoq, CRLF'ga chidamli). SQL test + E2E.
- **Rol almashganda** (bosh sahifa menyusi, foydalanuvchi menyusi, Sozlamalar) — butun ekranda ~3 s yumshoq katta yozuv:
  "Siz ish beruvchi paneliga o'tdingiz" / "Siz ish izlovchi paneliga o'tdingiz" (4 tilda), yonib chiqadi va sekin o'chadi;
  bosilsa — darhol yopiladi (`RoleSwitchSplash`). E2E: modes, all-links.
- **Kanal posti.** Rasm: vakansiya — ko'k, "VAKANSIYA · ISHCHI KERAK"; ishchi — yashil, "ISHCHI · ISH QIDIRYAPTI" (oq yorliq,
  belgisi bilan). Rasm ostida — to'liq matn: vakansiyada turi, nomi, kompaniya, joy, maosh, ish vaqti, tajriba, tavsif
  (telefon/havola tozalangan) va **telefon — faqat rozilik bo'lsa**. Rozilik matni: "Aloqa raqamim e'londa va Telegram
  kanalda ko'rinsin"; vaqti `vacancy_contacts.channel_phone_at` (0083) — eski roziliklar (kanal tilga olinmagan) raqamsiz.
  Ishchi e'lonida ism va telefon yo'q (ularga shunday va'da berilgan). 1024 belgidan oshsa — tavsif qisqartiriladi.
- **Ish beruvchi paneli — binafsha** (ega 3 variantdan A ni tanladi). `<html data-panel="employer">` (rejim cookie'si
  bo'yicha, ildiz layout) — faqat ko'k tokenlar almashadi (tugma, urg'u, och fonlar, hero, yon menyu); holat ranglari va AI
  rangi o'zgarmaydi; kunduzgi va tungi rejim. Ish izlovchi — ko'k. E2E: modes (binafsha), all-links (qaytganda ko'k).
- Prod: `supabase/prod/pending.sql` — 0082 va 0083 (ega bir marta ishga tushiradi). `/api/health?deep=1` — 0082, 0083.

## 2026-11-18 · Telegram birinchi o'rinda: Mini App havolalari, kanalga obuna (`claude/telegram-first`)

Ega: "endi 1-o'rinda Telegram mini app va Telegram kanaldan foydalanamiz — obunachi va foydalanuvchi yig'ishimiz kerak".

- **Kanal postidagi tugma → Mini App.** `t.me/<bot>?startapp=…` (`src/lib/telegram/start-param.ts`: `/jobs/<slug>` →
  `j_<slug>`, e'lon/ishchi — `l_`/`w_` + uuid, boshqasi — `p_` + base64url; ≤ 64 belgi, faqat ichki yo'l). Ilova ochilganda
  `TelegramStartRoute` kerakli sahifaga o'tadi (bir ochilishda bir marta). Faqat BotFather'da asosiy Mini App yoqilib,
  Vercel'da `TELEGRAM_MAIN_APP=1` bo'lsa; aks holda — avvalgidek sayt havolasi. Rasm — saytdan.
- **Kirish sahifasi:** «Telegram orqali kirish» birinchi va asosiy (ko'k); telefon — ikkinchi.
- **Kanalga obuna:** bosh sahifa menyusida «Telegram kanalimizga obuna bo'ling — har kuni yangi ishlar» (rangsiz qator;
  Mini App ichida Telegram'ning o'zida ochiladi; `channel_cta` hodisasi). Bot menyusi: «📱 Ilovani ochish» birinchi qatorda,
  oxirida «📢 Kanalga obuna bo'lish».
- Testlar: start-param (vitest), kanal tugmasi Mini App rejimida, E2E `telegram-startapp.spec.ts`, bosh sahifadagi kanal qatori.
## 2026-11-17 · Prod baza: 0079–0081 qo'llandi (`claude/pending-applied-81`)

Ega pending.sql ni (CRLF tuzatishidan keyin) qo'lladi. `APPLIED_UNTIL = 81` — pending.sql endi bo'sh (faqat holat
jadvali). `/api/health?deep=1` tekshiruviga 0079 (`channel_posts`), 0080 (`public_tariffs`), 0081
(`worker_listing_phones`) qo'shildi; 0078 — faqat ma'lumot, tekshiradigan obyekt yo'q.

## 2026-11-17 · pending.sql — Windows SQL Editor'da 0081 xatosi tuzatildi (`claude/pending-crlf-fix`)

Ega pending.sql ni ishga tushirganda: "0081: save_simple_worker_listing naqsh #1 0 marta uchradi". Sabab: SQL Editor
(Windows) faylni CRLF qatorlar bilan yuboradi, 0081 yamog'idagi naqshlar esa `\r` dan tozalanmagan edi (0057 da bu bor
edi). Bitta tranzaksiya bo'lgani uchun bazada hech narsa o'zgarmagan. Tuzatildi: naqshlar ham LF ga keltiriladi (rollback
ham). `scripts/prod-pending-test.sh` endi pending.sql ni CRLF ko'rinishida ham ikki marta qo'llab tekshiradi.

## 2026-11-17 · E'londagi telefon — qo'lda, majburiy, "+ Yana raqam" (`claude/post-phone-manual`)

Ega: "telefon raqamini qo'lda kiritsin, kiritmasa e'lon berilmasin; 2 ta nomer bo'lsa — «yana nomer»; nomer majburiy,
profildagi nomer emas — boshqa nomer joylasin, xohlasa profildagini, lekin qo'lda yozilsin".

- **Oyna (/ai/post):** telefon maydoni hamma uchun bo'sh ("+998") — hisobdagi raqam oldindan qo'yilmaydi va "Tasdiqlangan"
  qutisi yo'q. Raqam yozilmasa — "Telefon raqamini to'liq yozing." va e'lon ko'rinishiga o'tmaydi. "+ Yana raqam" —
  ixtiyoriy ikkinchi raqam (chala yozilsa — xato, "×" bilan olib tashlanadi; birinchisi bilan bir xil bo'lsa — saqlanmaydi).
  E'lon ko'rinishida raqamning o'zi ko'rsatilmaydi — "Siz yozgan (ikkala) raqam e'londa ko'rinadi".
- **E'lon sahifasi:** kirgan foydalanuvchiga qo'lda yozilgan raqam (hisob raqami emas) va bo'lsa "Qo'shimcha raqam";
  egasiga — "E'londagi raqam: …". Mehmon va ro'yxatlar — avvalgidek telefonsiz (0074 limiti ham o'sha).
- **Hisob raqami** (kirish uchun) o'zgarmaydi va uning ko'rinish sozlamasiga tegilmaydi. Hisobida raqami yo'q (Telegram
  orqali kirgan) foydalanuvchi ham qo'lda yozilgan raqam bilan joylay oladi — vakansiyadagidek.
- To'liq forma (/post/worker, kabinetdan tahrirlash) avvalgidek: u bilan saqlansa e'lon yana hisob raqamiga qaytadi.
- **Baza — 0081** (`worker_listing_phones`, `save_simple_worker_listing` yamog'i, `simple_worker_listing` + `phone2`):
  `supabase/prod/pending.sql` ga qo'shildi. Qo'llanmaguncha oyna ishlaydi, lekin e'londa hisob raqami ko'rinadi.

## 2026-11-17 · E'lon rasmi — kanalga va e'lon egasiga (`claude/post-image-everywhere`)

Ega: "shunga o'xshab kelsin — e'lon joylandimi, shunaqa rasm bo'lib kelsin" (vakansiya kartasi rasmi) → "ikkalasi ham".

- **Kanal:** ishchi e'lonlari ("o'zim haqimda") ham vakansiyadek rasm bilan chiqadi — `/api/promo/worker/<id>`
  (1200×800): "ISHCHI · ish qidiryapti" yorlig'i, kasbi, tajribasi, joyi, kutilayotgan maosh. Ism, telefon, rasm va erkin
  matn yo'q; faqat ommaviy e'lon (aks holda 404). Rasm ketmasa — avvalgidek matn.
- **E'lon egasiga:** e'lon ommaga chiqqach (oxirgi 24 soat), bot orqali "✅ E'loningiz joylandi!" — o'sha rasm bilan va
  "E'lonlarimni ko'rish" tugmasi (ilovani Telegram ichida ochadi). Har e'lon — bir marta; bot ishga tushirilmagan yoki
  muallif bloklangan bo'lsa — yuborilmaydi. Kanal sozlamasidan qat'i nazar ishlaydi; kanalga avtomatik e'lon bilan bir
  navbatda (`channel_posts`, `chat_id = "dm:<telegram id>"` — admin sahifasida kanal yozuvlari bilan aralashmaydi).
- Ikkalasi ham 0079 (`channel_posts`) qo'llangan bo'lishini talab qiladi (`supabase/prod/pending.sql`).

## 2026-11-17 · Bo'limlarda Universal ustalar — ko'k (`claude/menu-masters-blue`)

Ega: "faqat ustalarni ko'k rang bilan ajratib qo'y". "Bo'limlar"da faqat Universal ustalar qatorining belgisi (och ko'k
quti, ko'k belgi) va nomi ko'k; qolganlari rangsiz.

## 2026-11-17 · "E'lonlarim" — ixcham kartalar (`claude/my-listings-compact`)

Ega: "e'lonlarimdagi juda katta, tushunarsiz — tartibga keltir, soddalashtir".

- Har bir e'lon — kichik karta: nomi va joyi (bosilsa e'lonning o'zi ochiladi, "›"), kichik holat belgisi va bir qatorda
  kichik tugmalar: "O'zgartirish" va "Ishga joylashdim" / "Ishchi topdim" (vakansiyada — "Arizalar: N"; kerak bo'lsa
  "To'lash"). Guruh nomlari oddiy kichik yozuv ("O'zim haqimda e'lon", "Vakansiyalarim", "Usta e'lonlarim").
- Olib tashlandi: katta "Batafsil" va "Mos ishlar / Mos ishchilar" tugmalari, xabarnoma obunasi bloki (Profil →
  "Telegram xabarnomalari" va bosh sahifadagi "Sizga mos ishlar" bor). Profildagi "Mening e'lonlarim" ham shunday.

## 2026-11-17 · "E'lonlarim" va "Yangi ishlar" — alohida sahifalar (`claude/home-rows`)

Ega: "yangi ishlarni bossa — yangi joylangan e'lonlar ichiga kirsin, o'sha oynada ochilmasin; tepasida e'lonlarim tursin —
bossa o'zi joylagan e'lonlar ichiga kirsin, holatlarini ko'rsin".

- Bosh sahifa (kirgan, telefonda): "E'lonlarim" qatori (son — o'zi haqidagi e'lon, vakansiyalar va usta e'lonlari), ostida
  "Yangi ishlar" qatori — endi yig'ilgan ro'yxat emas, havola: `/jobs?sort=newest` (hudud bilan; "Sizga mos ishlar" — kasb
  bo'yicha natijalar). Kompyuterda va mehmonda ro'yxat avvalgidek shu yerda. Qatorlar rangsiz ("Bo'limlar" bilan bir xil).
- Yangi sahifa **/cabinet/elonlar** — "E'lonlarim": o'zi haqidagi e'lon, vakansiyalar va usta e'lonlari, har birining
  haqiqiy holati va amallari (Profildagi "Mening e'lonlarim" bilan bir xil komponent — `MyListingsSection`); bo'lmasa —
  "E'lon joylash". Mehmon — kirishga.

## 2026-11-17 · Bosh menyu rangsiz (`claude/menu-neutral`)

Ega: "bosh menyudagi ranglar umuman yoqmayapti — rangni olib tashla".

- "Bo'limlar": belgilar bir xil kulrang qutida, nomlar bir xil (qora) rangda — Universal ustalar (yashil) va Yordamchi
  (to'q sariq) ham; "yangi" nuqtalari yo'q. Eng tagidagi "Ish beruvchiga o'tish" — qizil emas, boshqa qatorlar kabi.
  Kompyuterdagi chap yon menyu o'zgarmadi.

## 2026-11-17 · Bosh qism: sarlavha bitta qatorda, tashqi karta yo'q (`claude/hero-oneline`)

Ega: "«Qanday ish qidiryapsiz» yozuvini kichraytir — bitta qatorga sig'sin; oyna ustida oyna turibdi — olib tashla".

- Sarlavha o'lchami bosh qism kengligiga qarab (`cqw`): telefonda (320–412 px) "Qanday ish qidiryapsiz?" / "Qanday xodim
  kerak?" bitta qatorda (kirillchada ham); kompyuterda — eng ko'pi 3–3.5 rem.
- Tashqi oq karta (chegara, fon, soya) olib tashlandi — qidiruv maydoni va "+ E'lon joylash" sahifaning o'zida.

## 2026-11-17 · Bosh sahifa tartibi (`claude/home-tidy`)

Ega: "bosh sahifa umuman yoqmayapti — tartibsiz: pastda bor ishlar, arizalar, xabarlar, profil; profildagi sozlamalar bosh
sahifada ham bor — chalkash; e'lon berish juda katta; orqasidagi ikonka bo'rtib turibdi; hamma narsa tiqilmasin, kerakli
narsalar tursin, Universal ustalar tursin". Taklif chizib ko'rsatildi (Design kanvas), ega ma'qulladi.

- **"Bo'limlar" — faqat 6 ta qator** (boshqa joyda yo'q yo'llar): Universal ustalar, Yordamchi, Kunlik ish, Masofaviy ish,
  Tajriba talab qilinmaydigan ishlar, Yaqin atrofdagi ishlar (ish beruvchida: … Kunlik/Masofaviy/Tajribali/Yaqin atrofdagi
  ishchi). Olib tashlandi: Barcha vakansiyalar / Barcha nomzodlar (pastki menyu), arizalar, xabarlar, profil (pastki
  menyu), saqlanganlar, sozlamalar, yordam (Profil — "Yordam" Profil ro'yxatiga qo'shildi), "Ishlar xaritada" ("Yaqin
  atrofdagi ishlar" sahifasida xarita havolasi bor). Bo'limlar endi o'qilmagan sonlarni so'ramaydi.
- **Bosh qism:** "+ E'lon joylash" / "+ Vakansiya joylash" — ingichka (44 px), och ko'k; ko'k nur, 👋 va izoh qatori olib
  tashlandi.
- **Yuqori panel:** ish izlovchida telefonda xabar belgisi yo'q (pastki menyuda "Xabarlar" bor); ish beruvchida qoladi.

## 2026-11-17 · Soddalashtirish 2 (`claude/simplify-2`)

Ega: "kunlik ish, masofaviy, tajriba — hammasini bo'limlarga qo'sh; eng tepada Universal ustalar, keyin Barcha vakansiyalar…
hammasi bir qatorda; «O'zingizga mos ishni qidiring», «Topish» o'rniga «Izlash»; oila shifokori — noto'g'ri chiqdi; oylik
maosh kerak emas; ish beruvchi panelini ham sodda qil; birinchi kirishda kunduzgi rejim; mehmonlarda Xabarlar o'rniga
Sohalar; profil juda chalkash — Mening dunyom, O'zim haqimda e'lon, Yordamchi, Universal usta kerak emas".

- **Bosh sahifa — "Bo'limlar":** 4 ta tez yo'l plitkasi olib tashlandi, ular bo'limlarga ko'chdi. Tartib (ish izlovchi):
  Universal ustalar → Barcha vakansiyalar → Yordamchi → Kunlik ish → Masofaviy ish → Tajriba talab qilinmaydigan ishlar →
  Yaqin atrofdan → xarita, arizalar, saqlanganlar, xabarlar, profil, sozlamalar, yordam. Ish beruvchida: Universal ustalar →
  Barcha nomzodlar → Yordamchi → Kunlik/Masofaviy/Tajribali/Yaqin atrofdagi ishchi → … "E'lon joylash" bo'limlardan olib
  tashlandi (tepada katta tugma). Hammasi bitta ustunda, uzun nomlar qisqartirilmaydi. Mehmon ham ko'radi (shaxsiy
  bo'limlarsiz).
- **Qidiruv maydoni:** "O'zingizga mos ishni qidiring..." (ish beruvchida — "...xodimni..."), tugma — "Izlash".
- **Tushunish:** kasb nomi aytilgan so'zlarga qanchalik to'liq mos kelishi hisobga olinadi — "men oila shifokoriman" →
  "Oilaviy shifokor" (avval "Oila huquqi yuristi").
- **Qidiruv oynasi:** "Oylik maosh qancha bo'lsin?" savoli olib tashlandi (faqat "Qanday ish?" va "Qaysi hududda?").
- **Ish beruvchi paneli:** tez yo'llar, "AI bilan oson joylash" kartasi va ikkinchi tugma o'rnida — bitta katta
  "+ Vakansiya joylash" (yordamchi bilan); qolgani "Bo'limlar"da.
- **Mavzu:** birinchi kirishda — kunduzgi (telefon tungi rejimda bo'lsa ham). Tungi yoki "Tizim" — faqat sozlamalarda tanlansa.
- **Mehmonning pastki menyusi:** "Xabarlar" o'rnida "Sohalar" (kirganlarda o'zgarmagan). **/sohalar** — har bir soha
  qator bo'lib, eng ko'p ish o'rni bor soha tepada, ostida "N ta ish o'rni" (haqiqiy faol vakansiyalar; xato bo'lsa son
  ko'rsatilmaydi).
- **Profil:** "Mening dunyom", "O'zim haqimda e'lon berish", Yordamchi va Universal ustalar kartalari olib tashlandi;
  "Faoliyat"/"Hisob" yig'ilgan guruhlari o'rnida — bitta oddiy ro'yxat, oxirida "Hisobdan chiqish". Eski `/dunyo`
  havolasi — Profilga. Bazadagi tanlangan qiziqishlar (`profile_interests`) o'chirilmadi.

## 2026-11-17 · Qidiruv tezroq (`claude/search-speed`)

Ega: "hammasi tezlik bilan bo'lsin, qulay, sodda bo'lsin".

- **Oldindan qidiruv:** yordamchi oynasi ("Qanday ish?", "Qaysi hududda?") ochilishi bilan standart javoblar bo'yicha natija
  so'raladi (hech narsa saqlanmaydi, statistikaga yozilmaydi; alohida limit). "Qidirish" o'zgarishsiz bosilsa va e'lon
  topilgan bo'lsa — natija darhol (sinovda, bazagacha 60 ms kechikish bilan: 420 ms → 70 ms). Topilmasa — haqiqiy qidiruv
  ("so'rovingiz saqlandi" va o'xshashlar faqat unda).
- **Kamroq ketma-ket so'rov:** kasb oldindan tushunilgan bo'lsa qidiruv kasb ma'lumoti bilan bir vaqtda; "shunga yaqin
  ishlar" variantlari va qidiruvni saqlash — parallel; "Aynan qanday o'qituvchisiz?" variantlari — bitta so'rov bilan
  (avval ~9 ta); e'lon oynasidagi ism va telefon — tushunish bilan bir vaqtda.
- **AI tushunish:** qidiruv so'rovini tushunishda tezkor model (`claude-haiku-5-5`, `ANTHROPIC_FAST_MODEL` bilan
  almashtiriladi) va 4 soniya chegara (avval 8) — oshsa, lug'at qoidalari bilan davom etadi.

## 2026-11-17 · Usta e'loni — oynama-oyna, darhol joylanadi (`claude/masters-wizard`)

Ega: "Ustalar e'lon joylashda: kategoriyani tanladi — ikkinchi oyna, xizmatini tanlasin; keyin ism-familiya; keyingi
oynada hudud va telefon; narx ham, ish vaqti ham kerak emas; ish namunalari rasmi; «E'lon joylash»; moderatsiya kerak
emas — to'g'ridan-to'g'ri joylansin va kategoriyasiga olib borsin".

- **/ustalar/elon** — 5 oyna: 1) "Qanday ustasiz?" (katta plitkalar) → 2) "Qaysi ishlarni qilasiz?" (kategoriya
  xizmatlari ro'yxati + "Boshqa xizmat") → 3) ism, familiya → 4) hudud, tuman, telefon → 5) ish namunalari (ixtiyoriy) →
  "E'lon joylash". `?k=<kategoriya>` bilan — xizmatdan boshlanadi. Tahrirlash (`/ustalar/elon/[id]`) — avvalgi to'liq forma.
- **Darhol joylash** (`publishMasterQuick`): sarlavha va tavsif faqat tanlanganlardan ("Santexnik: Kran va smesitel,
  Oqishni tuzatish. Hudud: …"), narx — "Kelishiladi", telefon e'londa ochiq. Avtomatik tekshiruv: matn — qoidalar
  (taqiqlangan — saqlanmaydi, og'irida bloklanadi); rasm — AI. Toza bo'lsa e'lon shu zahoti faol va kategoriya sahifasiga
  o'tadi ("E'loningiz joylandi!"); shubha bo'lsa (yoki rasmni tekshirib bo'lmasa) — admin navbatida.
- Joylangan e'lonlar yangi qoidalar bilan baribir qayta tekshirib boriladi (avvalgidek).

## 2026-11-17 · "+ E'lon joylash" — yordamchi bilan e'lon (`claude/ai-post`)

Ega: "E'lon joylash bosilsa AI yordamchiga kirsin; «men o'qituvchiman», «uqituvchi», «oqtvchi» deb yozsa ham to'g'ri
tushunsin; kerak bo'lsa «aynan qanday o'qituvchisiz?» deb variantlar bersin; oylik maosh kerak emas, telefon raqamini
yozsin; «Tasdiqlash» → «Sizning e'loningiz shunday ko'rinadi» → «Joylash» → avtomatik tekshiruv → «Tabriklaymiz»; boshqa
mavzuda oyna chiqmasin".

- **/ai/post** (alohida to'liq ekran): bosh sahifadagi katta tugma, "Bo'limlar"dagi "E'lon joylash" va pastki/yuqori
  "E'lon" (ish izlovchi) shu yerga olib kiradi. Ish beruvchi rejimida — vakansiya joylash (avvalgidek).
- **Tushunish:** guruh ("O'qituvchi") — barcha aniq kasblar sarlavhalar bilan (Aniq fanlar, Chet tillari…); kasb nomi
  gapda haqiqatan bo'lishi shart ("bugun havo zo'r" → "Havo liniyasi elektromontyori" emas). "Salom", "rahmat", "kimsan",
  ish bilan bog'liq bo'lmagan savol — oyna emas, qisqa javob; "ish kerak" — oyna ochiladi, kasb unda yoziladi.
- **Oyna:** kasb, ism (familiya ixtiyoriy), hudud va tuman, tajriba (bitta bosish), telefon (kirgan — hisobdagi raqam;
  mehmon — yozadi, "Joylash"da SMS bilan kiradi va javoblari bilan shu yerga qaytadi). Maosh va ish vaqti so'ralmaydi.
- **Ko'rinishi:** joylanadigan matnning o'zi; "O'zim haqimda" — faqat aytilganlardan ("… sifatida ish qidiryapman.
  Tajribam — 1–3 yil. Hudud: …"), avvalgi e'londa o'z so'zlari bo'lsa (kasb o'sha) — o'shalar saqlanadi.
- **Joylash:** mavjud `publishWorkerListing` (majburiy avtomatik tekshiruv, haqiqiy holat): joylandi — "Tabriklaymiz",
  ilovada mos ish xabari va "Menga mos ish chiqsa xabar bering" (Telegram); tekshiruvda / rad etildi / to'lov — o'z ekrani.
- **Ish qidirishda ham:** "salom", "kimsan", "ob-havo qanday?" — oyna chiqmaydi, qisqa javob.

## 2026-11-17 · Soddalashtirish 1: kirish, bosh ekran, bo'limlar tartibi, "o'qituvchi" (`claude/simplify-1`)

Ega (2026-11-17, uzun ro'yxat — bosqichma-bosqich). 1-bosqich:

- **Kirish:** til → "Boshlash" → rol; "Qaysi kasblar sizga mos" va "Qayerda ishlashni xohlaysiz" olib tashlandi (eski
  havolalar bosh sahifaga).
- **Bosh ekran:** qidiruv ostida katta "+ E'lon joylash"; 4 ta tez yo'l hero ostida katta plitkalar; "Yaqin atrofdan ish
  qidirish", "Tajriba talab qilinmaydigan ishlar".
- **Bo'limlar ro'yxati (telefon, kirgan):** E'lon joylash → Yordamchi (sun'iy intellekt) → Universal ustalar → Barcha
  vakansiyalar → Kunlik ish → qolganlari.
- **Ustalar:** qidiruv — "Ustani qidirish".
- **Tushunish:** "мен ўқитувчиман" endi "Loyiha menejeri" emas (kirill olmoshlari, "-ман" qo'shimchasi); "o'qituvchi" —
  "O'qituvchi" guruhi (avval sinonimi o'xshash "Avtoinstruktor"); "uqituvchi", "oqtvchi" ham (bir harf xato, unlisiz yozuv).
- Gradientli tugmalar matni qorong'i mavzuda ham oq.

## 2026-11-16 · Yordamchi: uzun AI matni o'rniga so'rovnoma oynasi (`claude/quick-ai`)

Ega: "AI uzun matn yozmasin. So'rov qilgandan keyin oyna chiqsin — qaysi hududdan, oylik maoshi qancha bo'lsin — oxirida
«Qidirish». Ish yo'q bo'lsa — so'rovingiz qoldirildi, xabar beramiz, bo'ldi. Yaqin kasblar bo'lsa — pastda. Sodda bo'lsin".
Tanlov (AskUserQuestion): erkin suhbat ham olib tashlansin; matn — "So'rovingiz saqlandi".

- **Oqim:** yozilgan matn → kasb, hudud, maosh (va "kunlik", "tajribasiz" kabi shartlar) tushuniladi (lug'at, kerak bo'lsa
  AI — faqat tushunish uchun) → oyna (telefonda pastdan): "Qanday ish?", "Qaysi hududda?", "Oylik maosh qancha bo'lsin?"
  (oldindan to'ldirilgan) → "Qidirish" → qisqa xulosa ("Buxgalter · Toshkent shahri · 4 mln so'mdan yuqori") va kartalar.
- **Topilmasa:** bitta qisqa xabar. Kirgan ish izlovchi — qidiruv saqlanadi (bepul `saved_searches`, kuniga bir marta
  tekshiriladi, mos e'lon bo'lsa bildirishnoma) va "So'rovingiz saqlandi. Mos ish chiqsa, sizga xabar beramiz."; mehmon —
  "Kirsangiz — xabar beramiz" + "Kirish". Pastda — "Shunga yaqin ishlar" (ota yo'nalish yoki shu kasb boshqa joyda).
- Olib tashlandi: AI javob matni, jarayon izi, "+ Kunlik" aniqlashtirish, tavsiya savollar, bozor statistikasi kartasi,
  namuna e'lonlar (yordamchida), karyera/suhbat/vakansiya matni tezkor tugmalari va "Karyerangizni rivojlantiring" kartasi.
  `/api/assistant` serverda qoldi (UI ishlatmaydi).
- Lug'at: "men", "menga" kabi olmoshlar kasb deb olinmaydi; "-man/-miz" qo'shimchasi ("instruktorman" → "instruktor").
- Suhbat xotirasi kaliti yangilandi (v3) — eski uzun matnli suhbatlar ko'rinmaydi.

## 2026-11-16 · Logotip: egasining haqiqiy belgisi qaytdi (`claude/real-logo`)

Ega: "o'zimizning real logotip bo'lsin". 5.0 dagi gradient kvadrat + portfel belgisi olib tashlandi — hamma joyda
(sarlavha, yon menyu, kirish oynasi, admin, hikoyalar) yana `src/assets/brand/ishtopdim-mark.png` (oq plitada ko'k odam va
strelka). Favicon va ilova belgilari o'zgarmagan (ular doim shu belgi edi).

## 2026-11-16 · 5.0 "ko'k-oq" dizayn: Manrope, gradient, yangi bosh sahifa (`claude/blue-white`)

Ega: dizayn topshirig'i (oklch tokenlar, Manrope, shisha sarlavha, hero panel, 3+6 kartochka) — "Saytning o'ziga qo'llash".

- **Tokenlar va shrift:** barcha ranglar `oklch` da, asosiy ko'k `oklch(0.52 0.2 260)`; shrift Inter → Manrope Variable
  (400–800); radius 0.875rem; yangi `--gradient-brand`, `--gradient-hero`, `--shadow-card`, `--shadow-glow`, `--warm`.
  Kontrast testi oklch qiymatlarini o'qiydi — barcha AA juftlari o'tadi.
- **Sarlavha:** 64 px (telefonda 56) shaffof (blur) sticky; logo — gradient kvadratda oq portfel; pill menyu; "E'lon
  berish" gradient tugma; til va "Kirish" yumshoq. Kirgan foydalanuvchida kompyuterdagi yon menyu saqlandi.
- **Bosh sahifa:** rol almashtirgich pill; hero panel (joy, salom 👋, "Qanday **ish** qidiryapsiz?", qidiruv + gradient
  "Topish", 4 chip, filtrlar va xarita). Qidiruv endi sarlavhada emas, heroda (telefon va kompyuterda bir xil).
  "Yangi ishlar" va "Namuna e'lonlar" 3/2/1 ustun (kirganda telefonda "Yangi ishlar" avvalgidek yig'ilgan).
- **Kartalar:** yangi ish kartasi (maosh pill, hover ko'tarilish va nur; telefonda ixcham — 3 ta karta birinchi ekranda),
  namuna kartasi punktir chegarali.
- Footer: til tanlagich to'q fonda ko'rinadigan bo'ldi. Telegram Mini App panellari oklch tokenlardan ham to'g'ri rang
  oladi (hex ga aylantiriladi).
- Eski "sarlavhada doimiy qidiruv (Uzum uslubi)" yangi topshiriq bilan almashtirildi.

## 2026-11-16 · Tez o'tish: bosilgan zahoti yangi ekran (`claude/fast-nav`)

Ega: "tugma bosilgach keyingi oynaga o'tishi sekin — tepada ko'k chiziq keyingi ekranga o'tishni kutib turadi, umuman
yoqmayapti".

- Boshqa sahifaga havola bosilganda eski sahifa ustida kutilmaydi: kontent o'rnida darhol yangi sahifa skeleti (yuqori
  panel va pastki menyu joyida), pastki/yon menyuda bosilgan bo'lim darhol belgilanadi; javob kelishi bilan sahifa
  almashadi. Oldindan yuklangan sahifa (prefetch + `loading.tsx`) avvalgidek o'sha zahoti ochiladi — qatlam ko'rinmaydi.
- Tepadagi ko'k chiziq boshqa sahifaga o'tishda yo'q; faqat o'sha sahifada (filtr, sahifa raqami) va 0.2 s dan kechiksa.
- Qatlam bosishni to'smaydi, API/fayl havolalari va havola ichidagi tugmalarda chiqmaydi, 10 s da o'zi yo'qoladi.
- Ochilgan sahifaga qaytish keshi 30 s → 60 s (`staleTimes.dynamic`).
- Sinov: `e2e/specs/nav-instant.spec.ts` — sekin server (1.5 s, oldindan yuklashsiz) taqlidida 0.4 s ichida skelet va faol bo'lim.

## 2026-11-16 · 07–10: pastki menyu, qidiruv matni, 3 qadamli ariza (`claude/seeker-screens`)

Ega ("MASTER PROMPT", 5-bosqich).

- **Pastki menyu (ish qidiruvchi va mehmon):** Bosh sahifa · Ishlar (`/jobs`) · Arizalar · Xabarlar · Profil. "Saqlanganlar"
  va "O'zim haqimda e'lon" — Profilda (Kabinetim) va bosh sahifa "Bo'limlar" menyusida; kompyuterda yon menyudagi "E'lon"
  tugmasi joyida. Ish beruvchi menyusi o'zgarmadi. Kompyuterda "Xabarlar" — yuqori panel belgisida (takrorlanmaydi).
- **07 Qidiruv:** ish qidiruvchida sarlavhadagi qidiruv — "Lavozim yoki kompaniyani qidiring..." (qidiruv kompaniya nomini
  ham ko'radi); ish beruvchida — "Ish va ishchilar izlash".
- **10 Ariza — 3 qadam:** 1) rezyume (profildagi rezyume + PDF ko'rish/tahrirlash yoki tezkor ariza + "Avval to'liq rezyume
  yaratish"), 2) qo'shimcha (xabar va tez qo'shiladigan qatorlar), 3) tasdiqlash (vakansiya, rezyume, xabar). Natija:
  "Arizangiz muvaffaqiyatli yuborildi!". Takror arizaga qarshi himoya — avvalgidek (baza). PDF fayl yuklash bazada yo'q —
  tugmasi ham qo'yilmadi.
- 08 katalog (filtrlar, sahifalar) va 09 vakansiya sahifasi (kompaniya, logo, tasdiq belgisi, saqlash, ulashish, shikoyat,
  ariza) avvaldan bor — 4.0 ranglari bilan.

## 2026-11-16 · 04–06 ekranlar: rol, kasblar, hudud va tajriba (`claude/seeker-setup`)

Ega ("MASTER PROMPT", 4-bosqich). Kirish hamon talab qilinmaydi; tanlov shu qurilmada saqlanadi.

- **04 Rol:** "Siz qaysi maqsadda keldingiz?" — "Men ish qidiryapman" / "Men xodim qidiryapman" (4 tilda). Rolni keyin
  Profilda almashtirish o'zgarmadi.
- **05 Kasblar** (`/start/kasblar`): "Qaysi kasblar sizga mos keladi?" — umumiy kasb tanlagich (soha → kasb, qidiruv),
  bir nechta (5 tagacha), tanlanganlar tepada (olib tashlanadi), "1/2-qadam", "O'tkazib yuborish". Kasblar bazadan
  tekshiriladi (faol va tanlanadigan) va `ib_prefs` cookie'sida saqlanadi.
- **06 Hudud va tajriba** (`/start/hudud`): viloyat, tuman yoki shahar (mavjud `ib_place` cookie'si — bosh sahifa va qidiruv
  uni allaqachon ishlatadi), "Masofaviy ish ham mos keladi", tajriba (ixtiyoriy), "2/2-qadam".
- Mehmon ish qidiruvchi rolni tanlasa — 05 → 06 → bosh sahifa; ish beruvchi — darhol bosh sahifa; `next` bo'lsa — o'sha joyga.
- **Bosh sahifa "Sizga mos ishlar":** profilda kasb bo'lmasa — 05 da tanlangan kasblar bo'yicha (avval tanlangan hududda,
  "Tajriba yo'q" bo'lsa avval tajriba talab qilmaydiganlari), so'rovlar parallel. Faqat haqiqiy faol e'lonlar.
- Audit tuzatishi: bir nechta kasb uchun bazada jadval allaqachon bor (`worker_professions`, asosiy + 5 ta qo'shimcha) —
  yangi migratsiya kerak emas.

## 2026-11-16 · 01–03 ekranlar: splash, xush kelibsiz, kirish (`claude/entry-screens`)

Ega ("MASTER PROMPT", 3-bosqich).

- **01 Splash:** shior "Yaxshi ish — yorqin kelajak!" (4 tilda). Logo, yuklanish chizig'i va qisqa avtomatik o'tish o'zgarmadi.
- **02 Xush kelibsiz** (`/start/til`): haqiqiy surat (admin "home_photo" joyiga yuklaydi; bo'lmasa — egasi bergan surat),
  sarlavha "Kelajagingiz uchun to'g'ri imkoniyat shu yerdan boshlanadi.", izoh, ikkita katta tugma: **Boshlash** → rol
  tanlash (`/start/rol?from=welcome`), **Hisobim mavjud** → kirish (`/auth`). Til — tepada ixcham qator; "Qanday ishlaydi?" —
  tepada o'ngda. Rol kartalari xush kelibsiz ekranidan rol ekraniga o'tdi (kirish hamon talab qilinmaydi: mehmon rolni
  tanlab, darhol bosh sahifaga o'tadi). Bayroqlar olib tashlandi (`flags.tsx`).
- **03 Kirish:** o'zgarmadi — +998 raqam, kod Telegram bot orqali (SMS xizmati ulanmagan, soxta SMS yo'q), qayta yuborish
  taymeri, xatolar, foydalanish shartlari va maxfiylik. Google orqali kirish ulanmagan — ko'rsatilmaydi.

## 2026-11-16 · Dizayn tizimi 4.0 — ranglar (`claude/design-tokens`)

Ega ("MASTER PROMPT", 2-bosqich): Primary `#1558D6`, Secondary `#EAF1FF`, Background `#F5F7FA`, Surface `#FFFFFF`,
Text `#101828`, Secondary text `#667085`, Success `#16A36A`, Error `#DC3545`, kartalar 12–16px, yengil soya.

- `globals.css` yorug' mavzu tokenlari shu palitraga o'tdi; tuzilish va komponentlar o'zgarmadi.
- AA uchun matn variantlari: ikkilamchi matn `#626C81`, muvaffaqiyat `#107A4F`, xato `#C62F3E` (asl ranglar `#EAF1FF`
  yoki fon ustida 4.5:1 dan past). `#16A36A` — faqat belgi.
- `--radius` 12px, soyalar neytral va yengilroq. `brand-contrast.test.ts` 4.0 qiymatlarini mahkamlaydi.

## 2026-11-16 · Kanal posti — oddiy rasm va "Ariza qoldirish" (`claude/plain-post`)

Ega: "rasmi kerak emas, oddiy o'zi chiqsin: yozuv, vakansiya nomi, «Ariza qoldirish» chiqsin, sayt nomi kerak emas …
rasmli qil, prosta: rasmda faqat ish nomi, maoshi, lokatsiyasi, kompaniya nomi bo'lsin, tushunarli bo'lib".

- Kanalga avtomatik vakansiya e'loni: oddiy rasm (`/api/promo/vacancy/<slug>?f=post`, 1200×800) — faqat ish nomi,
  kompaniya, joylashuv va maosh; odam chizmasi, logotip, sayt nomi yo'q. Izohda faqat vakansiya nomi, tugma —
  "Ariza qoldirish" (oldin "Batafsil va ariza →"). Rasm ketmasa — to'liq matn, havola ko'rinishi o'chiq.
- Rasm har doim o'zbekcha (til cookie'siga bog'liq emas) va loyihadagi Manrope shrifti bilan (tarmoqsiz) chiziladi.
- Ishchi e'lonlari o'zgarmadi (matn). Ulashish uchun e'lon rasmlari (kvadrat, story) va kasb chizmalari joyida qoldi.

## 2026-11-16 · E'lon rasmi: kasbga mos kiyingan odam; kanalga rasm bilan (`claude/job-art`)

Ega: "e'lon joylanib, guruhga xabar borganda rasm bilan borsin; har bitta kasbga rasm tayyorla — odamning rasmi bo'lsin,
kasbga mos kiyintir".

- **Kasb chizmalari (`src/lib/job-art`):** 34 xil kiyim — oq xalat va stetoskop (shifokor), hamshira formasi, oshpaz
  qalpog'i va kurtkasi, ofitsiant nimchasi, sotuvchi fartugi, kassir formasi, haydovchi kepkasi, kuryer ryukzagi,
  quruvchi kaskasi va yorqin jileti, payvandchi niqobi, elektrik va muhandis kaskasi, santexnik kombinezoni, qo'riqchi
  furajkasi, o'qituvchi ko'zoynagi, dasturchi naushnigi, operator garniturasi, tikuvchi santimetri, dehqon shlyapasi
  va boshqalar. ~1900 kasbning har biri nomidan (o'zbek, rus, ingliz) yoki sohasidan kiyim turiga bog'lanadi; jinsi,
  teri va soch rangi, soch turmagi (ro'mol ham) kasb ID'sidan — har kasb doim bir xil ko'rinadi. Tashqi xizmatsiz,
  bepul, darhol. Uslub ataylab chizma: haqiqiy ish beruvchi yoki ishchining surati emas.
- **E'lon rasmi** (`/api/promo/vacancy/…`: kvadrat, story, havola oldindan ko'rinishi): o'ng tomonda (story'da — o'rtada)
  kasbga mos kiyingan odam, yonida soha belgisi. Telegram/Instagram'da havola ulashilganda ham shu rasm chiqadi.
- **Kanalga avtomatik e'lon:** vakansiya endi rasm bilan ketadi (kvadrat rasm + izoh + "Ochish" tugmasi); Telegram
  rasmni ololmasa — o'sha xabar matn bilan. Ishchi e'lonlari rasmsiz qoladi (chizma ishchining o'zi deb o'ylanmasin).
- Aniqlandi: AI bilan kasb rasmlarini yaratish (Gemini) prod'da ishlamayapti — Google kaliti 429 (limit yo'q) qaytaradi.
  Yangi chizmalar bunga bog'liq emas.
- Testlar: `job-art` unit (kasb → kiyim, adashtiradigan so'zlar, SVG to'g'riligi), `channel` (rasm, matnga qaytish,
  kanal xatosi), `autopost` va `autopost-format` yangilandi; `promo-image` e2e (PNG o'lchamlari, og:image, qoralama 404).

## 2026-11-16 · "AI bilan oson joylash" (ish beruvchi) va ovozsiz yordamchi (`claude/ai-vacancy`)

Ega: "ovoz yozish va ovoz chiqarib o'qishni olib tashla, kerak emas; ish beruvchi panelida «AI bilan vakansiyani oson
joylang» ajralib tursin; kirganda sodda bo'lsin — «menga shunaqa kerak» desa, ekranda savol chiqsin, tanlab-tanlab sen
bergan variantni o'tkazsin; yozuvlar kam va tushunarli bo'lsin".

- **Ovoz olib tashlandi:** yordamchida (bosh sahifa oynasi, /ai ekrani, AI to'ldirish maydoni) mikrofon, "Ovoz bilan
  javob" kaliti, "O'qib berish" tugmasi va ularning matnlari yo'q; salomlashuvdagi "mikrofonni bosib ayting" ham olindi.
  Chatdagi ovozli xabarlar (odamlar o'rtasida) qoldi. Maxfiylik siyosatidagi mikrofon jumlasi shunga moslandi
  (mikrofon — faqat chatda ovozli xabar uchun), cookie siyosatidan `ib_ai_speak` olindi (4 tilda, sana 2026-11-15).
- **"AI bilan oson joylash" (`/post/vacancy?ai=1`):** ish beruvchi bosh sahifasida "Vakansiya joylash" ustida alohida
  to'q sariq karta; oddiy formaning 1-qadamida ham shu kirish. Ish beruvchi bitta gap yozadi ("Chilonzordagi kafemizga
  oshpaz kerak, oyligi 5 mln") yoki tayyor misolni bosadi. Gapdan tushunilgani ("Tushundim: Oshpaz · Chilonzor · 5 mln")
  qayta so'ralmaydi; qolgani ekranda BITTADAN, katta variant tugmalari bilan: kasb (aniq bo'lmasa — variantlar, "Boshqa
  kasb"), viloyat → tuman, maosh (tayyor summalar, "Kelishiladi", "Boshqa summa", oylik/kunlik), ish vaqti, tajriba, kim
  ish beradi, nomi, telefon (profildan ma'lumlari so'ralmaydi), e'lon matni ("Ha, ma'qul" / "O'zgartirish"). Oxirida
  bitta ekranda hammasi — har qatorda "O'zgartirish" va "E'lonni joylash". "Orqaga" — oldingi savol; "Oddiy forma" —
  javoblar saqlanib oddiy qadamlarga o'tadi. Prod'da AI qo'shimcha to'ldiradi va e'lon matnini yozadi (faqat aytilgan
  faktlardan — maosh, tajriba, grafik o'ylab topilmaydi); AI bo'lmasa — lug'at va savollar bilan ishlaydi.
- **Imlo xatosi e'lon yozishda ham:** "santexnk", "oshpz" — eng yaqin kasb (ish izlovchi suhbatida ham).
- Eski "AI bilan tez tayyorlash" (bitta katta matn maydoni) olib tashlandi — o'rnini yangi oqim egalladi.
- Testlar: `vacancy-guide` (bosh sahifadan kirish → gap → savollar → joylash → bazada tekshirish; variantlar, orqaga,
  kunlik, oxirgi ekrandan o'zgartirish, oddiy formaga o'tish; xato bilan yozilgan kasb), `guide-logic` unit testlari;
  ai-finder, assistant-chat, assistant-stats, settings-legal — ovoz yo'qligi tekshiriladi.

## 2026-11-15 · Qidiruv tepada, ortiqcha matnlar qisqardi, 100+100 sinov (`claude/top-search`)

Ega: "Uzumnikiga o'xshatib qidiruvni tepaga chiqar (telefon), «masalan oshpaz» o'rniga «ish va ishchilar izlash» lupa
oldida tursin, bosganda kvadratcha chiqmasin; ortiqcha so'z-matnlar juda ko'p — maksimal qulay va tushunarli bo'lsin;
o'zing 100 ta vakansiya va 100 ta ishchi joylab, oddiy so'zlar bilan qidirib ko'r, kirishdan rol o'zgartirishgacha,
tugmalargacha hammasini test qil".

- **Qidiruv sarlavhada (telefon):** bosh sahifada (ish izlovchi ham, ish beruvchi ham) qidiruv maydoni yuqori panelning
  o'zida, lupa va "Ish va ishchilar izlash" yozuvi bilan; sahifa ichidagi takror maydon telefonda yashirildi (kompyuterda
  joyida). Yordamchi yoqilgan bo'lsa — yozilgani yordamchiga ketadi, o'chiq bo'lsa — oddiy qidiruv sahifasiga. Rejim
  tanlanmagan mehmon sahifasi o'zgarmadi (u yerda hudud/kompaniya qidiruvi bor).
- **Kvadratcha yo'q:** maydonni bosganda ichki kiritish joyi atrofida to'rtburchak halqa chiqmaydi — butun maydon
  yumshoq ramka bilan ajraladi.
- **Imlo xatosi bilan ham topadi:** kasb lug'atda aniq topilmasa, bitta-ikkita harf farqi bilan eng yaqin kasb olinadi
  ("oshpz" → Oshpaz, "kasir" → Kassir, "elektirk" → Elektrik). Faqat butun so'zlar, 5 harfdan qisqasi tuzatilmaydi;
  kasb bo'lmagan oddiy so'zlar ("kunlik", "restoran", "korzinkaga") kasbga aylanmaydi. Kasbning o'z nomi boshqa
  kasbning sinonimidan ustun ("enaga" → Enaga, "Tarbiyachi yordamchisi" emas).
- **Qisqa matnlar:** "Chat" → "Xabarlar"; yon menyu izohlari ("Barcha ishlar", "Yaqin atrofdagi ishlar"…), rol
  almashtirish, sozlamalar, ish beruvchi ro'yxatdan o'tishi, til va rol tanlash ekranlari qisqardi; sahifa
  sarlavhasi ostidagi ikkinchi darajali izohlar telefonda yashirildi; bildirishnomalarda bo'sh ro'yxatda ortiqcha
  qator yo'q.
- **100+100 sinov (faqat lokal stendda — jonli saytga soxta e'lon qo'yilmaydi):** `search-scale` 100 vakansiya va 100
  ishchi joylaydi, sarlavhadagi qidiruvdan oddiy so'zlar bilan qidiradi ("oshpaz", "Chilonzorda oshpaz", "kunlik ish",
  "haydovchi kerak", "Samarqandda sotuvchi", "oshpz", "повар нужен", "enaga kerak", "tajribali haydovchi"…) va topilgan
  son bazadagiga tengligini, har kartochka so'ralgan kasb/joy bo'yichaligini tekshiradi. `all-links` — mehmon, ish
  izlovchi, rol almashtirish, ish beruvchi: barcha ichki havolalar ochiladi.

## 2026-11-15 · E'lon berish soddalashtirildi: avval kasb, yordamchi — ixcham qator (`claude/simple-post`)

Ega: "shu yerni ham soddalashtir — juda katta va tushunarsiz bo'lgan, ketma-ketligini to'g'irla, e'lon berishni osonlashtir"
(ish izlovchi e'loni, 1-qadam: katta "Tez va qulay e'lon — yordamchi bilan" kartasi kasb savolidan oldin turardi).

- **1-qadam tartibi:** avval asosiy savol — "Qaysi kasb bo'yicha ish qidiryapsiz?" va qidiruv; uning ostida bitta ixcham qator
  "Yordamchi bilan to'ldirish — bir gap bilan yozing, qolganini o'zi so'raydi". Bosilsa — suhbat ochiladi (yozish maydoni
  darhol faol), "‹ Kasbni ro'yxatdan tanlash" bilan qaytiladi; "Qaytadan boshlash" ham ro'yxatga qaytaradi. Kasb yozilsa yoki
  tanlansa — qator yo'qoladi (ortiqcha narsa yo'q).
- **Eskirgan matnlar:** rol tanlash ekranidagi "Kabinetim → «Rolni o'zgartirish»" → "«Profil» sahifasining tepasidagi
  tugma"; yordam bo'limidagi "Kabinetim" havolalari → "Arizalar" / "Profil" (uz, oz, ru, en).
- Testlar: post-ai-chat (tartib, ochish/qaytish, fokus), moderation-ban.

## 2026-11-15 · "Yordamchi": alohida to'liq ekran, sodda tezkor imkoniyatlar (`claude/assistant-screen`)

Ega: "Barchasi siz uchun o'rniga Yordamchi; alohida panelga kirganda tagida menyular ko'rinmasin — alohida katta ekranga
kirsin; tezkor imkoniyatlar boshida ish qidirish, karyera maslahati, suhbat tursin; «Masalan, bosing» kerakmas; sodda qil".

- **Nomi:** "Barchasi siz uchun" → **"Yordamchi"** (oz "Ёрдамчи", ru "Помощник", en "Helper") — menyular, sarlavha, bosh
  sahifa bo'limlari.
- **/ai — alohida to'liq ekran:** yuqori panel, chap yon menyu va pastki menyu yo'q (`Shell bare`). O'z sarlavhasi:
  "‹" (oldingi sahifaga, to'g'ridan-to'g'ri ochilsa — bosh sahifaga), "Yordamchi" va holati, "Ovoz bilan javob",
  "Suhbatlar" (telefonda pastdan chiqadi), suhbat ketayotganda "+" (yangi suhbat), menyu. Yozish maydoni ekran tagida.
- **Tezkor imkoniyatlar:** boshida "Ish qidirish", "Karyera maslahati", "Suhbatga tayyorgarlik" (keyin CV, maosh, PRO
  kuzatuv); ish beruvchida — "Nomzod topish", "Vakansiya matni", "Suhbat savollari". Telefonda — ikki ustunli oq plitkalar
  (rangli belgilar), hammasi ko'rinadi, yonga surilmaydi.
- **Olib tashlandi:** "Masalan, bosing:" misollari; "Suhbatlar" panelidagi sayt bo'limlari ro'yxati (ilovaga "‹" bilan).
- Testlar: ai-entry, ai-workspace, sections, simple-mobile, ai-finder, home-market, layout-overlap yangilandi.

## 2026-11-15 · Yangi ranglar: ega yuborgan namuna rasmdagidek (tuzilish o'zgarmagan) (`claude/design-colors`)

Ega: "tuzilishini o'zgartirma, faqat dizaynni shunga mosla — ranglarni" (namuna: navy banner, yorqin ko'k tugmalar, oq
kartalar, rangli belgi plitkalari, maosh — och ko'k pilyulada).

- **Palitra 3.0** (`globals.css`, `docs/DESIGN_SYSTEM.md` §2): yorqin ko'k `#0B57F0`, navy matn `#0E1A3D`, och ko'kish fon
  `#F5F7FD`, ko'kish kulrang `#4B5884`, yumshoq ko'kish soyalar. Barcha juftliklar AA (brand-contrast.test.ts — yangi
  juftliklar: navy banner matni, plitka belgilari). Qorong'i mavzu ham moslandi.
- **Bosh sahifa (mehmon):** birinchi ekran — to'q navy banner (oq sarlavha, ko'k urg'u, oq "Men ish qidiryapman" tugmasi).
- **Rangli plitkalar** (ko'k · binafsha · yashil · to'q sariq): telefon bosh sahifasidagi tezkor yo'llar (endi oq kartalar),
  "Bo'limlar" menyusi, yig'iladigan bo'limlar, sohalar to'ri (/search, /kasblar), Profildagi bo'limlar.
- **Kartalar:** oq, deyarli ko'rinmas chegara va yumshoq soya (barcha `rounded-2xl` kartalar); e'lon kartalarida maosh —
  och ko'k pilyulada. Telefonda yuqori qism sahifa fonida — oq kartalar ajralib turadi.
- **Pastki menyu:** faol bo'lim ostida ko'k chiziq. **Sarlavha:** joylashuv — och ko'k pilyula.
- Namunadagi soxta raqamlar ("2 500+ vakansiya"), begona logotiplar va stok surat olinmadi.
- PWA manifest va xato sahifasi ranglari yangilandi.
- Ruscha + 150% shriftda: pastki menyu nomlari va tezkor yo'l plitkalari ekranga sig'adi (yonga surilmaydi).
- Testlar: brand-contrast (3.0 palitrasi va yangi juftliklar), telegram-fullscreen (yangi fon rangi).

## 2026-11-15 · Soddalashtirish: telefonda bo'limlar menyusi, "AI" o'rniga oddiy so'zlar, yig'iladigan bo'limlar (`claude/simplify-mobile`)

Ega: "telefonda kirganda kategoriyalar chiqsin — chap menyudagidek, oldida kichik harf bilan nima ekani; eng tagida qizilda
rolni o'zgartirish; AI o'rniga tushunarli so'z; yozuvlar juda ko'p — bugungi va yangi ishlarni ichiga yashir («ochish»,
«ko'rish»); profil katta va chalkash — ichiga yashir, rolni o'zgartirish eng tepada; ustalarda «+» emas «E'lon joylash»".

- **Telefon/planshet, bosh sahifa (kirgan):** "Bo'limlar" ro'yxati — kompyuterdagi chap menyu bilan bitta manba
  (`components/shared/nav-items.ts`); har bo'lim ostida kichik izoh ("Barcha ishlarni ko'rish va qidirish", "Yaqin atrofdagi
  ishlarni xaritada ko'rish"…), o'qilmaganlar soni. Eng tagida qizil "Ish beruvchiga o'tish" / "Ish izlovchiga o'tish" — bir
  bosishda (rejim yoziladi, bosh sahifa o'sha rolda ochiladi). "Yangi ishlar" / "Yangi nomzodlar" — yig'ilgan ("Ko'rish"),
  kompyuterda ochiq. Izoh matnlari, takroriy havolalar, "Universal ustalar" katta bloki va ish beruvchi panelidagi uzun
  ro'yxatlar telefonda yo'q (ular menyuda va raqamlarda). Pastki qism (footer) kirganlarga telefonda ixcham.
- **"AI" → oddiy so'zlar** (uz/oz, ru/en ham): bo'lim nomi "Barchasi siz uchun" (ru "Всё для вас", en "All for you"); qolgan
  joylarda "Yordamchi" / "Помощник" / "Helper", "Oddiy so'z bilan qidirish", "PRO kuzatuv" / "PRO-слежение" / "PRO watch".
  Yordamchi o'zini "Ish topdim yordamchisi" deb tanishtiradi ("kimsan?" savoliga sun'iy intellekt ekanini aytishi saqlangan).
  Admin matnlari o'zgarmagan.
- **"Barchasi siz uchun" sahifasi:** "Bugungi ishlar" va "Yangi ishlar" — yopiq qatorlar ("Ochish", "Ko'rish").
- **Profil** (sarlavha "Kabinetim" → "Profil"): tepada rolni almashtirish, keyin profil kartasi; "Mening e'lonlarim",
  "Mening dunyom", "PRO kuzatuv", "Faoliyat", "Hisob" — yig'iladigan bo'limlar. `/cabinet#dunyo` havolasi (dunyo yaratilgach)
  "Mening dunyom"ni o'zi ochadi (`Fold anchor`).
- **Universal ustalar:** telefonda ham "+ E'lon joylash" yozuvi (320 px da ham sig'adi).
- Yangi umumiy komponent: `Fold` (WAI-ARIA accordion: tugma sarlavha ichida, `aria-expanded`).
- Ixcham footer: "Foydalanish shartlari" / "Maxfiylik" havolalari ruscha va katta shriftda ham qatorga sig'adi (yonga surilmaydi).
- Testlar: E2E `simple-mobile.spec.ts` (7), yangilangan: ai-entry, ai-workspace, ai-finder, sections, applications,
  assistant-chat, auth, cabinet, entry-flow, home, home-market, journeys, layout-overlap, matches, modes, payments,
  post-ai-chat, saved, structure, tariffs, telegram-login, world; unit — engine.test.

## 2026-11-14 · Audit: telefonda "‹ Orqaga" va logotip ustma-ust tushmaydi (`claude/audit-back-logo`)

- Reklamadan oldingi tekshiruv (ega: "barcha muammolarni hal qil … odamlarga judayam qulay qil"): 390–430 px telefonlarda
  ichki sahifalarda logotip nomi bilan markazdan toshib "Orqaga" ustiga chiqib, "Orqa…" bo'lib qolardi. Endi telefonda
  (640 px dan tor) "Orqaga" bor bo'lsa — faqat logotip belgisi; planshet va kompyuterda nom ham ko'rinadi.
- Tekshirildi: 360/375/390/412/430/768/1024 px — ustma-ust yo'q; asosiy sahifalarda (bosh, tariflar, ishlar, kabinet,
  ish beruvchi) gorizontal toshish va konsol xatosi yo'q.
- "Tariflar" sahifasi narxlarni yuklay olmasa (prod'da 0080 hali qo'yilmagan) — bo'sh qolmaydi: "har doim bepul" qatori va
  "Vakansiya joylash" / "E'lon berish" tugmalari ko'rinadi. Onlayn to'lov ulanmagan bo'lsa — yo'q "TOP qilish" tugmasi
  haqida yozilmaydi ("Onlayn to'lov tez orada ulanadi").
- Test: E2E `global-back.spec.ts` (+1: 360–768 px oralig'ida "Orqaga" kesilmaydi va logotip ustiga tushmaydi),
  `tariffs.spec.ts` (+1: narxlar yuklanmasa; spec endi yolg'iz ham o'tadi — ish beruvchi profilini o'zi yaratadi).

## 2026-11-14 · Tariflar: Oddiy · Tezkor · Maksimal (`claude/tariffs`, 0080)

- Ega: "tariflarni mukammal tuzib chiq — tarif ko'tarilgan sari imkoniyatlar kengayib borsin; narxni baland qo'yma".
- Vakansiya: Oddiy — 10 kun (30 000; e'lon joylash bepul bo'lsa — bepul) · Tezkor — 15 kun + 3 kun TOP (49 000) ·
  Maksimal — 30 kun + 10 kun TOP (99 000). Ishchi e'loni: Oddiy — 10 kun (5 000 / bepul) · Tezkor — 30 kun + 3 kun TOP
  (12 000) · Maksimal — 30 kun + 7 kun TOP + 30 kun AI PRO (19 000). Birinchi to'lovga −50% (aksiya muddatida).
  Oddiy narxlari pasaytirildi (50 000 → 30 000, 10 000 → 5 000) — faqat admin o'zgartirmagan bo'lsa.
- TOP — haqiqiy ta'sir: vakansiya qidiruvda birinchi (is_featured/featured_until, "TOP" belgisi), ishchi — promoted_until.
- E'lon bepul bo'lsa ham Tezkor/Maksimal — faol e'lonni kuchaytirish ("TOP qilish": vakansiya sahifasi, ishchi e'loni
  sahifasi; faqat onlayn to'lov ulangan bo'lsa ko'rinadi). To'lov oynasida daraja tanlovi; narx doim serverda.
- Baza: payments.plan; tariff_of / tariff_price / tariff_tiers / public_tariffs; create_payment va wallet_pay 3 argumentli
  (eski 2 argumentli — Oddiy, eski ilova buzilmaydi); apply_payment_internal daraja bo'yicha; tariffs_enabled sozlamasi.
- Ochiq "Tariflar" sahifasi (/pricing) qayta yozildi — bazadagi narxlar, halol "Bepul", har doim footerda.
- Testlar: SQL `tariffs.test.sql` (yangi), wallet / paid_listings / security_hardening yangi narxlarga; unit `tiers.test.ts`;
  E2E `tariffs.spec.ts` (3), payments.spec yangi narxlarga.

## 2026-11-14 · Hikoyalar, kanalga avtomatik e'lon, telefonda lupa, "ish/ishchi" tugmalari (`claude/launch-ready`, 0079)

- Ega: "telefonda qidiruv joyida lupa ko'rinmayapti"; "ish izlovchida — ish, ish beruvchida — ishchi"; "rasmlar, videolar —
  xuddi Instagramdagidek, Ish topdimning o'zi joylaydi"; "har bir joylangan rezyume kanalga tashlansin".
- Qidiruv maydoni (AI): lupa endi har doim ko'rinadi (≤380px'da yashirilardi); tor telefonda joyni tugmadagi yulduzcha bo'shatadi.
- Bosh sahifa tezkor tugmalari: ish izlovchida "Kunlik ish · Yaqin atrofda ish · Masofaviy ish · Tajribasiz ish",
  ish beruvchida "Kunlik ishchi · Yaqin atrofdagi ishchi · Tajribali ishchi · Masofaviy ishchi" (`easy.chips.*`).
- Hikoyalar (`features/stories`, admin → "Hikoyalar"): bosh sahifa tepasida doirachalar (mehmon, ish izlovchi, ish beruvchi;
  kimga ko'rinishi tanlanadi), bosilsa to'liq ekranda — jarayon chizig'i, bosish/bosib turish/surish, klaviatura, ovoz,
  ixtiyoriy reklama tugmasi (faqat sayt ichidagi yo'l yoki https). Rasm serverda WebP'ga qayta kodlanadi; video (MP4/WebM/MOV,
  50 MB) admin brauzeridan bir martalik imzolangan havola bilan to'g'ridan-to'g'ri yuklanadi, server boshidagi baytlardan
  tekshiradi (niqoblangan fayl — rad etiladi va o'chiriladi). Ko'rilganlar shu qurilmada eslanadi. Statistika: `story_view`, `story_cta`.
- Telegram kanalga avtomatik e'lon (`telegram-channel/autopost.ts`, admin → "Telegram kanal" → "Avtomatik e'lonlar"):
  yangi vakansiya — "🟦 ISH", ishchi e'loni — "🟩 ISHCHI"; telefon, ism, rasm, tavsif yo'q (sarlavhadagi raqam/@nik/havola
  ham olib tashlanadi); har biri bir marta (`channel_posts`), qadamda ≤4 ta, bloklangan muallifniki yo'q, 3 marta qayta
  urinish, kanal xatosida to'xtaydi. Alohida kanallar ixtiyoriy. Ishchi e'loni formasida — bu haqda ochiq yozuv.
- 0079: `stories`, `channel_posts`, `story-videos` bucket. E2E shlyuzi imzolangan yuklashni qo'llaydi.
- Testlar: stories model (7), kanal matni (5), kanal runner (6), E2E `stories.spec.ts` (2); mavjud testlar yangi yozuvlarga.

## 2026-11-14 · Massaj e'lonlari to'liq olib tashlanadi — admin muallif, qo'shimcha kasb va namunalar ham (`claude/remove-massage`)

- Ega: "massajchi ham kerak emas, ular e'londa bor — hammasini yo'q qil".
- Topilgan teshiklar (`moderation/sweep.ts`): eski e'lonlar tekshiruvi faqat muallifni bloklash orqali yashirardi —
  muallif faol admin bo'lsa (bloklanmaydi) yoki egasiz namuna bo'lsa, taqiqlangan e'lon ochiq qolardi; ishchining
  qo'shimcha kasblari ("Sotuvchi" + "Massajchi"), namuna vakansiyalar va ustalar namunalari tekshirilmasdi; fon navbati
  (pg_cron → tick) faqat navbatda ish bo'lsa chaqiriladi — yangi e'lon bo'lmasa tekshiruv umuman yurmasdi.
- Endi: topilgan e'lonning O'ZI darhol ommadan olinadi (vakansiya → hidden, ishchi e'loni → ommaviy emas, usta → rejected,
  namuna vakansiya → o'chiriladi), so'ng muallif bloklanadi (adminlar bundan mustasno). Versiya `2026-11-14.hide-items` —
  hamma e'lonlar boshidan bir marta qayta o'tadi. Allaqachon bloklangan muallif uchun hodisa qayta yozilmaydi.
- Ishga tushirish (`moderation/sweep-trigger.ts`): statistika hodisasi (`/api/e`) va holat tekshiruvi (`/api/health`) javobdan
  keyin bir qadam yurgizadi — har server nusxasida bittadan, tugagach soatiga bir marta. Bazaga o'zgarish (migratsiya) kerak emas.
- Testlar: rules (+5 kasb nomi), sweep-trigger (3), E2E `moderation-ban.spec.ts` (admin muallif, qo'shimcha kasb, namuna).

## 2026-11-13 · Qat'iy taqiq: erotika, ekstremizm, noqonuniy, massaj/spa — e'lon yo'q, muallif bloklanadi (`claude/moderation-hard`)

- Ega: "erotika, diniy ekstremizm, qonunga xilof barcha e'lonlar va so'zlar umuman ishlatilmasin; joylamoqchi bo'lsa o'sha
  zahoti bloklansin; joylagandan keyin har bir so'z (ma'nosi yaqin bo'lsa ham) tekshirilsin — e'lon ham o'chirilsin, o'zi
  ham bloklansin; massaj, spa kerak emas".
- Qoidalar (`moderation/rules.ts`, `STRICT`): massaj (massaj, массаж, massage, masseur — tibbiy ham), spa (salon/markaz/
  xodim konteksti; IT'dagi "SPA" emas), relaks salon, erotika so'zlari (erotika, porno, seks, intim, webcam model …),
  pullik tanishuv, diniy ekstremizm va taqiqlangan tashkilotlar, diniy targ'ibot, giyohvand nomlari, qurol savdosi, qimor,
  a'zo savdosi — kontekstsiz "block". Yolg'on topilmalarga qarshi testlar: "seksiya", "narkolog", "giyohvand moddalar
  iste'mol qilmaydigan", ismlar (Shahid, Mujohid, Jihod), "React SPA", "masala", "masjid", "наша", "печенье", "ставка".
- AI moderatsiya (`verdict.ts`): so'zni emas, MA'NONI baholaydi (jargon, evfemizm, raqam bilan yozish, kirill/rus/ingliz);
  massaj va spa — istisnosiz rad.
- Jazo (`moderation/policy.ts`, `enforce.ts`): og'ir toifada rad etilsa (qoida yoki AI) — hisob bloklanadi
  (`profiles.is_blocked`, sabab `auto_moderation:…`), barcha ochiq e'lonlari yashiriladi (vakansiyalar → hidden, ishchi
  e'loni → ommaviy emas, ustalar → rejected), xavfsizlik hodisasi `moderation.auto_ban` (admin ogohlantirishi). Hech narsa
  o'chirilmaydi — admin "Blokdan chiqarish" bilan qaytaradi. Faol adminlar bloklanmaydi (hodisa yoziladi).
- Qayerda: e'lon joylash (ishchi, vakansiya), AI suhbat va AI qoralama (yozayotganda), ustalar e'loni, so'rov va sharh.
  Joylash "bloklangan" bilan tugaydi, keyingi sahifa — /blocked.
- Eski e'lonlar (`moderation/sweep.ts`): fon navbatida kuchaytirilgan qoidalar bilan bir marta qayta tekshiriladi
  (kursor app_settings'da, versiya `2026-11-13.strict`).
- Kasblar katalogi: massaj/spa kasblari ko'rsatilmaydi va tanlanmaydi (ilovada darhol; bazada — 0078,
  `supabase/prod/pending.sql`, ega qo'llaydi).
- Testlar: rules (+47), policy, masters content-check; E2E `moderation-ban.spec.ts` (yozayotganda bloklash, joylangandan
  keyin moderatsiyada, eski e'lonlar qayta tekshiruvi, toza e'lon bloklanmaydi), masters, post-ai-chat (holat qaytariladi).
- Topilgan va tuzatilgan: 150% shrift + rus tilida Profildagi "AI-помощник"/"Универсальные мастера" kartalari va rejim
  oynasi tugmalari yonga chiqardi (uzun so'z endi bo'linadi).

## 2026-11-13 · Mehmon bosh sahifasi soddalashtirildi — 2-bosqich (`claude/ux-simplify-2`)

- Rejim tanlamagan mehmon sahifasi telefonda ~8 600 px dan ~4 500 px ga: hero (ikki yo'l + qidiruv) → ommabop kasblar →
  bitta "Yangi vakansiyalar" ro'yxati → alohida yashil "Universal ustalar" → footer.
- Olib tashlandi (takror yoki ikkinchi darajali): "Tanlangan vakansiyalar" (yangilari bilan ikkinchi ro'yxat), ishonch
  bo'limi, ish beruvchilar bloki (hero'dagi "Menga ishchi kerak"ni takrorlardi), "Qanday ishlaydi" (birinchi ochilishda
  /start tanishtiruvida bor). Ishlatilmay qolgan kod (`FeaturedJobs`, `TrustedEmployers`, `EmployerBand`, `HowItWorks`)
  o'chirildi. Testlar moslandi (home-market, entry).

## 2026-11-13 · Bosh sahifa soddalashtirildi — 1-bosqich (`claude/ux-simplify`)

- Ega: "ISH TOPDIM — complete UX/UI simplification": bosh sahifada faqat joylashuv, salomlashuv, katta qidiruv, tezkor
  yo'llar, yangi e'lonlar va alohida "Universal ustalar". Audit va reja — `docs/UX_SIMPLIFICATION_2026-11.md`.
- Ish izlovchi bosh sahifasi: 11 blokdan 4 ga. Kompyuterda joylashuv tanlovi salomlashuv ustida (telefonda — yuqori panelda).
  Yangi ishlar to'liq kenglikda. Yangi `MastersHomeSection` — o'z yashil rangida: 7 ta xizmat turi (katalogdan) va
  "Ustalarni ko'rish".
- Ko'chirildi (o'chirilmadi): "Mening dunyom" va bugungi reja → Profil (`/cabinet#dunyo`, /dunyo tugagach shu yerga);
  "Mening faoliyatim" → "Arizalar" va Profil sarlavhasi; "O'zim haqimda e'lon" → pastki menyu "E'lon"; "Yangi ish chiqsa
  xabar" → Profil → AI PRO; AI kartasi → yuqori panel ✨ / yon menyu / Profil.
- Ish beruvchi: "Bo'limlar" ro'yxati olib tashlandi (menyuni takrorlardi), mehmon-ish beruvchidagi AI va xabar kartalari ham;
  "Universal ustalar" bo'limi qo'shildi.
- Bugungi reja qadamlari 44 px (bosish maydoni). Testlar yangi tuzilishga moslandi (home, ai-entry, masters, world,
  responsiveness).

## 2026-11-13 · Har bir sahifa tepasida "‹ Orqaga" (`claude/global-back`)

- Ega: "orqaga qaytish topolmayapti — har bir oynaning tepasida kichkina orqaga chiqib tursin". Telegram ichida brauzerning
  orqaga tugmasi ko'rinmaydi. Endi har bir sahifada (bosh sahifa, ish beruvchi bosh sahifasi va ustalar bosh sahifasidan
  tashqari) tepada kichik "‹ Orqaga" (`GlobalBack`): telefonda — yuqori panelda logotip oldida (birinchi ekrandagi e'lonlar
  joyi o'zgarmaydi; tor ekran/katta shriftda logotip o'rnida), kompyuterda — sahifa tepasida qator, ustalar mini-ilovasida —
  qator. Sayt ichidan kelingan bo'lsa — aynan oldingi sahifaga, havola orqali ochilgan bo'lsa — eng yaqin bo'lim sahifasiga
  (masalan, /employer/vacancies).
- Telegram/Instagram tugmasi katta shriftda tor ekranga sig'adi (@manzil qisqartiriladi).
- Sahifaning o'z "Orqaga"si bo'lsa (`data-page-back`: vakansiya, e'lon, nomzod, namuna, moslik, chat, qidiruv qadamlari) —
  umumiysi yashiriladi (ikkita bo'lmaydi). Sarlavha yonidagi kichik "‹" (PageHeader) — umumiy "‹ Orqaga" bor joyda yashirin,
  hamma joyda bir xil ko'rinish. Menyusiz e'lon berish ustasida — pastdagi katta "Orqaga" tugmasi (avvalgidek).

## 2026-11-13 · Ish beruvchi o'z e'lonini ish izlovchi ko'zi bilan ko'radi (`claude/employer-preview`)

- Ega: "ish beruvchi e'lon joylagandan keyin o'z e'lonini ish izlovchilar kabinetda qanday ko'rishini bilmoqchi".
- Boshqaruv sahifasida (`/employer/vacancies/[id]#korinish`) yangi blok "Ish izlovchilar qanday ko'radi":
  ko'rinish holati (ko'rinmoqda / tekshiruvda / qoralama / to'xtatilgan / yopilgan / yashirilgan), ish izlovchi shu kasbni
  shu hududda qidirganda e'lon nechanchi o'rinda chiqishi (o'sha qidiruv funksiyasi va tartibi, birinchi 50 ta ichida;
  topilmasa o'rin aytilmaydi) va ro'yxatdagi kartaning o'zi (`src/features/vacancies/seeker-view.ts`).
- `/jobs/[slug]?korinish=izlovchi` — faqat e'lon egasiga: sahifa ish izlovchi ko'radigandek (ariza, saqlash, aloqa),
  ustida tushuntirish va "Boshqaruvga qaytish"; tugmalar o'chiq (`inert`), ko'rishlar soni oshmaydi. Boshqalarga parametr
  ta'sir qilmaydi.
- Kirish nuqtalari: e'lon joylangach (oddiy oqim) "Ish izlovchilar qanday ko'radi"; "Vakansiyangiz joylandi" bannerida;
  boshqaruvdagi "Ish izlovchi ko'zi bilan" tugmasi va vakansiyalar ro'yxatidagi menyu.
- E2E: `employer-seeker-view.spec.ts` (o'rin, karta, ko'rinish, tekshiruvdagi e'lon, begona foydalanuvchi), `journeys`.

## 2026-11-12 · "Yangi" yozuvi o'rniga yozuvsiz nuqta; AI va ustalar bo'rtib turadi (`claude/standout-no-badge`)

- Ega: "yangi degan so'zlar kerak emas, qandaydir bo'rtib chiqib tursa bo'ldi; ranglar yomon emas". "YANGI" yozuvli
  belgilar olib tashlandi. O'rniga kichik yonib-o'chuvchi nuqta (`NewDot`, `.new-dot`, rangi — bo'lim rangi; harakatni
  kamaytirish sozlamasida to'lqinsiz) — AI yordamchi, Universal ustalar, "Ishlar xaritada" va bosh sahifadagi "Xaritada
  ko'rish". AI yordamchi va Universal ustalar yon menyuda va kartalarda rangli soya bilan bo'rtib turadi (ustiga kelganda
  biroz ko'tariladi). Ranglar o'zgarmadi. Nuqtalar 2027-01-15 da o'zi yo'qoladi; "Yangi" so'zi faqat ekran o'quvchiga.

## 2026-11-12 · AI yordamchi to'q sariq rangda; muhim yangi bo'limlarda "Yangi" belgisi (`claude/ai-orange`)

- Ega: "AI yordamchi boshqacha, orange rangda ajralib tursin; muhim yangiliklar ham ajralib tursin". Yangi rang tokenlari
  `--ai`, `--ai-soft`, `--ai-bright` (kontrast testlari bilan, docs/DESIGN_SYSTEM.md). AI yordamchi endi hamma joyda to'q sariq:
  yon menyu (turkuaz "Universal ustalar" kabi ajratilgan), yuqori menyu, telefon sarlavhasidagi belgi, bosh sahifa va kabinet
  kartasi, AI belgisi (suhbatda), "Tez va qulay e'lon" kartasi.
- "Yangi" belgisi: AI yordamchi, Universal ustalar, yon menyudagi yangi "Ishlar xaritada" (ish izlovchi), bosh sahifadagi
  "Xaritada ko'rish". Belgilar 2027-01-15 da o'zi yo'qoladi (`src/config/new-features.ts`).

## 2026-11-12 · Telegram va Instagram havolalari ko'rinadigan joylarda (`claude/social-links`)

- Ega: "instagram ishtopdim, telegram ish_topdim_uz — bosilsa olib boradigan qilib qo'shib qo'y". Rasmiy sahifalar (Vercel'dagi
  `SOCIAL_TELEGRAM_URL`, `SOCIAL_INSTAGRAM_URL`) endi belgili tugmalar: sayt pastki qismi (@manzil bilan), kompyuterdagi chap
  yon menyu ("Biz ijtimoiy tarmoqlarda"), telefonda kabinet sahifasi va "Yordam" sahifasi. Bosilsa yangi oynada ochiladi.
- Sozlanmagan tarmoq ko'rsatilmaydi (soxta havola yo'q); faqat `https://` havolalar.

## 2026-11-12 · AI yordamchi sahifasi butun ekranni egallaydi (`claude/ai-fullscreen`)

- Ega skrinshoti: `/ai` katta monitorda o'rtada kichik oyna edi. Endi kompyuterda suhbat oynasi ekran balandligini to'ldiradi
  (yozish maydoni pastda, ChatGPT kabi), 1536 px dan keng ekranda sahifa butun kenglikni egallaydi; yon panellar 1920 px dan
  kengroq. Xabarlar ustuni o'qish qulay bo'lishi uchun 1024 px dan oshmaydi; yangi suhbatda salomlashuv o'rtada.

## 2026-11-12 · Katta monitorlarda ekran to'liq ishlatiladi (`claude/wide-screens`)

- Ega: "nimaga haqiqiy saytlarga o'xshab butun ekranni egallamayapti" (2560 px monitor). Ro'yxat va bosh sahifalar endi
  `container-wide` da: 1536 px dan 1440, 1920 px dan 1760, 2400 px dan 2080 px gacha kengayadi (avval hamma joyda 1152 px).
  Kartalar ustunlari ko'payadi: bosh sahifa lentasi 3–4, qidiruv natijalari 2–4, namunalar 4–5, kompaniyalar va kasblar 4–5,
  ustalar 5–8, nomzodlar 2–3. Bosh sahifa qidiruv kartasi katta ekranda ikki ustun (o'ngda AI yordamchi va Universal ustalar).
- Matnli sahifalar (vakansiya, profil, kompaniya) — avvalgicha 1152 px: juda uzun qator o'qishga noqulay.
- Yangi o'lchamlar: `3xl` (1920 px), `4xl` (2400 px). 1440 px va undan kichik ekranlarda hech narsa o'zgarmadi.
## 2026-11-12 · "Tez va qulay e'lon — AI yordamchi bilan" (ish izlovchi) (`claude/post-ai-chat`)

### Mahsulot
- Ega: "kuryerlikdan ish qidirmoqchiman desa, e'lon uchun kerakli narsalarni AI o'zi so'rasin". E'lon berish (va
  o'zgartirish) sahifasining 1-qadamida suhbat: foydalanuvchi bir gap yozadi → yordamchi yetishmayotganlarini **birma-bir**
  so'raydi: kasb (bir nechta mos kelsa — "Aniqrog'i qaysi biri?" tugmalari: piyoda, moto, ekspress kuryer…), viloyat, tuman
  (yoki "Butun viloyat"), tajriba, grafik (yoki "Farqi yo'q"), maosh (yoki "Kelishiladi"), ism va telefon (faqat noma'lum
  bo'lsa), o'zi haqida (yoki "Javoblarimdan tuzib ber" — faqat aytilgan faktlardan). Har javobni tugma yoki matn bilan
  berish mumkin ("Toshkent, Chilonzor", "3 yil", "6 mln"); tushunilmasa — savol qayta beriladi.
- Birinchi gapdan tushunilganlar qayta so'ralmaydi ("Samarqandda oshpaz, 3 yil tajriba" → faqat tuman va qolganlari).
- Oxirida qisqa xulosa va "Tekshirish va joylash" — qoralama to'ldiriladi, tekshirish sahifasi ochiladi; hech narsa o'zi
  joylanmaydi. AI kaliti ishlamasa ham suhbat to'liq ishlaydi (lug'at va ma'lumotnoma); AI bo'lsa — uzun birinchi gapdan ism
  va "o'zim haqimda" ham olinadi (faqat matndagi faktlar).
- "kuryerlikdan" kabi qo'shma qo'shimchali so'z endi "kuryer" deb tushuniladi (avval "Kuryerlik xizmati dispetcheri" ga
  tushardi) — bu AI qidiruvni ham tuzatadi.

### Xavfsizlik
- Har bir javob taqiqlangan mazmunga tekshiriladi (e'longa ham, AI'ga ham bormaydi); yangi qoida: "giyohvand … sotaman /
  tarqataman / yetkazaman" (lotin va kirill). Soatlik limit: kirgan foydalanuvchi 120, mehmon 60 xabar.

## 2026-11-12 · AI yordamchi namuna e'lonlarni ko'rsatadi; "… kerak" statistika emas, qidiruv (`claude/ai-demo-samples`)

### Mahsulot
- Ega: "Namuna e'lonlarda Avtoinstruktor bor, AI esa 0 ta deydi". Endi haqiqiy vakansiya topilmasa (ish qidirishda, kasb
  tushunilganda) AI javobi ostida **shu kasb bo'yicha namuna e'lonlar** chiqadi (bo'lmasa shu sohadagilar) — "Namuna e'lonlar —
  haqiqiy emas" sarlavhasi, "Namuna" belgisi, ariza tugmasi yo'q; javob matni ham buni ochiq aytadi. Namunalar natijalar soniga
  va statistikaga **kirmaydi**; statistika javobida alohida qator: "Namuna e'lonlar: 1 ta — haqiqiy emas".
- "Maosh va talab" savolidan keyin "avto instruktor kerak" kabi xabar statistikaning davomi deb olinardi (0 ta deb javob). Endi
  "kerak", "bormi", "izlayapman", "нужен", "ищу", "need" kabi so'zli xabar — yangi qidiruv.
- AI modeli ham biladi: namunalar haqiqiy ish emas, sanalmaydi, ularga ariza tavsiya qilinmaydi.

### Kuzatuv
- AI chaqiruvi xato bersa (javob "oddiy rejim"da chiqadi) — sababi Vercel jurnalida ham yoziladi (`[ai] … failed …`; kalit va
  foydalanuvchi matni yozilmaydi). Admin bosh sahifasidagi "AI holati" kartasida ham ko'rinadi.

## 2026-11-12 · Yaqin atrofdagi ishlar xaritasi (Yandex) va AI: bozor statistikasi, karyera (`claude/jobs-map`)

### Mahsulot
- **`/jobs/xarita` — yaqin atrofdagi ishlar Yandex xaritasida.** Hudud va tuman tanlanadi yoki "Mening joylashuvim" bosiladi
  (koordinata serverga yuborilmaydi: brauzer eng yaqin tumanni topadi, faqat tuman saqlanadi). Xaritada ko'k belgilar — haqiqiy
  e'lonlar (aniq manzil bo'lsa — o'sha nuqta, bo'lmasa — tuman markazi, ro'yxatda "taxminan" deb yoziladi), kulrang — namuna.
  Ostida raqamlangan ro'yxat (masofa bilan), "Yandex Xaritada ochish". Kirish: bosh sahifada "Xaritada ko'rish", "Yaqin atrofda"
  bo'limi, sayt pastki qismi.
- **AI yordamchi — bozor statistikasi:** "oshpaz maoshi qancha?" → bazadagi faol vakansiyalar, ish izlovchilar soni va oylik maosh
  oralig'i kartasi (kamida 3 ta e'lon bo'lsa; aks holda halol "e'lonlar kam"). AI ulangan bo'lsa — `market_stats` asbobi.
- **Maslahat AI'siz ham ishlaydi:** rezyume, suhbatga tayyorgarlik, karyera rejasi, vakansiya matni, suhbat savollari — bosqichma-
  bosqich yo'riqnoma ("AI ulanmagan" degan boshi berk javob o'rniga). Yangi tez tugma "Maosh va talab".

### Xavfsizlik
- CSP `frame-src`: faqat o'z sayt va Yandex xarita vidjeti (`yandex.ru`, `yandex.uz`, `yandex.com`); test bilan qotirilgan.

## 2026-11-12 · Namuna vakansiyalar — barcha sohalar bo'yicha (`claude/demo-vacancies`)

### Mahsulot
- **Har sohada 4 tadan namuna vakansiya** (38 soha, 152 ta): haqiqiy e'lon yo'q joyda — bosh sahifa, `/jobs` va qidiruvning bo'sh
  holatida — "Namuna" belgisi bilan alohida blokda. `/jobs/namuna` — hammasi; har namuna sahifasida "haqiqiy ish emas" ogohlantirishi.
- **Bir bosishda olib tashlash:** admin → "Namuna e'lonlar". Qaytarish ham bor.
- Namunalar haqiqiy e'lonlar bilan aralashmaydi: ariza, xabarnoma, statistika, sitemap'ga tushmaydi; kompaniya va telefon yo'q.

### Xavfsizlik (Universal ustalar)
- Usta e'loni, mijoz so'rovi va sharh matni saqlanishidan oldin tekshiriladi: aniq taqiqlangan mazmun (intim xizmat, giyohvand
  moddalar, karta/akkaunt savdosi, soxta hujjat, buzib kirish, ekstremizm) saqlanmaydi; shubhali belgilar (savdo, oldindan
  to'lov, spam …) admin navbatida ogohlantirish bo'lib chiqadi. Admin navbatida har e'lonning rasmlari ko'rinadi.

### Baza
- `0077_demo_vacancies.sql` (alohida jadval) — `supabase/prod/pending.sql` ga qo'shildi. 0076 va 0077: demo/namuna faqat
  birinchi o'rnatishda yaratiladi (fayl qayta qo'yilsa, olib tashlanganlari qaytmaydi).

## 2026-11-12 · "AI yordamchi" bo'limi menyularda; prod baza uchun bitta fayl (`claude/ai-entry-everywhere`)

### Mahsulot
- **"AI yordamchi" endi nomli bo'lim:** kompyuterda chap yon menyuda va yuqori menyuda, telefonda yuqori paneldagi belgi va bosh
  sahifadagi karta, "Kabinetim"da karta. Bosilganda `/ai` — suhbat oynasi (chap panel, so'nggi suhbatlar, jarayon izi).
  Avval sahifa bor edi, lekin unga olib boradigan nomli tugma yo'q edi.
- Bosh sahifada ikki bo'lim kartasi yonma-yon: "AI yordamchi" va "Universal ustalar".

### Baza
- **`supabase/prod/pending.sql`** — prod'da hali yo'q barcha migratsiyalar (0069…0076) bitta faylda: ega SQL Editor'ga bir marta
  qo'yadi. Bitta tranzaksiya, takror ishga tushirish xavfsiz; CI'da prod'ga o'xshash bazada sinaladi.

## 2026-11-12 · Universal ustalar — xizmat ko'rsatuvchi ustalar bozori (`claude/universal-masters`)

### Mahsulot
- **Yangi bo'lim `/ustalar`** (turkuaz, alohida mini-ilova): 12 xizmat kategoriyasi, qidiruv va filtrlar, usta kartalari, e'lon sahifasi.
- **Ustalar e'lon joylaydi** (kategoriya, tavsif, tajriba, hudud, narx, ish vaqti, rasmlar) va **kabinetda boshqaradi**: holatlar,
  ko'rishlar, telefon bosishlar, mijoz so'rovlari, reyting.
- **Mijoz** ustaga qo'ng'iroq qiladi (usta telefonni ochiq ko'rsatishga rozi bo'lsa) yoki so'rov yuboradi; kirgan foydalanuvchi sharh yozadi.
- **Moderatsiya:** yangi va o'zgartirilgan e'lonlar admin tasdig'idan keyin chiqadi; rad etish sababi egasiga ko'rinadi.
- **Demo e'lonlar:** har kategoriyada 4 tadan, "Demo" belgisi bilan, telefonsiz va reytingsiz; admin bir bosishda olib tashlaydi.
- **Kirish:** sayt menyusi, yon menyu, bosh sahifa va "Kabinetim" sahifasida turkuaz "Universal ustalar".
- 0076 hali qo'llanmagan bazada bo'lim "Bo'lim tayyorlanmoqda" deb ochiladi (xato ekrani yo'q); admin sahifasi buni aniq aytadi.
- Usta kartasida bog'lanish usuli: "Qo'ng'iroq qilish mumkin" yoki "Bog'lanish — so'rov orqali" (raqamning o'zi — e'lon sahifasida).

### Baza
- `0076_masters.sql` — **prod'ga egasi qo'llaydi** (`docs/RELEASE_CHECKLIST.md`). Qaytarish: `supabase/rollbacks/0076_masters.down.sql`.

## 2026-11-12 · AI yordamchi — "ChatGPT kabi" ish maydoni (`claude/ai-workspace`)

### Mahsulot
- **/ai sahifasi qayta qurildi:** chapda "Yangi suhbat", bo'limlar va **so'nggi suhbatlar** (qurilmada, 7 kun), profil;
  o'rtada suhbat — ism bilan salomlashuv, **"Bugungi ishlar"** (mos vakansiyalar soni, profil to'liqligi, arizalar — faqat
  bazadan) va **"Sizga mos ishlar"** kartalari; o'ngda karyera, tezkor imkoniyatlar va kunlik maslahat. Telefonda panel pastdan.
- **Jarayon ko'rinib turadi:** har javobda "Tushunildi → Bazadan qidirildi · N ta → Javob: sun'iy intellekt / oddiy rejim".
- AI ulanmagan rejimda "menga mos ish toping" — kasb so'raladi; maslahat savollariga AI yo'qligi halol aytiladi.

## 2026-11-12 · Bozorga tayyorlik: prod tekshiruvi, HTTP yuklama testi, ochiq ro'yxatlar keshi (`claude/market-readiness`)

### Tezlik
- Mehmon bosh sahifasi va vakansiya sahifasi katta bazada 7× tezroq: "Yangi e'lonlar / Yangi ishchilar" va "O'xshash vakansiyalar"
  ro'yxatlari 60 s keshda (foydalanuvchiga bog'liq emas); e'lon joylansa, yopilsa yoki holati o'zgarsa darhol yangilanadi.

### Vositalar
- `npm run prod:check` — prod'ni tashqaridan tekshirish (health, migratsiyalar, sahifalar, Telegram, to'lov, sarlavhalar).
- `npm run load:http` — HTTP yuklama testi (lokal stend / staging), `load/stand-app.sh` — prod kesh bilan stend.

### Hujjatlar
- `docs/STATUS.md` — joriy holat (bitta sahifa); `docs/SCALE.md` §8 — HTTP yuklama testi va sig'im taxmini;
  eski hisobotlar tarixiy deb belgilandi.

## 2026-11-11 · 2.0: ish beruvchi paneli, xush kelibsiz ekrani, cookie, Play Market (`claude/v2-employer-entry-play`)

### Mahsulot
- **Ish beruvchi bosh sahifasi va paneli noldan:** "Qanday xodim kerak?" + bitta AI qidiruv maydoni, 4 ta tez yo'l, katta
  "Vakansiya joylash"; panelda — ko'rsatkichlar, yangi arizalar, nomzodlar, faol vakansiyalar. Plitkalar, fon surati, oynalar
  olib tashlandi.
- **Kirish bitta ekran:** til qatori + ikkita rasmli karta (ish qidiryapman / ishchi qidiryapman) — bir bosishda o'z bosh
  sahifasiga, kirishsiz. Tanishtiruv slaydlari ixtiyoriy.
- **Cookie:** `/cookies` siyosati (4 tilda), bir martalik eslatma, footer havolasi. Maxfiylik siyosati: AI yordamchi va mikrofon.

### Play Market
- Yangi do'kon rasmlari (ikona, feature graphic, 6 skrinshot × uz/ru) 2.0 dizaynda; hujjat yangilandi (Data safety: AI, mikrofon).

## 2026-11-11 · AI HR yordamchi: tabiiy suhbat va ovoz (`claude/ai-hr-assistant`)

### Mahsulot
- **AI yordamchi endi suhbatlashadi:** oldingi xabarlarni hisobga oladi, avval javob beradi, keyin bitta savol so'raydi;
  o'zbek (lotin, kirill), rus va ingliz tilida — foydalanuvchi qaysi tilda yozsa. Sun'iy intellekt ekanini yashirmaydi.
- **Vakansiya va nomzodlar faqat bazadan:** kartalar bazadagi ma'lumotdan chiziladi; model hech narsa o'ylab topa olmaydi.
- **Javob oqim bilan chiqadi**, to'xtatish mumkin; tavsiya savollar; uzun matndan nusxa olish.
- **Ish izlovchi:** rezyume yozishga yordam, suhbatga tayyorgarlik, profilidagi kasb va hudud bo'yicha qidirish.
- **Ish beruvchi:** nomzod qidirish, vakansiya matni, suhbat savollari. Yakuniy qaror — ish beruvchida.
- **Ovoz:** katta mikrofon, aytilgan gapni tekshirib yuborish, javobni o'qib berish (qurilma qo'llasa), istalgan payt to'xtatish.

### Ishonchlilik va xavfsizlik
- AI ishlamasa (xato, limit, 30 soniya) — foydalanuvchi baribir o'z tilida javob va bazadagi natijani oladi.
- API kaliti faqat serverda; suhbat matni va ovoz serverda saqlanmaydi; soatlik limit va kunlik AI byudjeti.
- Tuzatildi: hudud nomi kasb deb tushunilishi ("Samarqandda" → noto'g'ri kasb).

## 2026-11-11 · 2.0: sodda bosh sahifa va "yo'q" demaydigan AI qidiruv (`claude/v2-sodda-qidiruv`)

### Mahsulot
- **Ish izlovchi bosh sahifasi noldan:** bitta savol, bitta qidiruv maydoni, 4 ta tez yo'l, yangi ishlar. Fon surati, nol
  ko'rsatkichlar, plitkalar, bo'limlar va katalog olib tashlandi.
- **AI qidiruv:** aniq so'rov bo'sh chiqsa qidiruvni o'zi kengaytiradi (tuman → viloyat → butun O'zbekiston → shartlarsiz →
  yaqin kasb) va buni ochiq aytadi. Kasb tushunilmasa ham hudud/maosh/grafik bo'yicha qidiradi.
- **Kasb ro'yxatida yo'q so'z** (do'kon/kompaniya nomi, erkin lavozim): e'lon matnlaridan qidiradi va qaysi so'z bo'yicha
  topganini aytadi.
- **Hech narsa bo'lmasa:** halol javob + "Yangisi chiqsa — Telegram'da xabar bering" (yozgan matni tayyor) + "O'zim haqimda
  e'lon berish". Soxta e'lon yoki foiz yo'q.

### Ishonchlilik
- Sahifa to'liq yuklanmasdan "Topish" bosilsa, so'rov `/ai?q=…` sahifasida bajariladi (avval sahifa qayta ochilib qolardi).

### Admin
- "Bosh sahifa" izohlari yangilandi: oynalar faqat ish beruvchi bosh sahifasida; AI o'chirilsa — oddiy matnli qidiruv.

## 2026-11-07 · 0-bosqich: barqarorlashtirish (`claude/phase-0-barqarorlik`)

### Xavfsizlik
- Next.js 16.3.8 → **16.4.5** (kritik advisory'lar: Image Optimization RCE, Server Actions DoS, `use cache` RCE).
  `eslint-config-next` ham 16.4.5. `npm audit --omit=dev` — 0 zaiflik.
- **0074 aloqa maxfiyligi:** qidiruv ro'yxatlari (vakansiya v1/v2/v3, ishchi v1/v2) endi telefon qaytarmaydi — anonim
  ommaviy yig'ish yopildi. Raqam faqat bitta e'lon sahifasida, kirgan va faol foydalanuvchiga, soatiga 40 / sutkasiga 150 ta
  turli e'lon limiti bilan (`contact_reveals`). `telegram_accounts.phone` foydalanuvchi sessiyasidan (barcha admin
  rollaridan ham) o'qilmaydi — faqat server kaliti.
- Vakansiya sahifasida mehmonga raqam o'rniga "Kirish" taklifi.

### Ishonchlilik
- **0075 webhook:** qayta ishlashda xato bo'lsa update yo'qolmaydi — 3 urinishgacha 500 (Telegram qayta yuboradi),
  keyin 200 (navbat to'xtamaydi); xato `telegram_updates.last_error` da.
- **`/api/health`**: ochiq holat (baza ulanishi, reliz). `?deep=1` + `CRON_SECRET` — prod bazada yetishmagan migratsiyalar.
- **Sentry** (faqat server, `SENTRY_DSN` bo'lsa): render/route/action xatolari, webhook va cron. Telefon va e-mail
  yuborishdan oldin yashiriladi, so'rov sarlavhalari yuborilmaydi.

### Mahsulot
- Qidiruv kartasidagi o'z arizasi holati endi holat rangida: "Rad etildi" — qizil (avval yashil "✓" edi).
- Faol vakansiyasiz kompaniyalar sitemap'dan chiqarildi va sahifasi `noindex` (prod'dagi sinov kompaniyalari indeksga tushmaydi).

### CI
- `tsc` rasm importlarini taniydi (`src/types/next-images.d.ts`) — CI typecheck qadami tuzatildi.

### Ega amallari
`docs/RELEASE_CHECKLIST.md`: zaxira → `scripts/prod-migration-check.sql` → 0069–0075 → kod → `/api/health`.
