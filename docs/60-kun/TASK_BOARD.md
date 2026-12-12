# Vazifalar taxtasi

Holatlar: NOT STARTED · IN PROGRESS · BLOCKED · TESTING · COMPLETED · VERIFIED IN PRODUCTION.
COMPLETED faqat dalil bilan (PR, test, prod tekshiruvi).

| # | Vazifa | Ustuvorlik | Holat | Dalil / bloklovchi |
|---|---|---|---|---|
| 1 | Ish beruvchi jalb qilish: ro'yxat, xat matnlari, CRM jadvali, 100 ta aloqa | Kritik | NOT STARTED | Xabarni odam yuboradi (ega) |
| 2 | Trafik manbalari (PR #179) | Yuqori | VERIFIED IN PRODUCTION | `240b731`, CI 5/5; deploydan keyin 3 daqiqada prod'da `landing` yozuvlari: `ig/paid`, `telegram/mini_app`, `direct` |
| 3 | Payme prod → pullik raqam ochish | Kritik | BLOCKED | Payme prod tasdig'i; ega yangi `PAYME_KEY` kiritadi |
| 4 | Raqam ochish narxi (5 000 / 10 000) | Yuqori | BLOCKED | Ega qarori |
| 5 | Vakansiya egasini qaytarish: talab ko'rsatkichi + bir bosishda uzaytirish; qoralama eslatmasi | Yuqori | NOT STARTED | — |
| 6 | Fon vazifalari sabab qidiruv timeout'i (D1) | O'rta | NOT STARTED | — |
| 7 | Play 1.0.1 (yangi ikona) yuklash | O'rta | BLOCKED | `.aab` ni ega kalit bilan yig'adi |
| 8 | Play production arizasi | Yuqori | BLOCKED | 14 kun test (~2026-12-25) |
| 9 | 19 ekran vizual auditi | O'rta | NOT STARTED | — |
| 10 | Shaxsiy ma'lumotlar bo'yicha huquqiy tekshiruv | O'rta | BLOCKED | Advokat |
| 11 | Hujjatlar asosi (`docs/60-kun/`) | O'rta | TESTING | Shu PR |
| 12 | Bo'sh qidiruvda mehmonga «Xabar olish» (qaytish) | Yuqori | VERIFIED IN PRODUCTION | PR #199 (`3390275`), CI 5/5 + yangi e2e; prod'da karta va havola tekshirildi |
| 13 | Vakansiya savollari o'lchovi (`vacancy_step`) → savollarni qisqartirish qarori | Yuqori | IN PROGRESS | O'lchov prod'da; 2–3 kun ma'lumot, keyin ega qarori |
