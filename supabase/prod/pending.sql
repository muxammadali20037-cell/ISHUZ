-- ISH TOPDIM · prod bazani yangilash: 0104…0104 migratsiyalari BITTA faylda (1 ta).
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

-- ═══════════════ 0104_still_looking.sql ═══════════════
-- 0104: «Hali ish qidiryapsizmi?» (ega, 2026-12-08: "ishchilar o'zini e'lonini joyladimi — ish topmaguncha tursin
-- e'lonlari"; tanlagani — eslatma).
--
-- Ishchi e'loni muddatsiz (0094): ishchi «Ishga joylashdim» demaguncha ro'yxatda turadi. Ro'yxat eskirmasligi uchun
-- e'lon egasidan har 14 kunda bir marta so'raladi (ilovada xabar, Telegram'da tugmalar bilan):
--   · «Ha, qidiryapman»  — e'lonlar turaveradi, keyingi savol 14 kundan keyin;
--   · «Ishga joylashdim» — egasining barcha ochiq ishchi e'lonlari yopiladi (status not_looking, qidiruvdan chiqadi);
--     kerak bo'lsa «E'lonlarim»dan qayta yoqadi;
--   · javob bo'lmasa — e'lon O'CHIRILMAYDI, savol 14 kundan keyin takrorlanadi.
-- Bir odamda bir nechta e'lon bo'lsa ham — bitta savol. Usta e'lonlari va vakansiyalarga tegmaydi.
-- Mavjud ma'lumot o'zgarmaydi; qayta ishga tushirsa xavfsiz.

insert into public.app_settings (key, value, is_public)
values ('still_looking_days', '14'::jsonb, false)
on conflict (key) do nothing;

-- Har bir ishchi (profil) uchun oxirgi savol va javob. Faqat server funksiyalari yozadi; egasi o'zinikini o'qiydi.
create table if not exists public.worker_looking_checks (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  asked_at timestamptz,
  answered_at timestamptz,
  answer text check (answer in ('looking', 'found')),
  asked_count int not null default 0
);
alter table public.worker_looking_checks enable row level security;
drop policy if exists worker_looking_checks_own on public.worker_looking_checks;
create policy worker_looking_checks_own on public.worker_looking_checks
  for select to authenticated using (profile_id = (select auth.uid()));
revoke all on public.worker_looking_checks from anon, authenticated;
grant select on public.worker_looking_checks to authenticated;
grant all on public.worker_looking_checks to service_role;

-- Kunlik: kimdan so'rash kerak. Profilning ochiq e'lonlari (qidiruvda ko'rinadigan) bor va eng yangisi ham, oxirgi
-- savol/javob ham 14 kundan eski bo'lsa — bitta xabar. Avvalgi o'qilmagan savol o'qilgan bo'ladi (qo'ng'iroqchada
-- ikkita bir xil xabar turmasin).
create or replace function public.ask_still_looking()
returns int language plpgsql security definer set search_path = public as $$
declare
  d interval := make_interval(days => greatest(public.setting_int('still_looking_days', 14), 3));
  r record;
  n int := 0;
begin
  for r in
    select w.profile_id, count(*)::int as listings
    from public.worker_profiles w
    left join public.worker_looking_checks c on c.profile_id = w.profile_id
    where w.is_public and w.status <> 'not_looking' and not public.is_blocked(w.profile_id)
    group by w.profile_id, c.asked_at, c.answered_at
    having max(greatest(w.created_at, w.moderated_at)) < now() - d
       and coalesce(greatest(c.asked_at, c.answered_at), '-infinity'::timestamptz) < now() - d
    limit 2000
  loop
    update public.notifications set read_at = now()
     where profile_id = r.profile_id and type = 'system' and payload ->> 'kind' = 'still_looking' and read_at is null;
    perform public.notify(r.profile_id, 'system', jsonb_build_object('kind', 'still_looking', 'count', r.listings), '/cabinet/elonlar');
    insert into public.worker_looking_checks as c (profile_id, asked_at, asked_count)
    values (r.profile_id, now(), 1)
    on conflict (profile_id) do update set asked_at = now(), asked_count = c.asked_count + 1;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Javob (server: Telegram tugmasi — service_role). «found» — barcha ochiq ishchi e'lonlari yopiladi.
-- Natija: {answer, closed — yopilgan e'lonlar soni, open — ochiq qolgan e'lonlar soni}
create or replace function public.answer_still_looking_for(p_profile_id uuid, p_answer text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  closed int := 0;
  open_left int := 0;
begin
  if p_profile_id is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p_answer is null or p_answer not in ('looking', 'found') then raise exception 'invalid_answer' using errcode = '22023'; end if;
  if public.is_blocked(p_profile_id) then raise exception 'blocked' using errcode = '42501'; end if;

  if p_answer = 'found' then
    update public.worker_profiles set status = 'not_looking', is_public = false
     where profile_id = p_profile_id and status <> 'not_looking';
    get diagnostics closed = row_count;
  end if;
  select count(*)::int into open_left from public.worker_profiles
   where profile_id = p_profile_id and is_public and status <> 'not_looking';

  insert into public.worker_looking_checks as c (profile_id, answered_at, answer)
  values (p_profile_id, now(), p_answer)
  on conflict (profile_id) do update set answered_at = now(), answer = excluded.answer;
  update public.notifications set read_at = now()
   where profile_id = p_profile_id and type = 'system' and payload ->> 'kind' = 'still_looking' and read_at is null;

  return jsonb_build_object('answer', p_answer, 'closed', closed, 'open', open_left);
end $$;

-- Javob (ilova: «E'lonlarim»dagi karta) — faqat o'zi uchun
create or replace function public.answer_still_looking(p_answer text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  return public.answer_still_looking_for(auth.uid(), p_answer);
end $$;

revoke execute on function public.ask_still_looking(), public.answer_still_looking_for(uuid, text) from public, anon, authenticated;
grant execute on function public.ask_still_looking(), public.answer_still_looking_for(uuid, text) to service_role;
revoke execute on function public.answer_still_looking(text) from public, anon;
grant execute on function public.answer_still_looking(text) to authenticated, service_role;

-- Har kuni 10:15 (Toshkent, UTC+5) — kechasi xabar bormasin. Telegram yuboruvchi (har daqiqa) bir daqiqada yetkazadi.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('ishuz-still-looking', '15 5 * * *', $job$select public.ask_still_looking();$job$);
  end if;
end $$;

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
  ('0099', 'taklif va shikoyat (feedback jadvali)', to_regclass('public.feedback') is not null),
  ('0100', '«Fikr»: rasm va avtomatik ma''lumot (feedback.context, shot_path)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'feedback' and column_name = 'shot_path')),
  ('0101', 'manzillar faqat lotincha, eski manzillar yo''naltiriladi (slug_history)', to_regclass('public.vacancy_slug_history') is not null)
) as m(migration, tekshiruv, bor)
order by m.migration;
