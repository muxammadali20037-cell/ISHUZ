-- ISH TOPDIM · prod bazani yangilash: 0117…0117 migratsiyalari BITTA faylda (1 ta).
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

-- ═══════════════ 0117_gov_vacancy_phones.sql ═══════════════
-- 0117: davlat bazasidagi vakansiyalarda ish beruvchining telefon raqami (ega, 2026-12-25: «telefon nomerlarni ham chiqarib qo'y —
-- bog'lanish bossa telefon nomeri bilan saytga olib boradigan tugma chiqsin»; vazirlik bilan gaplashib ruxsat olgan).
--
-- * gov_vacancy_phones — ish beruvchi vakansiyaga yozgan aloqa raqami (ish.mehnat.uz batafsil sahifasidagi «phones»). Tashkilot
--   reyestridagi raqam, rahbar ismi, email — olinmaydi. Jadval yopiq: ommaviy so'rov bilan hammasini yig'ib bo'lmaydi.
-- * gov_vacancy_phones_public(id) — faqat bitta FAOL vakansiyaning raqami, foydalanuvchi «Bog'lanish»ni bosganda.
-- * gov_import_details — raqamlarni ham yozadi; batafsil matnlar raqamlar bilan qayta olinishi uchun detail_at tozalanadi.

create table if not exists public.gov_vacancy_phones (
  gov_id     bigint primary key references public.gov_vacancies(id) on delete cascade,
  phones     text[] not null check (cardinality(phones) between 1 and 3),
  updated_at timestamptz not null default now()
);
alter table public.gov_vacancy_phones enable row level security;
revoke all on public.gov_vacancy_phones from anon, authenticated;

create or replace function public.gov_import_details(p_token text, p_rows jsonb)
returns int language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare
  n int;
begin
  if not public.gov_import_authorized(p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then
    raise exception 'bad_items' using errcode = '22023';
  end if;
  update public.gov_vacancies g set
    detail = jsonb_strip_nulls(jsonb_build_object(
      'duties', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'duties')), 3000), ''),
      'requirements', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'requirements')), 3000), ''),
      'conditions', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'conditions')), 3000), ''),
      'specialties', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'specialties')), 1000), ''),
      'benefits', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'benefits')), 1000), ''),
      'education', nullif(left(btrim(e ->> 'education'), 200), ''),
      'experience', case when coalesce(e ->> 'experience', '') ~ '^\d{1,2}$' then (e ->> 'experience')::int end,
      'languages', nullif(left(btrim(e ->> 'languages'), 300), ''),
      'work_type', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'work_type')), 200), ''),
      'district', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'district')), 200), ''),
      'immediately', case when e ->> 'immediately' in ('true', 'false') then (e ->> 'immediately')::boolean end,
      'hide_salary', case when e ->> 'hide_salary' in ('true', 'false') then (e ->> 'hide_salary')::boolean end,
      'date_stop', case when coalesce(e ->> 'date_stop', '') ~ '^\d{4}-\d{2}-\d{2}$' then e ->> 'date_stop' end)),
    detail_at = now(),
    active = case when e ->> 'active' = 'false' then false else g.active end
  from jsonb_array_elements(p_rows) e
  where coalesce(e ->> 'id', '') ~ '^\d{1,15}$' and g.source = 'mehnat' and g.external_id = (e ->> 'id')::bigint;
  get diagnostics n = row_count;

  -- ish beruvchi vakansiyaga yozgan aloqa raqamlari (0117): faqat O'zbekiston raqamlari, ko'pi bilan 3 ta. Raqam kelmasa —
  -- eskisi o'chiriladi. Ommaga faqat bosilganda (gov_vacancy_phones_public), jadvalning o'zi yopiq.
  with src as (
    select g.id as gov_id,
           (select array_agg(distinct x.ph order by x.ph) from (
              select case
                       when length(d) = 9 then '+998' || d
                       when length(d) = 12 and left(d, 3) = '998' then '+' || d
                     end as ph
              from jsonb_array_elements_text(case when jsonb_typeof(e -> 'phones') = 'array' then e -> 'phones' else '[]'::jsonb end) as raw(v),
                   lateral (select regexp_replace(raw.v, '\D', '', 'g') as d) dd
            ) x where x.ph is not null) as phones
    from jsonb_array_elements(p_rows) e
    join public.gov_vacancies g on g.source = 'mehnat' and coalesce(e ->> 'id', '') ~ '^\d{1,15}$' and g.external_id = (e ->> 'id')::bigint
  ),
  del as (
    delete from public.gov_vacancy_phones p using src s where p.gov_id = s.gov_id and coalesce(cardinality(s.phones), 0) = 0
  )
  insert into public.gov_vacancy_phones (gov_id, phones, updated_at)
  select s.gov_id, s.phones[1:3], now() from src s where coalesce(cardinality(s.phones), 0) > 0
  on conflict (gov_id) do update set phones = excluded.phones, updated_at = now();

  return n;
end $$;
revoke execute on function public.gov_import_details(text, jsonb) from public;
grant execute on function public.gov_import_details(text, jsonb) to anon, authenticated;

create or replace function public.gov_vacancy_phones_public(p_id bigint)
returns text[] language sql stable security definer set search_path = public, pg_temp as $$
  select p.phones from public.gov_vacancy_phones p
  join public.gov_vacancies g on g.id = p.gov_id
  where g.id = p_id and g.active
$$;
revoke execute on function public.gov_vacancy_phones_public(bigint) from public;
grant execute on function public.gov_vacancy_phones_public(bigint) to anon, authenticated;

-- raqamlar bilan qayta olish: hamma batafsil matn «eski» deb belgilanadi (olib keluvchi navbat bilan qayta oladi)
update public.gov_vacancies set detail_at = null where detail_at is not null and not exists (select 1 from public.gov_vacancy_phones p where p.gov_id = gov_vacancies.id);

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
  ('0094', 'ishchi e''loni bepul, vakansiya pullik (worker_listings_paid)', to_regprocedure('public.worker_listings_paid()') is not null),
  ('0098', 'Click Prepare Payme''dagi ochiq tranzaksiyani egallamaydi', position('another provider' in pg_get_functiondef('public.click_prepare(bigint, text, numeric, integer)'::regprocedure)) > 0),
  ('0102', 'Payme sandbox: band buyurtma -31008, bajarilgan to''ldirish bekor (-2)', position('wallet_topup' in pg_get_functiondef('public.payme_cancel(text, integer)'::regprocedure)) > 0),
  ('0103', 'Payme: band buyurtmaga ikkinchi tranzaksiya — -31099', position('-31099' in pg_get_functiondef('public.payme_create(text, bigint, text, bigint)'::regprocedure)) > 0),
  ('0104', '«Hali ish qidiryapsizmi?» (worker_looking_checks, ask_still_looking)', to_regclass('public.worker_looking_checks') is not null and to_regprocedure('public.ask_still_looking()') is not null),
  ('0105', 'barcha kasblarga rasm: to''ldirish rejimi (claim_profession_image_backfill)', to_regprocedure('public.claim_profession_image_backfill(uuid, text, text)') is not null),
  ('0106', 'mehmon e''loni kirish orqali yo''qolmaydi (guest_post_handoffs)', to_regclass('public.guest_post_handoffs') is not null),
  ('0107', 'kunlik «Bugungi o''zgarishlar» hisoboti 21:00 da (dispatch_daily_changes_cron)', to_regprocedure('public.dispatch_daily_changes_cron()') is not null),
  ('0108', 'E''lonlarim: o''chirish (yashirish), to''xtatish, murojaatlar soni (delete_my_listing)', to_regprocedure('public.delete_my_listing(text,uuid)') is not null),
  ('0099', 'taklif va shikoyat (feedback jadvali)', to_regclass('public.feedback') is not null),
  ('0100', '«Fikr»: rasm va avtomatik ma''lumot (feedback.context, shot_path)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'feedback' and column_name = 'shot_path')),
  ('0101', 'manzillar faqat lotincha, eski manzillar yo''naltiriladi (slug_history)', to_regclass('public.vacancy_slug_history') is not null),
  ('0112', 'SMS orqali kirish kodi (login_codes.channel)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'login_codes' and column_name = 'channel')),
  ('0116', 'davlat bazasidagi vakansiyalar — ish.mehnat.uz (gov_vacancies, search_gov_vacancies)', to_regclass('public.gov_vacancies') is not null and to_regprocedure('public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint)') is not null),
  ('0117', 'davlat vakansiyalarida aloqa raqami (gov_vacancy_phones, gov_vacancy_phones_public)', to_regclass('public.gov_vacancy_phones') is not null and to_regprocedure('public.gov_vacancy_phones_public(bigint)') is not null)
) as m(migration, tekshiruv, bor)
order by m.migration;
