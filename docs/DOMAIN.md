# O'z domeni: ishtopdim.uz

Domen 2026-11-28 da ACDN'da ro'yxatdan o'tkazilgan (muddati 2027-11-29 gacha — **har yili uzaytirish kerak**, aks holda sayt
ochilmay qoladi). Vercel loyihasiga qo'shilgan (2026-11-29): `ishtopdim.uz` — asosiy, `www.ishtopdim.uz` → 308 → `ishtopdim.uz`.

## 1. DNS (ega, ACDN kabineti → ishtopdim.uz → DNS yozuvlari)

| Tur | Nomi (host) | Qiymati |
|---|---|---|
| A | `@` | `216.150.1.1` |
| A | `@` | `216.150.16.1` |
| A | `www` | `216.150.1.1` |
| A | `www` | `216.150.16.1` |

`@` va `www` uchun boshqa (eski, «parking») A/CNAME yozuvlari bo'lsa — o'chiring. `www` uchun CNAME
(`4badee235607de34.vercel-dns-016.com.`) ham bo'ladi, lekin ACDN kabineti oxiridagi nuqtani olib tashlab, qiymatga
`.ishtopdim.uz` qo'shib yubordi — shuning uchun A yozuvlari ishlatildi.

**Holat (2026-11-29):** DNS ishlayapti (`ishtopdim.uz` va `www`), SSL bor; `APP_URL`/`NEXT_PUBLIC_APP_URL` =
`https://ishtopdim.uz` (oldingi — `https://ishuz.vercel.app`), Supabase Site URL/Redirect URLs va BotFather `/setdomain` —
ega bajardi. Google orqali kirish 2026-11-30 yoqildi (`docs/GOOGLE_LOGIN.md`). Yangi yozuvlar odatda 5–30 daqiqada
ishlaydi; Vercel SSL sertifikatini o'zi chiqaradi. Tekshiruv (Claude): Vercel'da domen «Valid Configuration», `https://ishtopdim.uz/api/health` → ok.

## 2. Saytni yangi domenga o'tkazish (DNS ishlagach)

1. **Claude:** Vercel Production: `APP_URL` va `NEXT_PUBLIC_APP_URL` → `https://ishtopdim.uz` → Redeploy.
   Shundan keyin: kanonik havolalar, sitemap, Telegram xabarlaridagi havolalar, Mini App tugmasi — yangi domenda;
   `ishuz.vercel.app` dagi sahifalar 308 bilan yangi domenga o'tadi (`src/lib/canonical-host.ts`).
   `/api/*` ataylab o'tkazilmaydi — Telegram webhook, Payme/Click, pg_cron eski manzilda ham ishlayveradi.
2. **Ega — Supabase → Authentication → URL Configuration:** Site URL → `https://ishtopdim.uz`; Redirect URLs ga
   `https://ishtopdim.uz/**` qo'shing (eski `https://ishuz.vercel.app/**` bir muddat qolsin).
3. **Ega — Telegram @BotFather:** `/setdomain` → botni tanlang → `ishtopdim.uz` (saytdagi «Telegram orqali kirish» uchun).
4. **Ega — Google Cloud Console** (Google orqali kirish): OAuth consent screen → Authorized domains → `ishtopdim.uz`
   qo'shing; Application home page / Privacy policy havolalarini yangi domenga o'zgartiring. Callback manzili (Supabase)
   o'zgarmaydi.
5. **Claude (ega ruxsati bilan):** bazadagi `ishuz_app_url` (vault) → `https://ishtopdim.uz` — pg_cron chaqiruvlari
   yangi manzilga; Telegram webhook — `/api/telegram/setup` orqali yangi manzilga.
   **Bajarildi (2026-11-30):** vault `ishuz_app_url` = `https://ishtopdim.uz`; webhook → `https://ishtopdim.uz/api/telegram/webhook`
   (setup javobi: webhook, menyu tugmasi, buyruqlar — ok). Sabab: 27-noyabrdan beri botga yozilgan xabarlar saytga
   yetib kelmagan (`telegram_updates` bo'sh, 29–30-noyabrdagi 6 ta «Telegram orqali kirish» urinishining birortasi
   tasdiqlanmagan) — eski manzil ishlayveradi degan taxmin noto'g'ri chiqdi. Tekshiruv: `telegram_updates.received_at` yangilanadi.
6. **Keyin:** Payme/Click kabinetlarida endpoint manzillari — `https://ishtopdim.uz/api/payments/...`; Google Play ilovasi
   (TWA) — `ishtopdim.uz` bilan yig'iladi (`/.well-known/assetlinks.json` yangi domenda ham ochiladi).
