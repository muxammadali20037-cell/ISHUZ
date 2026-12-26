-- 0122: davlat vakansiyalari — so'z bilan qidiruv tezroq. search_gov_vacancies matnni uch ustunda qidiradi
-- (lower(title_lat) / lower(title) / lower(coalesce(title_ru, ''))), indeks esa faqat title_lat'da edi — shuning uchun
-- har qidiruvda butun jadval (22 ming qator, ~32 MB) ikki marta o'qilardi (jami va sahifa): ~160 ms x 2, yuklama paytida
-- anon so'rov vaqt chegarasiga (57014) yetardi. Qolgan ikki ustunga ham trigram indeks — reja BitmapOr bo'ladi.
-- Funksiya o'zgarmaydi; ifodalar funksiyadagi bilan aynan bir xil (aks holda indeks ishlatilmaydi).

create index if not exists idx_gov_vacancies_title_orig_trgm
  on public.gov_vacancies using gin (lower(title) extensions.gin_trgm_ops) where active;

create index if not exists idx_gov_vacancies_title_ru_trgm
  on public.gov_vacancies using gin (lower(coalesce(title_ru, '')) extensions.gin_trgm_ops) where active;

analyze public.gov_vacancies;
