-- ISH TOPDIM · prod bazani yangilash: 0097…0097 migratsiyalari BITTA faylda (1 ta).
-- BU FAYL AVTOMATIK YARATILADI (scripts/gen-prod-pending.mjs) — qo'lda tahrirlamang.
--
-- Qanday qo'llanadi (ega):
--   1) Supabase → loyiha → Database → Backups: bugungi zaxira nusxa borligini ko'ring.
--   2) Shu faylni to'liq nusxalang (GitHub'da "Raw" → Ctrl+A → Ctrl+C).
--   3) Supabase → SQL Editor → New query → joylang → Run.
--   4) Pastda jadval chiqadi: har qatorda "bor" bo'lishi kerak. Xato chiqsa — matnini yuboring (hech narsa o'zgarmagan bo'ladi).
--
-- Xavfsizlik: hammasi bitta tranzaksiyada (xato bo'lsa to'liq bekor qilinadi). Takror ishga tushirish zarar qilmaydi:
-- allaqachon bor narsalar qayta yaratilmaydi, ma'lumot o'chirilmaydi.

begin;

-- ═══════════════ 0097_master_reviews_public.sql ═══════════════
-- 0097: Usta sahifasidagi sharhlar tizimga kirmagan mehmonlarga (va Google'ga) ko'rinmasdi.
-- Sabab: master_reviews_read siyosati (0076) master_listings jadvalini o'qiydi, anon rolida esa master_listings'ga
-- SELECT huquqi yo'q (e'lon faqat master_listings_public/master_listing_public funksiyalari orqali ochiladi —
-- telefon maxfiyligi uchun). Natija: mehmon sharhlarni so'raganda "permission denied for table master_listings"
-- (prod jurnali: [masters] reviews, /ustalar/[slug]).
--
-- Tuzatish:
-- 1) master_listing_is_active(uuid) — SECURITY DEFINER yordamchi: faqat "e'lon faolmi" degan ha/yo'q javob qaytaradi
--    (bu ochiq ma'lumot — faol e'lon hammaga ko'rinadi). Siyosat jadvalni to'g'ridan-to'g'ri emas, shu funksiya orqali
--    tekshiradi, shuning uchun anon'ga master_listings huquqi berilmaydi.
-- 2) master_reviews_public(listing, limit) — sahifa uchun sharhlar ro'yxati: muallif nomi "Ism F." ko'rinishida
--    (profiles RLS'iga bog'liq emas — avval mehmon uchun muallif "—" chiqardi). Faqat faol e'lon, bloklangan muallif
--    sharhi ko'rsatilmaydi. Telefon, profil id va boshqa shaxsiy ma'lumot qaytmaydi.
-- Jadval va ma'lumot o'zgarmaydi; qayta ishga tushirsa xavfsiz.

create or replace function public.master_listing_is_active(p_listing_id uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.master_listings l where l.id = p_listing_id and l.status = 'active')
$$;
revoke all on function public.master_listing_is_active(uuid) from public;
grant execute on function public.master_listing_is_active(uuid) to anon, authenticated;

drop policy if exists master_reviews_read on public.master_reviews;
create policy master_reviews_read on public.master_reviews for select to anon, authenticated
  using (public.master_listing_is_active(listing_id) or author_profile_id = (select auth.uid()));

create or replace function public.master_reviews_public(p_listing_id uuid, p_limit int default 20)
returns table (id uuid, rating int, text text, created_at timestamptz, author_name text)
language sql stable security definer set search_path = '' as $$
  select r.id, r.rating, r.text, r.created_at,
         nullif(trim(concat_ws(' ', nullif(trim(p.first_name), ''),
                               case when nullif(trim(p.last_name), '') is not null then left(trim(p.last_name), 1) || '.' end)), '')
  from public.master_reviews r
  join public.master_listings l on l.id = r.listing_id and l.status = 'active'
  join public.profiles p on p.id = r.author_profile_id and not p.is_blocked
  where r.listing_id = p_listing_id
  order by r.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;
revoke all on function public.master_reviews_public(uuid, int) from public;
grant execute on function public.master_reviews_public(uuid, int) to anon, authenticated;

commit;

-- Natija: har migratsiya bo'yicha holat (hammasi "bor" bo'lishi kerak)
select m.migration, m.tekshiruv,
       case when m.bor then 'bor' else 'YO''Q' end as holat
from (values
  ('0068', 'search_vacancies_v2 funksiyasi',          to_regprocedure('public.search_vacancies_v2(text, uuid, uuid, uuid, uuid[], int, public.employment_type[], public.work_schedule[], public.work_format, int, boolean, text[], boolean, boolean, boolean, uuid, boolean, public.opportunity_type[], boolean, uuid, text, int, int)') is not null),
  ('0069', 'vacancy_public_stub funksiyasi',          to_regprocedure('public.vacancy_public_stub(text)') is not null),
  ('0070', 'search_vacancies_v3 funksiyasi',          exists (select 1 from pg_proc where proname = 'search_vacancies_v3' and pronamespace = 'public'::regnamespace)),
  ('0071', 'public_companies funksiyasi',             exists (select 1 from pg_proc where proname = 'public_companies' and pronamespace = 'public'::regnamespace)),
  ('0072', 'find_duplicate_vacancy funksiyasi',       exists (select 1 from pg_proc where proname = 'find_duplicate_vacancy' and pronamespace = 'public'::regnamespace)),
  ('0073', 'profile_interests jadvali',               to_regclass('public.profile_interests') is not null),
  ('0074', 'contact_reveals jadvali',                 to_regclass('public.contact_reveals') is not null),
  ('0075', 'telegram_updates.attempts ustuni',        exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'telegram_updates' and column_name = 'attempts')),
  ('0076', 'master_listings jadvali (Universal ustalar)', to_regclass('public.master_listings') is not null),
  ('0077', 'demo_vacancies jadvali (namuna vakansiyalar)', to_regclass('public.demo_vacancies') is not null),
  ('0078', 'massaj/spa kasblari katalogdan olingan',  not exists (select 1 from public.profession_nodes where is_active and (name_ru ~* 'массаж' or name_uz ~* 'massaj'))),
  ('0079', 'stories va channel_posts jadvallari (hikoyalar, kanalga avtomatik e''lon)', to_regclass('public.stories') is not null and to_regclass('public.channel_posts') is not null),
  ('0080', 'tariflar (payments.plan, public_tariffs)',  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'payments' and column_name = 'plan') and to_regprocedure('public.public_tariffs()') is not null),
  ('0081', 'e''londagi qo''lda yozilgan raqamlar (worker_listing_phones)', to_regclass('public.worker_listing_phones') is not null and position('listing_phone' in pg_get_functiondef('public.save_simple_worker_listing(jsonb)'::regprocedure)) > 0),
  ('0082', 'qidiruv: kirill/lotin (uz_fold)', to_regprocedure('public.uz_fold(text)') is not null and position('uz_fold' in pg_get_functiondef('public.simple_search_vacancies(uuid,uuid,uuid,boolean,integer,work_schedule,boolean,integer,integer)'::regprocedure)) > 0),
  ('0083', 'vakansiya raqami kanalda: rozilik vaqti (vacancy_contacts.channel_phone_at)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'vacancy_contacts' and column_name = 'channel_phone_at')),
  ('0084', 'mehmonga "Raqamni ko''rsatish" (listing_phones_public)', to_regprocedure('public.listing_phones_public(text, uuid)') is not null),
  ('0085', 'Telegram orqali kodsiz kirish (telegram_web_logins)', to_regclass('public.telegram_web_logins') is not null),
  ('0086', 'bir kishida bir nechta ishchi e''loni (worker_profiles.is_primary)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'worker_profiles' and column_name = 'is_primary') and position('new_listing' in pg_get_functiondef('public.save_simple_worker_listing(jsonb)'::regprocedure)) > 0),
  ('0087', 'listing_images jadvali (e''lon rasmi, AI)', to_regclass('public.listing_images') is not null and to_regprocedure('public.claim_listing_image(text, uuid, uuid, text, text)') is not null),
  ('0088', 'contact_unlocks jadvali (ishchi raqamini ochish, chat)', to_regclass('public.contact_unlocks') is not null and to_regprocedure('public.unlock_worker_contact(uuid)') is not null and to_regprocedure('public.simple_worker_listing(uuid, boolean)') is not null),
  ('0089', 'usta e''loni rasmi (listing_images: master)', exists (select 1 from pg_constraint where conrelid = 'public.listing_images'::regclass and conname = 'listing_images_entity_check' and pg_get_constraintdef(oid) like '%master%')),
  ('0090', 'kanalga usta e''lonlari (channel_posts: master)', exists (select 1 from pg_constraint where conrelid = 'public.channel_posts'::regclass and conname = 'channel_posts_entity_type_check' and pg_get_constraintdef(oid) like '%master%')),
  ('0091', 'e''lon rasmi: adminlarga shaxsiy chegara yo''q', exists (select 1 from pg_proc where proname = 'claim_listing_image' and pg_get_functiondef(oid) like '%admin_users%')),
  ('0092', 'AI natijasiga shikoyat (report_target: ai_content)', exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = 'report_target' and e.enumlabel = 'ai_content')),
  ('0093', 'kasb rasmi: foydalanuvchi va admin navbati (claim_profession_image_by)', to_regprocedure('public.claim_profession_image_by(uuid, uuid, text, text, boolean, boolean)') is not null),
  ('0094', 'ishchi e''loni bepul, vakansiya pullik (worker_listings_paid)', to_regprocedure('public.worker_listings_paid()') is not null)
) as m(migration, tekshiruv, bor)
order by m.migration;
