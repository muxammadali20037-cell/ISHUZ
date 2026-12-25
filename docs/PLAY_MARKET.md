# Google Play'ga chiqarish va Google qidiruvida chiqish

Ilova — PWA (sayt), Google Play'ga **TWA** (Trusted Web Activity) sifatida joylanadi.
Android ilova saytni brauzer panelisiz ochadi. Saytga har bir deploy ilovaga ham darhol tushadi,
shuning uchun Play'ga qayta yuklash faqat ikona, nom yoki paket o'zgarganda kerak bo'ladi.

Tayyor narsalar (shu repoda):

| Nima | Qayerda |
|---|---|
| Manifest, ikonkalar (512, maskable), service worker | `public/manifest.webmanifest`, `public/icons`, `public/sw.js` |
| Digital Asset Links (brauzer panelini yashirish; havolalar ilovada emas, brauzerda ochiladi — `src/lib/asset-links.ts`) | `/.well-known/assetlinks.json` ← Vercel env `ANDROID_SHA256_CERT_FINGERPRINTS` |
| Maxfiylik siyosati (uz/oz/ru/en) | `https://SAYT/privacy` |
| Cookie fayllari siyosati (uz/oz/ru/en) | `https://SAYT/cookies` |
| Foydalanish shartlari va ommaviy oferta (narxlar, to'lovni qaytarish) | `https://SAYT/terms` |
| Hisobni o'chirish sahifasi (Play talabi) | `https://SAYT/account-deletion` |
| Ikona 512×512 (ilovaning o'z belgisi, oq fon) | `docs/play-store/icon-512.png` |
| Feature graphic 1024×500 (2.0 dizayn) | `docs/play-store/feature-graphic-uz.png`, `feature-graphic-ru.png` |
| Telefon skrinshotlari 1080×1920 (6 ta, 2.0 dizayn) | `docs/play-store/screenshots-uz/`, `screenshots-ru/` |

Rasmlarni qayta yasash (dizayn o'zgarganda, lokal stendda): `npx playwright test -c e2e/screens/shots.config.ts e2e/screens/play-store.shots.ts`.

Paket nomi: **`uz.ishtopdim.app`** (`ANDROID_PACKAGE_NAME`). Play'ga birinchi yuklangandan keyin paket nomini **o'zgartirib bo'lmaydi** — agar ilova avval `uz.ishberuvchi.app` bilan yuklangan bo'lsa, `ANDROID_PACKAGE_NAME=uz.ishberuvchi.app` qoldiring.
Brend: **«Ish topdim»**, paket: `uz.ishtopdim.app` (Vercel'da `ANDROID_PACKAGE_NAME`). Ilova nomi va ikonkasini keyin o'zgartirsa bo'ladi, paketni — yo'q.

## 0. Chiqarishdan oldin tekshiruv ro'yxati

- [ ] Brend nomi va paket nomi tanlandi
- [x] O'z domeningiz ulandi (`APP_URL`, `NEXT_PUBLIC_APP_URL` = `https://ishtopdim.uz`, 2026-11-29)
- [ ] Vercel env: `SUPPORT_EMAIL` (majburiy — Play va huquqiy sahifalar uchun), `LEGAL_OPERATOR` (MChJ/YaTT nomi, STIR, manzil — kompaniya ochilgach)
- [ ] `https://SAYT/privacy`, `/cookies`, `/terms`, `/account-deletion` ochiladi va email ko'rinadi
- [ ] Ilova ichida AI yordamchi (matn) ishlaydi; ovozli kiritish TWA (Chrome) ichida ishlaydi — Play tekshiruvchisi uchun «Microphone — only on tap, not stored» izohi tayyor (pastda)
- [x] Tekshiruvchi (Google reviewer) uchun test kirish: Vercel env `STORE_REVIEW_PHONE` va `STORE_REVIEW_CODE` (2026-11-25; pastdagi «Tekshiruvchi uchun test kirish» bo'limi)
- [ ] 12 ta tester Gmail manzili (shaxsiy hisob uchun)

## Ilovada to'lovlar (muhim)

Google Play raqamli xizmatlarni (pullik e'lon, AI qidiruv) ilova ichida faqat **Google Play Billing** orqali sotishga ruxsat beradi.
Payme/Click tugmasi ilovada bo'lsa, ilova rad etilishi yoki o'chirilishi mumkin. Shuning uchun:

- Ilova Play'dan ochilganda sayt buni avtomatik aniqlaydi (TWA `Referer: android-app://…` yoki start URL'dagi `?app=android`)
  va `ib_app=android` cookie qo'yadi.
- Shu cookie bo'lsa: narxlar, chegirma, Payme/Click tugmalari ko'rsatilmaydi, o'rniga «Bu pullik xizmatni ilova ichida xarid qilib bo'lmaydi» yoziladi.
  Server ham ilova ichidan to'lov yaratmaydi (`in_app_unavailable`).
- Saytga yoki Telegram'ga «u yerda to'lang» degan havola **qo'yilmagan** — Google buni ham taqiqlaydi (anti-steering).
- Sayt va Telegram Mini App'da to'lov odatdagidek ishlaydi.
- Play Console'da: **In-app purchases — No**.

---

## 1. Google Play Console hisobi

1. <https://play.google.com/console> → ro'yxatdan o'tish (bir martalik to'lov **25 $**), shaxsni tasdiqlash.
2. **Shaxsiy (personal) hisob** bo'lsa, Google talabi: ilova production'ga chiqishdan oldin **yopiq testda kamida 12 tester 14 kun** ishlatishi kerak.
   Tanishlaringizning Gmail manzillarini yig'ib qo'ying.
   **Tashkilot (organization) hisobi** (D-U-N-S raqami bilan) bu talabdan ozod.

## 2. Android paketini (.aab) yasash — PWABuilder

1. Sayt o'z domenida ishlab turgan bo'lsin: `https://ishtopdim.uz` (2026-11-29 dan ulangan). Ilova shu domenni ochadi — keyin domen o'zgarsa ilovani qayta yig'ish kerak bo'ladi.
2. <https://www.pwabuilder.com> → sayt manzilini kiriting → **Package for stores** → **Android**.
3. Sozlamalar:
   - **Package ID:** `uz.ishtopdim.app`
   - **Start URL:** `/?app=android` (ilova ichida to'lov tugmalarini yashirish uchun)
   - **App name:** `Ish topdim`, **Launcher name:** `Ish topdim`
   - **Theme / navigation color:** `#0b57f0`, **background:** `#f5f7fd` (manifest bilan bir xil — PWABuilder o'zi oladi)
   - **Signing key:** "Create new" (yangi kalit).
   - **Location delegation:** yoqilgan (sayt «Joylashuvimni aniqlash», xarita va «yaqinimda» uchun GPS so'raydi; Data safety'da aniq joylashuv allaqachon bor).
   - **Notification delegation:** yoqilgan. **Google Play billing:** o'chiq (ilova ichida hech narsa sotilmaydi).
4. **Download** → zip ichida `.aab`, `signing.keystore` va `signing-key-info.txt` bo'ladi.
   ⚠️ `signing.keystore` va parolni **xavfsiz joyda saqlang**. Yo'qolsa, ilovani yangilab bo'lmaydi. Uni repoga qo'ymang.

**Holat (2026-11-29):** paket yasaldi (versiya `1.0.0.0`, version code `1`, key alias `ishtopdim`).
Zip egasining kompyuterida, kalit faqat egasida. Keyingi yangilanishda version code'ni oshiring va **shu kalit** bilan imzolang («Use mine»).

**Holat (2026-12-10):** 1.0.0 paketida eski belgi bor (yangi belgi saytga 2026-12-04 da tushgan). Telefondagi ikona
yangilanishi uchun PWABuilder'da qayta yig'ing: version code `2`, version name `1.0.1`, signing key — «Use mine»
(o'sha `signing.keystore`, alias `ishtopdim`) → Play Console → Yopiq test → «Создать выпуск» → yangi `.aab`.
Do'kon sahifasidagi ikona, banner va skrinshotlar — `docs/play-store` (2026-12-10 yangilandi), Play Console → Do'kon sahifasi.

**Holat (2026-12-24):**
- **Production'ga ariza yuborildi** (20:28). Google odatda 7 kungacha ko'rib chiqadi, javob egasining pochtasiga keladi.
  Ariza javoblari: testerlar — hamkasblar, do'stlar, qarindoshlar va sayt/kanal foydalanuvchilari; 12 o'rnatish,
  11 faol qurilma; kutilgan o'rnatish (1-yil) — 0–10 000.
- **1.0.1 (version code 2) yig'ildi** — yangi belgi, PWABuilder, «Use mine» (o'sha kalit, alias `ishtopdim`).
  Bu kalit PKCS12: **Key password = Key store password** (`signing-key-info.txt` dagi «Key store password»).
  Boshqa «key password» kiritilsa, imzolashda «Wrong password?» xatosi chiqadi.
  Paket: egasining kompyuterida `Yuklanmalar\Ish topdim - Google Play package yangi\Ish topdim.aab`.
- Yopiq test (Alpha) → 1.0.1 relizi saqlandi va tekshiruvga yuborildi. Production tasdiqlangach, **shu 1.0.1** ni
  production'ga chiqaring (Production → Создать выпуск → «Добавить из библиотеки» → 2 (1.0.1)).
- Keyingi yangilanishda: version code `3`, signing key «Use mine», ikki parol bir xil.

## 3. Play Console'da ilova yaratish

**Create app** → nom: `Ish topdim` → til: o'zbek → App (not game) → Free.

### Do'kon sahifasi (Main store listing) — ASO, 2026-12-25

Play do'kon sahifasida **o'zbek tili yo'q** (qo'llab-quvvatlanadigan tillar ro'yxatida `uz` mavjud emas). Shuning uchun
asosiy til **ru-RU** sahifasiga o'zbekcha (lotin + kirill) va ruscha matn birga yoziladi — Google qidiruvi matnni tilidan
qat'i nazar indekslaydi, o'zbekcha telefonli foydalanuvchilar ham asosiy (ru-RU) sahifani ko'radi. Ingliz tilidagi
telefonlar uchun alohida **en-US** tarjima.

Kalit so'zlar saytdagi haqiqiy qidiruvlardan olindi (`search_logs`, `master_search_logs`, 60 kun): kunlik ish, haydovchi,
sotuvchi, oshpaz, qo'riqchi, talabalar uchun ish, call-markaz operatori; xizmatlar — santexnik, konditsioner tozalash,
repetitor, to'yga osh damlash. Rus tilida yozadiganlar ko'pincha lotinda yozadi («podrabotka na den», «vse professii»).

Qoidalar (Google Play Metadata policy): bir so'zni ketma-ket takrorlamang, «№1», «eng yaxshi», «mashhur» kabi reyting
so'zlarini yozmang, qisqa tavsifni to'liq tavsifda takrorlamang. Sarlavha — 30, qisqa tavsif — 80, to'liq — 4000 belgi.

**ru-RU (asosiy)**

- **Nom (29/30):** `Ish topdim: vakansiya va usta`
- **Qisqa tavsif (79/80):** `Ish, vakansiya va usta topish. Работа и услуги по всему Узбекистану — бесплатно`
- **To'liq tavsif (2295/4000):**

```
Ish topdim — O'zbekistonda ish, vakansiya, ishchi va usta topish uchun bepul ilova. Nima kerakligini bitta gap bilan yozing yoki ovoz bilan ayting: sun'iy intellekt (AI) mos e'lonlarni darhol topib beradi.

ISH QIDIRAYOTGANLAR UCHUN
• Barcha viloyatlarda ish: Toshkent, Samarqand, Farg'ona, Andijon, Namangan, Buxoro va boshqa shaharlar.
• Kunlik ish, yarim kunlik ish, talabalar uchun ish va doimiy ish.
• Mashhur kasblar: haydovchi, sotuvchi, kassir, oshpaz, ofitsiant, qo'riqchi, call-markaz operatori, yuklovchi, quruvchi, payvandchi, elektrik, hamshira, o'qituvchi, buxgalter.
• Mos ish topilmasa — «Xabar olish» tugmasini bosing, yangi vakansiya chiqishi bilan xabar beramiz.
• Ish beruvchiga bir bosishda qo'ng'iroq qiling yoki yozing.

ISH BERUVCHILAR UCHUN
• Ishchi kerakmi? Vakansiyani bepul joylang: bir necha savolga javob bering, e'lonni AI o'zi tayyorlaydi.
• Xodim, sotuvchi, haydovchi yoki kunlik ishchini tez toping.

USTA VA XIZMATLAR
• 16 bo'lim va 250 dan ortiq xizmat: santexnik, elektrik, konditsioner tozalash, uy ta'miri, mebel yig'ish, repetitor, to'yga osh damlash va boshqalar.
• Muammoni o'z so'zingiz bilan yozing («kranimdan suv oqyapti») — ilova kerakli ustani topadi.
• Usta yoki xizmat ko'rsatuvchimisiz? Xizmatingizni joylang va mijoz toping.

QULAY VA XAVFSIZ
• Telefon raqam (SMS), Telegram yoki Google orqali kirish.
• Telefon raqamingiz faqat siz ruxsat berganda ko'rinadi.
• O'zbek (lotin va kirill), rus va ingliz tillarida.

Иш топдим — Ўзбекистонда иш, вакансия ва уста топиш учун бепул илова. Иш ёки ишчи керак бўлса, бир гап билан ёзинг.

РАБОТА И ВАКАНСИИ В УЗБЕКИСТАНЕ
Ish topdim — бесплатное приложение для поиска работы, вакансий, сотрудников и мастеров. Напишите одной фразой или скажите голосом, что нужно, — ИИ сразу подберёт подходящие объявления.
• Работа в Ташкенте и во всех регионах: подработка на день, частичная занятость, работа для студентов, постоянная работа.
• Водитель, продавец, кассир, повар, официант, охранник, оператор call-центра, грузчик, строитель, сварщик.
• Работодателям: разместите вакансию бесплатно — объявление составит ИИ.
• Мастера и услуги: сантехник, электрик, чистка кондиционера, ремонт, репетитор и другие.
• Уведомим, когда появится подходящая вакансия.
• Ваш номер телефона виден только с вашего разрешения.
```

**en-US (tarjima)**

- **Nom (30/30):** `Ish topdim: jobs in Uzbekistan`
- **Qisqa tavsif (77/80):** `Find jobs, workers and local services in Uzbekistan. Post a vacancy for free.`
- **To'liq tavsif (1070/4000):**

```
Ish topdim is a free app to find jobs, vacancies, workers and local service providers in Uzbekistan. Describe what you need in one sentence or by voice, and the AI assistant shows matching listings right away.

FOR JOB SEEKERS
• Jobs in Tashkent and every region: daily work, part-time, student jobs and full-time positions.
• Driver, sales assistant, cashier, cook, waiter, security guard, call-center operator, loader, builder, welder, nurse, teacher, accountant.
• No match yet? Tap "Notify me" and we will tell you when a new vacancy appears.

FOR EMPLOYERS
• Post a vacancy for free. Answer a few questions and the AI writes the listing for you.

SERVICES
• 16 sections and 250+ services: plumber, electrician, AC cleaning, home repair, furniture assembly, tutors, wedding plov and more.
• Describe the problem in your own words and the app finds the right specialist.

SAFE AND SIMPLE
• Sign in with your phone number (SMS), Telegram or Google.
• Your phone number is shown only with your permission.
• Available in Uzbek (Latin and Cyrillic), Russian and English.
```

Qidiruvdagi o'rin matndan tashqari o'rnatishlar soni, baholar (yulduzcha va sharhlar) va ilovani o'chirmay ishlatishga
ham bog'liq. «ish» kabi bitta umumiy so'zda katta ilovalar bilan raqobat bor, shuning uchun avval aniqroq qidiruvlarda
(«kunlik ish», «vakansiya», «ishchi kerak», «santexnik») ko'tariladi.

**Grafika:** ikona `docs/play-store/icon-512.png`, feature graphic `feature-graphic-uz.png` (ruscha tarjimaga — `-ru`),
telefon skrinshotlari `screenshots-uz/01…06.jpg` (ruscha tarjimaga — `screenshots-ru`).

**Kategoriya:** Business (Biznes). **Email:** aloqa manzilingiz. **Sayt:** `https://SAYT`.

### App content (Ilova tarkibi) bo'limi

| Savol | Javob |
|---|---|
| Privacy policy | `https://SAYT/privacy` |
| In-app purchases | Yo'q (ilova ichida hech narsa sotilmaydi — yuqoridagi «Ilovada to'lovlar» bo'limi) |
| Ads (reklama bormi) | Yo'q |
| App access (kirish uchun login kerakmi) | Ha, ba'zi funksiyalar uchun. «Tekshiruvchi uchun test kirish» bo'limidagi raqam va kodni yozing (Telegram kerak emas) |
| Content rating | So'rovnoma: zo'ravonlik/qimor yo'q; **foydalanuvchilar o'zaro yozishadi (chat) — Ha**; foydalanuvchi joylashuvi (hudud/tuman) ulashiladi — Ha |
| Target audience | 16–17 va 18+ (maxfiylik siyosatidagi yosh chegarasi — 16). 13 yoshgacha **belgilamang** — bolalar uchun qo'shimcha talablar boshlanadi |
| News app | Yo'q |
| Government app | Yo'q |
| Financial features | Yo'q (Payme/Click faqat xizmat uchun to'lov) |
| Data deletion | Ha, foydalanuvchi hisobni o'chira oladi. Havola: `https://SAYT/account-deletion` |

**Data safety** (Ma'lumotlar xavfsizligi):

| Ma'lumot turi | Yig'iladi | Maqsad | Majburiymi |
|---|---|---|---|
| Ism, telefon raqami, email (ixtiyoriy) | Ha | Hisob, aloqa | Telefon — ha |
| Taxminiy joylashuv (viloyat/tuman, foydalanuvchi o'zi tanlaydi) | Ha | Ilova funksiyasi (mos ishlar) | Ha |
| Aniq joylashuv (GPS, faqat «Joylashuvimni aniqlash» bosilganda) | Ha | Ilova funksiyasi (masofa) | Yo'q |
| Shaxsiy ma'lumot: tug'ilgan sana, jins, ish tarixi, ta'lim (rezyume) | Ha | Ilova funksiyasi | Qisman |
| Xabarlar (chat) | Ha | Ilova funksiyasi | Yo'q |
| Rasmlar va fayllar (portfolio, logotip) | Ha | Ilova funksiyasi | Yo'q |
| Xarid tarixi (xizmat to'lovlari) | Ha | Ilova funksiyasi | Yo'q |
| Ilova faoliyati (qidiruv so'rovlari, AI qidiruv matnlari) | Ha | Ilova funksiyasi, analitika | Ha |
| AI yordamchi suhbati (yozilgan/aytilgan matn) | Ha — ishlov berish uchun AI xizmatiga uzatiladi, serverda **saqlanmaydi** | Ilova funksiyasi | Yo'q |
| Ovoz yozuvi (mikrofon) | **Yo'q** — ovozni matnga brauzer aylantiradi, audio serverga yuborilmaydi | — | — |

- Ma'lumotlar uchinchi shaxslarga **sotilmaydi** va **berilmaydi**. Xizmat ko'rsatuvchilar (xosting, Telegram, to'lov tizimlari) Google qoidasiga ko'ra "sharing" hisoblanmaydi.
- Uzatishda shifrlanadi (HTTPS) — **Ha**.
- **Mikrofon (RECORD_AUDIO):** TWA'da ruxsat Chrome orqali so'raladi; ilova manifestida alohida ruxsat yo'q. Tekshiruvchi so'rasa: «Ovozli qidiruv — faqat foydalanuvchi mikrofon tugmasini bosganda, brauzerning nutqni tanish xizmati; audio bizning serverga yuborilmaydi va saqlanmaydi» (maxfiylik siyosatida yozilgan).
- Foydalanuvchi ma'lumotlarini o'chirishni so'rashi mumkin — **Ha**.

### Tekshiruvchi uchun test kirish (Google Play va App Store)

Saytga kirish Telegram orqali bo'ladi, do'kon tekshiruvchisida esa Telegram yo'q. Shuning uchun alohida demo hisob bor:

1. Vercel → Settings → Environment Variables (Production):
   - `STORE_REVIEW_PHONE` — tekshiruvchi yozadigan raqam, masalan `+998 99 000 00 00`. **O'zingizning raqamingiz bo'lmasin**
     (egasining raqami `SUPER_ADMIN_PHONES` da bo'lsa, funksiya o'chiq qoladi).
   - `STORE_REVIEW_CODE` — 6 xonali doimiy kod (tasodifiy tanlang; boshqa joyda ishlatmang). **Sensitive** qilib saqlang.
   - Redeploy.
2. Play Console → App content → **App access** → «All or some functionality is restricted» → Add instructions:
   - Name: `Demo account`
   - Username / phone: `+998 99 000 00 00` (siz tanlagan raqam)
   - Password / code: `STORE_REVIEW_CODE` dagi kod
   - Izoh (inglizcha): `Open the app → "Sign in" → "Phone number" → enter the number → "Send code" → enter the 6-digit code. No SMS or Telegram is needed for this demo account.`
3. Bu kod faqat bitta alohida demo hisobga («App Review», texnik id) kiritadi — boshqa hech kimning hisobiga kirib bo'lmaydi.
   Noto'g'ri urinishlar oddiy kod kabi cheklanadi, har kirish xavfsizlik jurnaliga yoziladi.
4. Demo hisob joylagan e'lonlar Telegram kanalga chiqmaydi. Saytda esa oddiy e'lon kabi ko'rinadi — tekshiruvdan keyin
   admin paneldan yopib qo'ying. Ilova chiqqandan keyin kodni almashtirsa bo'ladi (yangi kodni konsolga ham yozing).

### AI natijasiga shikoyat (Google Play «AI-Generated Content» talabi)

AI yaratgan e'lon rasmi va AI yozgan «O'zim haqimda» matni ostida «AI natijasi haqida xabar berish» tugmasi bor.
Shikoyat admin → Shikoyatlar navbatiga «AI natijasi» turi bilan tushadi. Play Console so'rasa: «Users can report AI-generated
images and texts in the app; reports go to our moderation queue».

## 4. Yuklash va test

1. **Testing → Closed testing** → yangi track → `.aab` ni yuklang → testerlar ro'yxati (Gmail) → Review'ga yuboring.
2. **Setup → App signing** → **App signing key certificate** dagi **SHA-256** ni nusxalang.
   **Upload key certificate** dagi SHA-256 ni ham oling (u `signing-key-info.txt` dagi bilan bir xil — faylni hech kimga yubormang, unda parol bor).
3. Vercel → Settings → Environment Variables:
   `ANDROID_SHA256_CERT_FINGERPRINTS` = `AA:BB:...,CC:DD:...` (ikkalasi, vergul bilan).
   Paket nomi boshqa bo'lsa — `ANDROID_PACKAGE_NAME`. Keyin **Redeploy** qiling.
4. Tekshiring: `https://SAYT/.well-known/assetlinks.json` — ichida paket nomi va barmoq izlari bo'lishi kerak.
   Shunda ilovada yuqoridagi brauzer paneli ko'rinmaydi.
5. Shaxsiy hisobda 12 tester 14 kun ishlatgach: **Production → Apply for production access** → tasdiqlangach, production'ga chiqaring.
   Google tekshiruvi odatda bir necha kundan bir haftagacha davom etadi.

---

## 5. Google qidiruvida chiqish («ish», «Toshkentda ish», «vakansiya»)

Kodda tayyor:

- Har bir sahifada sarlavha va tavsif odamlar yozadigan shaklda (masalan «Toshkentda ish — yangi vakansiyalar»), o'zbekcha va ruscha versiyalar (`hreflang`, `?lang=ru`).
- Ommabop so'rovlar uchun sahifalar (2026-12-05): `/kunlik-ish`, `/tajribasiz-ish`, `/masofaviy-ish`, `/yarim-kunlik-ish` va
  `/maslahatlar` (6 ta maqola). Chiqarilgach: Search Console → **Sitemaps** → `sitemap.xml` ni qayta yuboring va
  **URL Inspection** da shu sahifalarni bittadan kiritib **Request indexing** ni bosing. Natija odatda 1–4 haftada ko'rinadi.
- Har bir vakansiya Google Jobs formatida (JobPosting). Google'dagi «ish» qidiruvida alohida vakansiyalar blokiga tushishi mumkin.
- `sitemap.xml`: barcha faol vakansiyalar, kompaniyalar, hudud va kasb sahifalari. `robots.txt`: shaxsiy sahifalar yopiq.
- Bosh sahifada hudud va kasb bo'yicha havolalar, sayt nomi va qidiruv (Organization/WebSite JSON-LD).

Sizning qadamlaringiz:

**Holat (2026-11-30):** 1–4 bajarildi. Google Search Console (`https://ishtopdim.uz/`, URL prefix, egasining Google hisobi) tasdiqlandi, `sitemap.xml` yuborildi.
Yandex Webmaster tasdiqlandi (egasi — Ibroximjonov Muxammadali). Yandex'ning Sitemap vositasi vaqtincha «faqat o'qish» rejimida edi —
`robots.txt` dagi `Sitemap:` qatori orqali o'zi topadi; vosita ishlaganda `sitemap.xml` ni qo'lda ham qo'shing.
Meta-teglar Vercel env'da (`GOOGLE_SITE_VERIFICATION`, `YANDEX_VERIFICATION`) — o'chirmang, aks holda tasdiq bekor bo'ladi.

1. **Google Search Console** — <https://search.google.com/search-console> → Add property → **URL prefix** → `https://SAYT` → **HTML tag** usuli.
   `content="..."` ichidagi kodni Vercel env **`GOOGLE_SITE_VERIFICATION`** ga yozing → Redeploy → **Verify**.
2. Search Console → **Sitemaps** → `sitemap.xml` → Submit.
3. **Yandex Webmaster** (O'zbekistonda ham ishlatiladi) — <https://webmaster.yandex.com> → sayt qo'shish → meta-teg kodi → **`YANDEX_VERIFICATION`** → Redeploy → tasdiqlash → sitemap qo'shish.
4. Vercel env **`SUPPORT_EMAIL`** — maxfiylik sahifasidagi aloqa manzili (Play ham so'raydi).
5. O'z domeningiz bo'lsin (`.uz` yoki `.com`). `vercel.app` domen Google'da sekinroq ko'tariladi. Domen ulangach, `APP_URL` va `NEXT_PUBLIC_APP_URL` ni yangi domenga o'zgartiring.

### Yangi vakansiyani darhol bildirish (2026-12-01)

Kod: `src/features/search-ping` — yangi tasdiqlangan va yopilgan vakansiya manzillari fon tick'ida darhol, yopilganlar
kuniga bir marta ham (`/api/cron/search-ping`, `vercel.json`) yuboriladi. Lokal stend va CI'da hech qachon yubormaydi.

- **IndexNow (Yandex, Bing):** Vercel env `INDEXNOW_KEY` (ommaviy, 2026-12-01 qo'yilgan); kalit fayli —
  `https://ishtopdim.uz/indexnow-key.txt`.
- **Google Indexing API** (faqat vakansiya sahifalari uchun ruxsat etilgan) — **kalitsiz** (2026-12-01, Claude sozladi).
  Maxfiy JSON kalit yaratilmaydi va hech qayerda saqlanmaydi. Vercel har funksiya chaqiruviga o'z OIDC tokenini beradi,
  Google uni Workload Identity Federation orqali tekshiradi va `search-ping` hisobi nomidan 10 daqiqalik token beradi:
  1. Google Cloud, loyiha `ish-topdim` (raqami `1050081624340`): **Web Search Indexing API**, **IAM Service Account
     Credentials API**, **Security Token Service API** yoqilgan.
  2. Xizmat hisobi `search-ping@ish-topdim.iam.gserviceaccount.com` (rolsiz). Search Console'da u **Owner**.
  3. **IAM & Admin → Workload Identity Federation** → havza `vercel`, OIDC provayder `vercel`:
     - issuer `https://oidc.vercel.com/ali-c56b`, allowed audience `https://vercel.com/ali-c56b`;
     - `google.subject = assertion.sub`;
     - shart: `assertion.sub == 'owner:ali-c56b:project:ishuz:environment:production'` (faqat prod).
  4. Havza → **Grant access** → service account impersonation → `search-ping`, subject
     `owner:ali-c56b:project:ishuz:environment:production` (Workload Identity User).
  5. Vercel env (Production, maxfiy emas): `GOOGLE_WIF_AUDIENCE` =
     `//iam.googleapis.com/projects/1050081624340/locations/global/workloadIdentityPools/vercel/providers/vercel`,
     `GOOGLE_INDEXING_SA_EMAIL` = `search-ping@ish-topdim.iam.gserviceaccount.com`.
  6. Xato bo'lsa — log `[search-ping] google sts …`. Unda Google javobi va tokenning faqat `iss` maydoni bo'ladi. Vercel
     OIDC «Global» rejimida bo'lsa, issuer `https://oidc.vercel.com` bo'ladi va 3-banddagi provayder issuer'i shunga
     almashtiriladi. Eski usul (`GOOGLE_INDEXING_SA_JSON` kaliti) kodda zaxira sifatida qolgan, lekin ishlatilmaydi.
  Kunlik kvota 200 — kod 180 dan oshirmaydi.

**Ochiq gap:** «ish» kabi bitta umumiy so'z bo'yicha birinchi sahifaga chiqishni hech kim kafolatlay olmaydi. Bu so'z bo'yicha katta va eski saytlar raqobatlashadi.
Tezroq natija beradiganlari:

- aniq qidiruvlar: «Toshkentda ish», «kassir ishi», «haydovchi vakansiya» — bular uchun sahifalar tayyor;
- vakansiyalar soni va yangiligi — Google Jobs ko'proq faol e'lonlarni ko'rsatadi;
- boshqa saytlar va Telegram kanallaridan saytga havolalar;
- Play Market sahifasi — u ham Google'da alohida natija bo'lib chiqadi.

Indekslash odatda 1–4 hafta oladi. Search Console'dagi «Performance» bo'limida qaysi so'zlar bo'yicha chiqayotganingiz ko'rinadi.
