# Tezlik va qotishlar — reproduksiya, o'lchov, avval/keyin

Sana: 2026-10-12. Bu fayl C7 (qotish va javobsiz qolish) bo'yicha **o'lchangan** natijalarni saqlaydi. Har band uchun:
ekran → amal → muhit → dalil → avval → keyin. Reproduksiya qilinmagan muammo "tuzatildi" deb yozilmaydi.

## Sinov muhiti

- Lokal izolyatsiyalangan stend (`bash e2e/stack/up.sh`): production build, PostgREST, Auth/Storage emulyatori.
- Brauzer: Chromium (Playwright 1.56.1), oyna 390×844.
- **CPU 4× sekinlashtirilgan** (CDP `Emulation.setCPUThrottlingRate`) — o'rta Android telefoniga yaqin.
- Bu **laboratoriya** natijasi. Real qurilmadagi field ko'rsatkichlar (p75 LCP/INP/CLS) emas.
- Takrorlash: `npx playwright test -c e2e e2e/specs/responsiveness.spec.ts`. Natijalar `e2e/.stack/responsiveness/*.json` ga yoziladi.
- Boshqa build'ga qarshi o'lchash (masalan, eski commit): `E2E_BASE_URL=http://localhost:3301 npx playwright test …`.

## Natijalar

| # | Ekran va amal | Turi (C7) | Dalil | Avval | Keyin | Holat |
|---|---|---|---|---|---|---|
| Q1 | Har qanday sahifa o'tishi (bosh → qidiruv → "Ish e'lonlari") | UI: o'tish animatsiyasi bosishni bloklaydi | `document.startViewTransition` davomiyligi; URL almashgach yangi havola qachon bosiladi | View Transition **538 / 478 ms**; yangi sahifa **359 / 484 ms** bosishni qabul qilmaydi | View Transition **yo'q**; 302 / 147 ms — bu Playwright'ning element barqarorligini kutishi, bloklash emas | ✅ tuzatildi |
| Q2 | Qidiruv natijalari ro'yxati | UI: animatsiya natijani kechiktiradi | Barcha `.pop-list` animatsiyalari tugash vaqti | **420 ms** (sakrovchi, ketma-ket kechikish 560 ms gacha) | **1 ms** (150 ms yumshoq paydo bo'lish, ketma-ketliksiz) | ✅ |
| Q3 | E'lon formasi → kasb qidiruvi: "bux" yozib, javob kelmasdan "b" ga qisqartirish | Network: bekor qilingan so'rov holatni tozalamaydi | 2.5 s dan keyin `svg.animate-spin` soni | **1** — aylanuvchi belgi abadiy qoladi | **0**; eski so'rov `AbortController` bilan bekor, javob tartib raqami bilan tekshiriladi | ✅ |
| Q4 | Ishchi e'loni → "E'lonni joylash", tarmoq uzilgan | Network: server action istisnosi | Sahifada nima ko'rinadi, tugma holati | Butun sahifa **"Nimadir xato ketdi"**, forma va tugma yo'qoladi | Forma joyida, **"Internet aloqasi uzildi… javoblaringiz saqlandi — yana bosing"**, tugma ishlaydi; internet qaytgach o'sha tugma bilan **bitta** e'lon | ✅ |
| Q5 | Javob kelmasa (server osilib qolsa) | Network: cheksiz kutish | unit: `callAction` 30 s dan keyin `timeout` | Chegara yo'q — tugma abadiy "kutilmoqda" | 30 s → "Javob kechikdi… yana bosing, ikki marta joylanmaydi" (vakansiya `clientRef`, ishchi — upsert) | ✅ |
| Q6 | 20 marta bosh ↔ qidiruv o'tish | Listener/DOM sizib chiqishi | CDP `JSEventListeners`, `Nodes` (1-, 10-, 20-aylana) | 393 → 395; 1230 → 1283 | 395 → 395; 1381 → 1381 | ✅ sizib chiqish **yo'q** (avval ham yo'q edi) |
| Q7 | E'lon formasi: kasb yozish, "Tanlash", "Davom etish" | Main thread | Event Timing (faqat `interactionId > 0`), 3 run | ovozli build: harf maks 40–64 ms; bosish maks 96–120 ms | harf maks 56–72 ms; bosish maks 88–144 ms (bir run 216 ms) | ➖ farq **yo'q**; eng sekini — "Davom etish" (keyingi qadamni chizish, klik ishlovi 47–67 ms). 200 ms maqsad ichida |

| Q8 | Kirgan foydalanuvchi: bosh sahifa → `/search` | Network: ochiq qolgan prefetch (ulanish band) | Log-proksi: server javobi tugash vaqti; brauzerdagi tugamagan so'rovlar; 20 marta takrorlash | Server 24–29 ms da javob bergan, brauzerda 2 ta `?q=` prefetch **15 s+ ochiq**; 1–2-urinishda takrorlanadi | `prefetch={false}` (yo'naltiriladigan namunaviy havolalar) — **0/20** | ✅ (C8.2) |

Ovoz olib tashlanishi (6493eb6) **bosish kechikishini sezilarli o'zgartirmadi** (Q7). U mahsulot talabi sifatida bajarildi, tezlik
yaxshilanishi deb hisoblanmaydi.

## Tuzatishlar (fayllar)

- **Q1:** `src/app/template.tsx` o'chirildi (sahifa darajasidagi `<ViewTransition>`); qidiruv qadamlaridagi `<ViewTransition>`
  (`src/app/search/page.tsx`); barcha `transitionTypes`; `globals.css` dagi view-transition kadrlar. Bosilganini yuqoridagi
  ingichka chiziq (`NavProgress`) darhol ko'rsatadi — u bosishni bloklamaydi (`pointer-events: none`).
- **Q2:** `.pop-list` — 150 ms opacity, kechikishsiz; forma qadamlari 150 ms; `.press` — 120 ms, sakrashsiz.
- **Q3:** `src/features/professions/components/profession-picker.tsx` — `AbortController` + `searchSeq`.
- **Q4/Q5:** `src/lib/action-call.ts` (`callAction`: istisno → `network`/`offline`, 30 s → `timeout`) + 4 unit test;
  `worker-post.tsx`, `vacancy-post.tsx`; xato matnlari 4 tilda (`easy.errors.offline|network|timeout`).

## Qolganlar (o'lchanmagan yoki keyingi ekranlar bosqichida)

- ~~`callAction` hozircha faqat ikki e'lon formasida~~ → C8.10 da barcha mijoz server amallari (98 chaqiruv) o'tkazildi.
- 429/503: server action javobi xato bo'lsa, natija `network` bo'ladi (Q4 bilan bir xil yo'l). Alohida test — NOT_RUN.
- Telegram ichidagi klaviatura va safe area (qabul #30) — haqiqiy qurilma kerak, NOT_RUN.
- Real qurilmadagi field web-vitals — NOT_RUN (Vercel Speed Insights ulanishi kerak).

## D1 · Qadamdan qadamga o'tish (2026-10-12)

Foydalanuvchi: "qaysidir bosqichni bosganda sekin o'tyapti". O'lchov: `node e2e/perf/steps.mjs 3` (lab, field EMAS).

**Sharoit:**
- 390×844, CPU 4× sekin, 1,6 Mbit/s;
- brauzer↔server RTT 150 ms ("Slow 4G") yoki 400 ms (O'zbekistondan uzoq server, kuchsiz tarmoq) — `STEPS_RTT_MS`;
- har bir Supabase so'roviga +60 ms (shlyuz `E2E_DB_LATENCY_MS=60`, Vercel→Supabase masofasi taxmini).

**Ko'rsatkichlar** (mediana, 3 o'tish). Vaqt sahifaning o'zida o'lchanadi — haqiqiy `click` hodisasidan:
- **javob** — ekranda birinchi o'zgarish (kerakli qadam yoki kutish belgisi);
- **tayyor** — kerakli qadam ko'rindi.

| Qadam | Oldin (1a0a556) javob / tayyor, RTT 400 | Keyin javob / tayyor, RTT 400 | Keyin, RTT 150 | Server so'rovi (oldin → keyin) |
|---|---|---|---|---|
| Bosh sahifa → kasb qadami | 719 / 752 ms | **152** / 788 ms | 156 / 509 ms | 2 → 2 |
| Kasb → viloyat | 551 / 572 ms | **129 / 134 ms** | 115 / 120 ms | 1 → **0** |
| Viloyat → tuman | 526 / 536 ms | **74 / 84 ms** | 69 / 73 ms | 1 → **0** |
| Tuman → natijalar | 526 / 533 ms | **42** / 526 ms | 42 / 277 ms | 3 → 3 |
| E'lon formasi: 4 ta qadam | 60–125 ms | 50–115 ms (o'zgarmadi — mijozda edi) | — | 0 |

**Sabab:** qidiruvning har qadami serverga to'liq so'rov edi. So'rov kelguncha ekranda eski qadam turib qolardi, faqat
tepada ingichka chiziq ko'rinardi. Haqiqiy tarmoqda va server "uyg'onganda" (cold start) bu bir necha soniyagacha cho'ziladi.

**Tuzatish:**
- `src/features/find/components/find-steps.tsx` — kasb, viloyat va tuman qadamlari bitta mijoz komponentida.
  - URL `history.pushState` bilan yangilanadi: Orqaga/Oldinga, sahifani yangilash va havolani ulashish o'zgarmadi.
  - Viloyat va tumanlar ma'lumotnoma keshidan bir marta keladi.
  - Natijaga olib boruvchi qatorda `useLinkStatus` aylanuvchi belgisi ko'rsatiladi.
- `src/app/search/loading.tsx` — bosh sahifadan qidiruvga va qidiruv ichida server javobi kutilganda darhol skelet.
- Test: `e2e/specs/step-speed.spec.ts`:
  - kasb → viloyat → tuman uchun server so'rovi 0;
  - Orqaga/Oldinga/«Orqaga» tugmasi va yangilash to'g'ri ishlaydi;
  - natija 1,5 s kechiksa, 1 s ichida kutish belgisi chiqadi.

**Qolgan:**
- Natijalar va bosh sahifadan birinchi o'tish serverga bog'liq. Haqiqiy production vaqti (Vercel hududi, cold start)
  bu muhitdan o'lchanmadi, chunki tarmoq siyosati production manziliga chiqishga ruxsat bermaydi — NOT_RUN.
- Eng qisqa yo'l: Vercel Speed Insights yoki telefonda Telegram ichida bir marta yozib olish.

## K · Sahifa o'tishi va bosishga javob (2026-10-14)

Operator paneli (AVTODROM) uslubi: sahifa yuklanayotganda qobiq (yuqori panel, menyu) joyida, kontent 350 ms da pastdan
chiqadi. Q1 dagi muammo qaytmaydi — bu View Transition emas, oddiy CSS animatsiya (ustiga parda yo'q, bosish bloklanmaydi,
`fill: backwards`). Oldin `/saved` → "Ish topish" (CPU 4×, RTT 150 ms) 134–593 ms oralig'ida yuqori panel va menyu
yo'qolardi; keyin — butun vaqt joyida, bosilgan bo'lim 200 ms kadrida faol. Tafsilot va kadrlar — hisobot §19,
test — `e2e/specs/motion.spec.ts`.


## R-F · Yuklanadigan JS va sahifa tezligi (2026-10-15)

**Muhit.** Lokal production build (`bash e2e/stack/up.sh`), Chromium (Playwright), 390×844 DPR 3, 150 ms RTT,
1.6 Mbit/s yuklash / 750 kbit/s yuborish, CPU 4× sekin, service worker o'chiq (birinchi tashrif), demo ma'lumotlar
(12 faol vakansiya, 8 ishchi), **5 run mediana**. Avval — `71c362a` (R-D/E), keyin — shu commit, bir xil baza va stendda
(`E2E_BASE_URL=http://localhost:3301 node e2e/perf/lab.mjs 5`). Bu **laboratoriya**; real foydalanuvchi (field, p75) — NOT_RUN.

**Topilma.** `src/lib/env.ts` zod bilan yozilgan va uni mijoz kodi ham import qilardi (`vacancyPhotoUrl` → natija kartalari,
brauzer Supabase klienti). Natijada **zod (~89 KB siqilgan, 392 KB xom)** natija kartasi bor har bir sahifaga (bosh sahifa,
qidiruv, e'lon, kabinet) yuklanardi — faqat uchta `NEXT_PUBLIC_*` qatorini tekshirish uchun. Tuzatish: ochiq o'zgaruvchilar
`src/lib/env-public.ts` da zod'siz (tekshiruv qoidalari bir xil — `env-public.test.ts`), server sxemasi `env.ts` da qoldi.
Zod endi faqat uni haqiqatan ishlatadigan joylarda yuklanadi: formalar, chat va bildirishnomalar (ilova metama'lumotini tekshirish), admin.

| Sahifa | LCP avval → keyin | CLS | Bosish | JS `load` gacha, KB | JS jami (prefetch bilan) | `load` |
|---|---|---|---|---|---|---|
| `/` (ish qidiruvchi) | 956 → 976 ms | 0 | 80 → 72 ms | **376 → 287** | 398 → 309 | **3110 → 2619 ms** |
| `/search` | 952 → 948 ms | 0 | < 16 ms | **385 → 296** | 387 → 298 | 2987 → 2693 ms |
| `/search?…` (natija) | 964 → 956 ms | 0 | — | **385 → 296** | 387 → 298 | 3187 → 2699 ms |
| `/jobs/[slug]` | 1320 → 1276 ms | 0.005 | — | **379 → 290** | 411 → 322 | 3137 → 2598 ms |
| `/` (ish beruvchi) | 1068 → 1004 ms | 0 | — | **376 → 287** | 397 → 308 | 3116 → 2591 ms |
| `/cabinet` | 1016 → 960 ms | 0 | — | **370 → 282** | 459 → 282 | 3074 → 2646 ms |
| `/post/worker` | 996 → 984 ms | 0 | 40 → 40 ms | 480 → 480 | 480 → 480 | 3656 → 3516 ms |
| `/auth` | 880 → 852 ms | 0 | — | 235 → 235 | 235 → 235 | 2378 → 2400 ms |

- LCP o'zgarmadi (±5% — shovqin): u server HTML va matn chizilishiga bog'liq, JS'ga emas. Yaxshilanish — JS hajmi va `load`.
- `/post/worker` va `/auth` o'zgarmadi (forma zod'ni haqiqatan ishlatadi; `/auth` da zod avval ham yo'q edi).
- "JS jami" — Next.js ko'rinib turgan havolalarning sahifalarini oldindan yuklashi bilan; run'dan run'ga farq qiladi
  (`/cabinet`: bir run'da 460, boshqasida 282). Sahifaning o'zi uchun kerak bo'lgani — "`load` gacha" ustuni.
- "Bosish" — sahifa tayyor bo'lgach bitta haqiqiy bosish (Event Timing, `interactionId > 0`, ≥ 16 ms yoziladi); INP emas.

**O'lchov metodikasi tuzatildi** (`e2e/perf/lab.mjs`): (1) service worker `/_next/static` fayllarini keshdan siqilmagan
holda beradi — resource timing'da gidratsiyadan keyin yuklangan bo'laklar 3–4 baravar katta ko'rinardi (`/cabinet` 687 KB
"o'lchangan" edi, haqiqatda ~460 KB); endi lab'da service worker o'chiq. (2) "`load` gacha" JS alohida ko'rsatkich.
(3) Yangi yo'llar: ish beruvchi bosh sahifasi va e'lon sahifasi. (4) `/post/worker` rejim bilan o'lchanadi (E1 dan keyin
rejimsiz mehmonga avval savol ekrani chiqadi — forma o'lchanmay qolardi). D bosqichi jadvali (hisobot §4) eski metodika bilan.


## E1 · Butun platforma o'lchovi va chat birinchi qadami (2026-12-12)

Ega: «ISH TOPDIM — ULTRA PERFORMANCE» (to'liq audit, o'lchab tuzatish, natijani soxtalashtirmaslik). O'lchov: `node e2e/perf/lab.mjs 3`
(lab, field EMAS) — 390×844 DPR3, 150 ms RTT, 1,6 Mbit/s, CPU 4×, lokal production build, service worker o'chiq. Ro'yxatlar
bo'sh bo'lmasin: `node e2e/perf/seed.mjs up` (40 ta sintetik vakansiya va 40 ta ishchi — faqat lokal stend; `down` — olib tashlash).
`LAB_ONLY=home,chat-jobs` — faqat shu sahifalar, `LAB_OUT=nom` — natija fayli.

**Avval (d013f31), mediana 3 o'tish:**

| Sahifa | LCP | CLS | JS (yuklanishgacha, siqilgan) |
|---|---|---|---|
| Bosh sahifa `/` | 1436 ms | 0.03 | 220 KB |
| **Chat `/chat?start=jobs`** (bosh sahifa tugmalari, reklama) | **4404 ms** | 0 | 249 KB |
| **Chat, kirgan** | **4948 ms** | 0 | 249 KB |
| **E'lon berish `/chat?post=new`** | **4468 ms** | 0 | 249 KB |
| Ishlar ro'yxati `/jobs` | 1260 ms | 0.003 | 244 KB |
| Vakansiya sahifasi | 1188 ms | 0.025 | 254 KB |
| Qidiruv natijasi | 1120 ms | 0.008 | 254 KB |
| Kirish `/auth` | 848 ms | 0.001 | 257 KB |
| Kabinet, E'lonlarim, bildirishnomalar | 1124–1164 ms | ≤0.002 | 197–315 KB |

Xulosa: LCP 2,5 s dan oshgani — faqat **chat** (asosiy ekran). Qolgan sahifalar 0,85–1,44 s, CLS hammasida < 0.1.

**Sabab (chat):** `/chat?start=…` server javobida faqat aylanuvchi belgi bor edi. Brauzer skriptlarni yuklab, suhbatni tiklagach
ketma-ket **ikkita** server amali kutilardi: `prepare("")` (bo'sh forma) va `chatProfessions` (kasblar ro'yxati). Savol va ro'yxat
shundan keyingina chiqardi. `?post=new` da ham xuddi shunday (`quickPostPrepare("")`).

**Tuzatish:**
- `src/app/chat/page.tsx` — `?start=` da bo'sh forma (`prepareQuick`) va ommabop kasblar, `?post=new` da bo'sh e'lon formasi
  (`preparePost`) shu javobning o'zida tayyorlanadi.
- `StartChat` — skriptlar yuklanguncha ham birinchi qadam (siz: «Ish qidiryapman», savol, kasblar ro'yxati) serverda chiziladi
  (`preview`). Haqiqiy suhbat o'sha joyda va o'sha kalitlar bilan (`still-<i>`) almashadi — DOM qayta yaratilmaydi,
  animatsiya qaytalanmaydi, LCP qayta yozilmaydi.
- `useGuidedChat.start(…, preset)` / `beginPost(…, preset)` — server amalisiz; kasblar — `InitialProfessions` kontekstidan.
- Soat (pufakchada) — `Asia/Tashkent` vaqt mintaqasida: server va brauzer bir xil chizadi.

**Keyin:**

| Sahifa | LCP avval → keyin | CLS |
|---|---|---|
| Chat `/chat?start=jobs` | 4404 → **1124 ms** | 0 |
| Chat, kirgan | 4948 → **1132 ms** | 0 |
| E'lon berish `/chat?post=new` | 4468 → **1152 ms** | 0 |

Gidratsiya xatosi yo'q (konsol tekshirildi). Kasb bosilishi (lab, bitta bosish): 72–88 ms.

**Lighthouse (lokal, mobil, simulyatsiya qilingan tarmoq) — ehtiyot bilan o'qing:** Performance 71–80, Accessibility 100,
Best Practices 100, SEO 91–100 (`/chat`, `/auth` — 63: ataylab `noindex`). Lighthouse LCP 4,9–5,5 s ko'rsatadi, lab o'lchovi esa
~1,1–1,4 s. Farqning asosiy sababi — lokal stend `/api/i18n/*.json` lug'atini **siqmaydi** (285 KB; prod'da Vercel `br` bilan
siqadi, ~55–60 KB) va Lighthouse simulyatsiyasi uni LCP zanjiriga qo'shadi. Prod'dagi haqiqiy Lighthouse/PageSpeed bu sessiyadan
o'lchanmadi (tashqi so'rov yopiq) — NOT_RUN.

**Qolganlar (o'lchangan, hali tuzatilmagan):**
- Brauzer lug'ati (`/api/i18n`) — barcha bo'limlar bitta faylda (285 KB xom / ~60 KB siqilgan), birinchi tashrifda yuklanadi
  (keyin bir yil keshda). Bo'limlarga ajratish — alohida ish.
- Birinchi yuklanishdagi JS ~200–260 KB (siqilgan; react-dom ~71 KB, Next ~34 KB, qolgani ilova). Lighthouse «unused JS» — atigi
  ~22 KB; katta yutuq uchun chat komponentini (`start-chat.tsx`, ~900 qator: qidiruv + e'lon berish) qismlarga ajratish kerak.
- Real foydalanuvchilarning field ko'rsatkichlari (p75 LCP/INP/CLS) — yo'q: Vercel Speed Insights ulanmagan (NOT_RUN).


## E2 · Brauzer lug'ati qisqartirildi (2026-12-12)

**Muammo:** `/api/i18n/<til>-<versiya>.json` — barcha bo'limlar (admin/huquqiy/bot/CV dan tashqari) bitta faylda: 278 KB xom,
**64 KB brotli**. Har yangi qurilmada birinchi ochilishda yuklanadi va sahifa "jonlanishi" shuni kutadi (I18nRoot `use()`).
Kalitlarning ~37 foizi faqat server komponentlarida ishlatiladi (SEO sahifalari, kabinet sarlavhalari, Telegram…) — brauzerga
kerak emas.

**Yechim:**
- `scripts/gen-client-i18n-keys.mjs` — `"use client"` fayllari va ular import qilgan mahalliy fayllardagi kalit satrlarini
  yig'adi (aniq kalit yoki prefiks: `` `easy.guided.ask_prof_${mode}` `` → `easy.guided.ask_prof_*`) →
  `src/lib/i18n/client-keys.json`. Eskirsa — unit test yiqiladi (`--check`).
- `clientMessages(locale)` — faqat shu kalitlar; ichidan nimadir olingan bo'limga `"~": 1` belgisi. `{ full: true }` — to'liq.
- `/api/i18n/<til>-<versiya>-full.json` — to'liq lug'at (zaxira). I18nRoot: qisqartirilgan lug'atda yo'q kalit so'ralsa
  **va** u belgili bo'limda bo'lsa — to'liq lug'at bir marta yuklanib, sahifa qayta chiziladi (konsolda `[i18n]` ogohlantirishi).
  Belgisiz bo'limda yo'q kalit (`t(key) !== key` bilan tekshirish) — to'liq lug'atni chaqirmaydi.
- Admin paneli — to'liq lug'at (`{ admin: true, full: true }`).

**Natija (o'zbekcha):** 278 → **172 KB** xom, brotli **64 → 42 KB** (−22 KB, −34%); JSON o'qish hajmi ~38% kam. Ruscha,
inglizcha, kirill — xuddi shunday (~62%).

**Tekshiruv:**
- e2e `i18n-client-dict.spec.ts`: build'dagi client fayllarida uchragan har bir kalit ro'yxatda; mehmon, ish izlovchi va ish
  beruvchi uchun asosiy sahifalar va chat oqimida `[i18n]` ogohlantirishi va ekranda kalit nomi yo'q.
- To'liq e2e to'plami vaqtinchalik kuzatuv bilan (har sahifada `[i18n]` yig'ildi): topilgan yagona haqiqiy holat —
  `actionErrorText` bo'lim nomini o'zgaruvchidan yig'ardi (`${ns}.errors.${code}`) → kalitlar to'liq yozildi. Qolgan ikkitasi —
  yo'q kalitni tekshirish (endi to'liq lug'atni chaqirmaydi).

## Z · Brauzer JS'i: Supabase mijozi va zod kerak bo'lganda yuklanadi (2026-12-23)

**Muammo (o'lchandi):** `@supabase/supabase-js` brauzer mijozi (~66 KB gzip) 7 ta sahifada (`/auth`, `/notifications`,
`/messages`, `/ustalar/elon`, `/profile/edit`, `/employer/vacancies/new`, `/company/settings`) sahifa "jonlanishi"dan
oldin yuklanardi. Aslida u faqat realtime obuna, fayl yuklash, ko'nikmalar ro'yxati va Google tugmasi bosilganda kerak.
Bundan tashqari `features/chat/utils.ts` ichidagi bitta zod sxemasi (xabar ilovasi meta'si) sabab zod (~30 KB) bildirishnomalar
va xabarlar ro'yxatiga ham tushardi — u yerda faqat sana guruhlash funksiyalari ishlatiladi.

**Yechim:**
- `src/lib/supabase/client-lazy.ts`: `loadSupabase()` (dinamik `import()`, bitta umumiy mijoz, xato bo'lsa keyingi
  chaqiruvda qayta urinadi), `subscribeRealtime()` (effekt tozalansa — kanal yopiladi, kech yuklansa — obuna ochilmaydi),
  `preloadSupabase()` (Google tugmasi ko'ringanda bo'sh vaqtda oldindan yuklab qo'yadi).
- Realtime: `notification-list`, `conversation-list`, `chat-room`. Yuklash: chat, e'lon rasmi, usta rasmlari, avatar,
  portfolio, kompaniya logosi va hujjatlari. Mijoz yuklanmasa — mavjud "yuklab bo'lmadi" xabari chiqadi.
- `features/chat/message-row.ts`: zod kerak bo'lgan `parseAttachmentMeta`/`rowToMessage` shu yerga ko'chirildi;
  `utils.ts` sof qoldi. Mantiq o'zgarmagan (unit testlar o'sha).
- Admin MFA/kirish va onboarding fayl yuklashi (render vaqtida `getPublicUrl`) ataylab o'zgartirilmadi.

**Natija** — main (743f448) va yangi build bir xil sharoitda yonma-yon (390×844 DPR3, 150 ms RTT, 1.6 Mbit/s, CPU 4×,
service worker o'chiq, 5 marta, mediana):

| Sahifa | JS (yuklanishgacha) | Yuklanish (load) | LCP |
|---|---|---|---|
| `/notifications` | 316 → **218 KB** (−31%) | 3420 → **2757 ms** (−19%) | 1164 → 1136 ms |
| `/auth` | 257 → **190 KB** (−26%) | 2993 → **2629 ms** (−12%) | 864 → 856 ms |
| `/messages` (chunkscan) | 299 → **204 KB** (−32%) | — | — |
| `/profile/edit`, `/employer/vacancies/new`, `/company/settings`, `/ustalar/elon` | −66 KB har birida (chunkscan) | — | — |
| `/`, `/jobs`, `/search`, `/cabinet` | o'zgarmagan (bu sahifalarda mijoz avval ham yo'q edi) | ±shovqin | ±shovqin |

- Bosh sahifa LCP ~4.2 s — bu birinchi tashrifdagi tanishtiruv oynasi matni (ataylab 900 ms kechikish bilan chiqadi); sahifaning
  o'z mazmuni ~1.2 s da chiziladi. Ikkala buildda bir xil.
- Avvalgi o'lchovdagi `/cabinet/elonlar` LCP 872 ms — tasodif: main build'ning o'zi ham shu sharoitda ~1.15 s beradi.

**Tekshiruv:** realtime WebSocket kech yuklangan mijoz orqali ochiladi (notifications, messages); e2e `google-login`,
`vacancy-photo`, `masters`, `stories` (fayl yuklash oqimlari) — 23/23; to'liq e2e (main #241 ustida) — **514/514**;
unit — 1626 o'tdi; tsc va eslint — toza.
