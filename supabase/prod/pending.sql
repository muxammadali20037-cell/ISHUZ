-- ISH TOPDIM · prod bazani yangilash: 0101…0101 migratsiyalari BITTA faylda (1 ta).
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

-- ═══════════════ 0101_latin_slugs.sql ═══════════════
-- 0101: Manzillar (slug) faqat lotincha (ega, 2026-12-03: "qilishing kerak bo'lgan hammasini qil").
-- Kirill sarlavhali e'lon, kompaniya va usta e'lonlarining manzili kirillcha edi (/jobs/ҳамшира-мухаммадали-…): Google'da
-- foiz-kodlangan uzun havola bo'lib ko'rinadi, Telegram'da sindiriladi, kompaniya sahifasi esa 404 berardi.
--
--  · public.slug_translit — kirill (o'zbek va rus) → lotin, tutuq belgilari (o', g', ʻ) olib tashlanadi;
--  · public.slugify — endi faqat [a-z0-9-] beradi (yangi e'lonlar va kompaniyalar lotin manzil oladi);
--  · eski manzillar *_slug_history jadvallarida saqlanadi (trigger — har qanday manzil o'zgarishida), sahifalar eski
--    manzilni yangisiga doimiy yo'naltiradi (308): kanal postlari, ulashilgan havolalar va Google indeksi buzilmaydi;
--  · mavjud kirill manzillar lotinga o'tkaziladi (faqat slug; moderatsiya, holat, muddatlar o'zgarmaydi).
-- Qayta ishga tushirsa xavfsiz.

-- kirill → lotin (manzil uchun): ш/щ→sh, ч→ch, ё→yo, ю→yu, я→ya, ц→ts, ж→j, х→x, ў→o, ғ→g, қ→q, ҳ→h, ъ/ь — tushib qoladi
create or replace function public.slug_translit(input text)
returns text language sql immutable parallel safe set search_path = public as $$
  select translate(
    replace(replace(replace(replace(replace(replace(replace(replace(
      regexp_replace(lower(coalesce(input, '')), '[''‘’ʻʼ`´]', '', 'g'),
      'щ', 'sh'), 'ш', 'sh'), 'ч', 'ch'), 'ё', 'yo'), 'ю', 'yu'), 'я', 'ya'), 'ц', 'ts'), 'ж', 'j'),
    'абвгдезийклмнопрстуфхыэўқғҳъь',
    'abvgdeziyklmnoprstufxieoqgh');
$$;

-- "Kassir-konsultant INDEX" → "kassir-konsultant-index"; "Ҳамшира" → "hamshira"; "O'qituvchi" → "oqituvchi"
create or replace function public.slugify(input text)
returns text language sql immutable parallel safe set search_path = public, extensions as $$
  select trim(both '-' from regexp_replace(lower(extensions.unaccent(public.slug_translit(input))), '[^a-z0-9]+', '-', 'g'));
$$;

grant execute on function public.slug_translit(text) to anon, authenticated, service_role;

-- ---------- eski manzillar ----------
create table if not exists public.vacancy_slug_history (
  old_slug   text primary key,
  vacancy_id uuid not null references public.vacancies(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists vacancy_slug_history_vacancy_idx on public.vacancy_slug_history (vacancy_id);

create table if not exists public.company_slug_history (
  old_slug   text primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists company_slug_history_company_idx on public.company_slug_history (company_id);

create table if not exists public.master_slug_history (
  old_slug   text primary key,
  listing_id uuid not null references public.master_listings(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists master_slug_history_listing_idx on public.master_slug_history (listing_id);

-- faqat server va quyidagi funksiyalar orqali (to'g'ridan-to'g'ri o'qish/yozish yo'q)
alter table public.vacancy_slug_history enable row level security;
alter table public.company_slug_history enable row level security;
alter table public.master_slug_history enable row level security;
revoke all on public.vacancy_slug_history, public.company_slug_history, public.master_slug_history from anon, authenticated;
grant all on public.vacancy_slug_history, public.company_slug_history, public.master_slug_history to service_role;

-- manzil o'zgarsa — eskisi yoziladi; yangi manzil avval kimningdir eski manzili bo'lgan bo'lsa — o'sha yozuv o'chadi
create or replace function public.trg_vacancy_slug_history()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.vacancy_slug_history where old_slug = new.slug;
  insert into public.vacancy_slug_history (old_slug, vacancy_id) values (old.slug, new.id)
  on conflict (old_slug) do update set vacancy_id = excluded.vacancy_id, created_at = now();
  return null;
end $$;
drop trigger if exists trg_vacancy_slug_history on public.vacancies;
create trigger trg_vacancy_slug_history after update on public.vacancies
  for each row when (old.slug is distinct from new.slug) execute function public.trg_vacancy_slug_history();

create or replace function public.trg_company_slug_history()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.company_slug_history where old_slug = new.slug;
  insert into public.company_slug_history (old_slug, company_id) values (old.slug, new.id)
  on conflict (old_slug) do update set company_id = excluded.company_id, created_at = now();
  return null;
end $$;
drop trigger if exists trg_company_slug_history on public.companies;
create trigger trg_company_slug_history after update on public.companies
  for each row when (old.slug is distinct from new.slug) execute function public.trg_company_slug_history();

create or replace function public.trg_master_slug_history()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.master_slug_history where old_slug = new.slug;
  insert into public.master_slug_history (old_slug, listing_id) values (old.slug, new.id)
  on conflict (old_slug) do update set listing_id = excluded.listing_id, created_at = now();
  return null;
end $$;
drop trigger if exists trg_master_slug_history on public.master_listings;
create trigger trg_master_slug_history after update on public.master_listings
  for each row when (old.slug is distinct from new.slug) execute function public.trg_master_slug_history();

-- eski manzil → hozirgi manzil (faqat ommaga chiqqan narsa; aks holda null — sahifa 404 beradi)
create or replace function public.vacancy_slug_redirect(p_slug text)
returns text language sql stable security definer set search_path = public as $$
  select v.slug from public.vacancy_slug_history h join public.vacancies v on v.id = h.vacancy_id
  where h.old_slug = p_slug and v.published_at is not null;
$$;
create or replace function public.company_slug_redirect(p_slug text)
returns text language sql stable security definer set search_path = public as $$
  select c.slug from public.company_slug_history h join public.companies c on c.id = h.company_id
  where h.old_slug = p_slug and not c.is_blocked;
$$;
create or replace function public.master_slug_redirect(p_slug text)
returns text language sql stable security definer set search_path = public as $$
  select l.slug from public.master_slug_history h join public.master_listings l on l.id = h.listing_id
  where h.old_slug = p_slug and l.status = 'active';
$$;
revoke all on function public.vacancy_slug_redirect(text), public.company_slug_redirect(text), public.master_slug_redirect(text) from public;
grant execute on function public.vacancy_slug_redirect(text), public.company_slug_redirect(text), public.master_slug_redirect(text) to anon, authenticated, service_role;

-- ---------- mavjud kirill manzillarni lotinga ----------
-- kompaniya: slug bo'shatiladi — trg_company_slug nomdan qayta yasaydi (band bo'lsa -2, -3 …)
update public.companies set slug = null where slug ~ '[а-яёўқғҳ]';
-- e'lon: slug bo'shatiladi — trg_vacancy_before_write sarlavha + kompaniya + hududdan qayta yasaydi (oxirida id bo'lagi)
update public.vacancies set slug = null where slug ~ '[а-яёўқғҳ]';
-- usta e'loni: ilovadagi masterSlug bilan bir xil — sarlavha (60 belgigacha) + id'ning 8 belgisi
update public.master_listings
   set slug = coalesce(nullif(rtrim(left(public.slugify(title), 60), '-'), ''), 'usta') || '-' || left(id::text, 8)
 where slug ~ '[а-яёўқғҳ]';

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
  ('0099', 'taklif va shikoyat (feedback jadvali)', to_regclass('public.feedback') is not null),
  ('0100', '«Fikr»: rasm va avtomatik ma''lumot (feedback.context, shot_path)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'feedback' and column_name = 'shot_path')),
  ('0101', 'manzillar faqat lotincha, eski manzillar yo''naltiriladi (slug_history)', to_regclass('public.vacancy_slug_history') is not null)
) as m(migration, tekshiruv, bor)
order by m.migration;
