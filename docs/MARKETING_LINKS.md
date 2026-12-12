# Marketing havolalari (trafik manbasini o'lchash)

Admin → Statistika → **Trafik manbalari**: har kanal bo'yicha tashrifchilar, kirishlar va natijalar (e'lon joyladi,
ariza, ish beruvchi ro'yxatdan o'tdi). Kod: `src/features/analytics/source.ts`, `landing.ts`, `src/features/admin/sources*.ts`.

## Qanday ishlaydi

- Sahifa ochilganda manba aniqlanadi: `utm_source` → o'rnatilgan sayt (`?source=pwa`) → Google Play ilovasi (`?app=android`)
  → Telegram Mini App → qaysi saytdan kelgani (referrer) → "to'g'ridan-to'g'ri".
- Sessiyada bir marta `landing` hodisasi yoziladi (`src`, `med`, `cmp`, birinchi sahifa).
- `ib_src` cookie (90 kun) — oxirgi tashqi manba. To'g'ridan-to'g'ri kirish uni o'chirmaydi. E'lon, ariza va ish beruvchi
  ro'yxatdan o'tishi shu manbaga yoziladi.
- Telegram kanalga avtomatik chiqadigan postlardagi sayt havolalarida belgi o'zi bor: `utm_source=telegram&utm_medium=kanal`.
- Shaxsiy ma'lumot yo'q: faqat kanal nomi. Cookie siyosatida `ib_src` yozilgan.

## Muhim: Telegram va Instagram havolalariga belgi qo'shing

Telegram va Instagram ichidagi brauzer ko'pincha "qayerdan keldi" ma'lumotini bermaydi. Belgisiz havola statistikada
**"To'g'ridan-to'g'ri"** bo'lib ko'rinadi. Qoidalar: faqat kichik lotin harf, raqam va `_` / `-`; bo'sh joy yo'q.

| Qayerga | Havola |
| --- | --- |
| Telegram kanal (qo'lda post) | `https://ishtopdim.uz/?utm_source=telegram&utm_medium=kanal&utm_campaign=post` |
| Telegram guruh | `https://ishtopdim.uz/?utm_source=telegram&utm_medium=guruh&utm_campaign=GURUH_NOMI` |
| Instagram profil (bio) | `https://ishtopdim.uz/?utm_source=instagram&utm_medium=bio` |
| Instagram story | `https://ishtopdim.uz/?utm_source=instagram&utm_medium=story&utm_campaign=MAVZU` |
| TikTok profil (bio) | `https://ishtopdim.uz/?utm_source=tiktok&utm_medium=bio` |
| Facebook guruh | `https://ishtopdim.uz/?utm_source=facebook&utm_medium=guruh&utm_campaign=GURUH_NOMI` |
| Universitet / kollej (QR, flayer) | `https://ishtopdim.uz/?utm_source=universitet&utm_medium=qr&utm_campaign=OTM_NOMI` |
| Ish beruvchiga shaxsiy xabar | `https://ishtopdim.uz/for-employers?utm_source=murojaat&utm_medium=telegram` |
| Do'kon, kafe, bekat (QR) | `https://ishtopdim.uz/?utm_source=qr&utm_medium=plakat&utm_campaign=JOY_NOMI` |

Bitta vakansiyani ulashganda: `https://ishtopdim.uz/jobs/SLUG?utm_source=telegram&utm_medium=guruh&utm_campaign=GURUH_NOMI`.

## Natijani o'qish

- **Tashrifchilar** — noyob odamlar; **Kirishlar** — necha marta kirishgan.
- Natija ustunlari (e'lon, ariza, ish beruvchi) qaysi kanal haqiqiy foyda keltirayotganini ko'rsatadi — tashrifdan muhimroq.
- **"Belgilanmagan (o'lchovdan oldin)"** — o'lchov ishga tushishidan oldingi natijalar; vaqt o'tib yo'qoladi.
- Haftada bir marta: natija bermayotgan kanalga vaqtni kamaytiring, ishlayotganiga ko'paytiring.
