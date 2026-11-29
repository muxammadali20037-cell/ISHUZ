-- ISH TOPDIM · prod bazani yangilash: 0096…0096 migratsiyalari BITTA faylda (1 ta).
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

-- ═══════════════ 0096_rls_initplan_rest.sql ═══════════════
-- 0096: RLS tezligi — 13 ta siyosatda auth.uid() (va is_admin(), is_active_user(), has_admin_permission(...))
-- har bir QATOR uchun qayta hisoblanardi (Supabase maslahatchisi: auth_rls_initplan). `(select auth.uid())` ko'rinishida
-- so'rov boshida BIR MARTA hisoblanadi (initplan) — 0055 dagi kabi. Mantiq aynan o'sha: faqat chaqiruvlar
-- `(select …)` ichiga olindi; qatorga bog'liq funksiyalar (is_company_member(company_id), can_view_worker(id),
-- manages_vacancy(id), is_company_admin(company_id)) o'zgarmaydi. Jadval, ustun, ma'lumot o'zgarmaydi; qayta ishga
-- tushirsa xavfsiz (alter policy). Test: supabase/tests/rls_initplan.test.sql — public sxemada o'ralmagan auth.uid()
-- faqat quyidagi 5 ta istisnoda qolishi mumkin (yangi siyosat ham shu qoidaga bo'ysunadi).
--
-- ISTISNO (ataylab o'zgartirilmadi): o'z jadvaliga murojaat qiladigan jadvallarning SELECT siyosatlari —
-- vacancies_read_own, worker_profiles_read, employer_profiles_read, contacts_own (profile_contacts), company_members_read.
-- Bu jadvallarning UPDATE siyosati o'sha jadvalni ichki so'rov bilan o'qiydi; ichki o'qishga SELECT siyosatlari qo'llanadi.
-- Agar SELECT siyosatida ichki so'rov (`(select …)`) bo'lsa, Postgres "infinite recursion detected in policy" xatosini
-- beradi (sinovda aynan shu chiqdi: vacancies paid_until UPDATE). Shuning uchun ular ichki so'rovsiz qoladi.
--
-- Qo'shimcha: uchta kam chaqiriladigan funksiyaga search_path (function_search_path_mutable). normalize_search_text va
-- profession_relation ataylab qoldirildi: ular IMMUTABLE SQL, har qatorda chaqiriladi va inline qilinadi — SET qo'shilsa
-- inline o'chadi va har chaqiruvda sozlama saqlanib-tiklanadi (sekinlashadi); SECURITY INVOKER, xavf yo'q.

-- profiles
alter policy profiles_update_own on public.profiles
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and is_blocked = (select p.is_blocked from public.profiles p where p.id = (select auth.uid())));

-- profile_contacts
alter policy contacts_update_own on public.profile_contacts
  using (profile_id = (select auth.uid()))
  with check (
    profile_id = (select auth.uid())
    and not (phone is distinct from (select c.phone from public.profile_contacts c where c.profile_id = (select auth.uid())))
    and not (phone_verified_at is distinct from (select c.phone_verified_at from public.profile_contacts c where c.profile_id = (select auth.uid())))
  );

-- profile_interests
alter policy profile_interests_own_select on public.profile_interests
  using (profile_id = (select auth.uid()));

-- worker_profiles
alter policy worker_profiles_insert on public.worker_profiles
  with check (profile_id = (select auth.uid()) and (select public.is_active_user()) and promoted_until is null);
alter policy worker_profiles_update on public.worker_profiles
  using (profile_id = (select auth.uid()))
  with check (
    profile_id = (select auth.uid())
    and (select public.is_active_user())
    and not (views_count is distinct from (select w.views_count from public.worker_profiles w where w.id = worker_profiles.id))
    and not (completeness is distinct from (select w.completeness from public.worker_profiles w where w.id = worker_profiles.id))
    and not (promoted_until is distinct from (select w.promoted_until from public.worker_profiles w where w.id = worker_profiles.id))
  );

-- worker_listing_phones
alter policy worker_listing_phones_own on public.worker_listing_phones
  using (exists (select 1 from public.worker_profiles w where w.id = worker_listing_phones.worker_id and w.profile_id = (select auth.uid())))
  with check (
    not (select public.is_blocked((select auth.uid())))
    and exists (select 1 from public.worker_profiles w where w.id = worker_listing_phones.worker_id and w.profile_id = (select auth.uid()))
  );

-- listing_images
alter policy listing_images_read_own on public.listing_images
  using (owner_profile_id = (select auth.uid()));

-- companies / company_members
alter policy companies_insert on public.companies
  with check (
    created_by = (select auth.uid()) and (select public.is_active_user())
    and verification_status = 'unverified'::public.verification_status and verified_at is null and not is_blocked
  );
alter policy company_members_delete on public.company_members
  using (
    (public.is_company_admin(company_id) and role <> 'owner'::public.company_member_role)
    or (profile_id = (select auth.uid()) and role <> 'owner'::public.company_member_role)
  );

-- employer_profiles
alter policy employer_profiles_insert on public.employer_profiles
  with check (
    profile_id = (select auth.uid()) and (select public.is_active_user())
    and verification_status = 'unverified'::public.verification_status
    and (company_id is null or public.is_company_member(company_id))
  );
alter policy employer_profiles_update on public.employer_profiles
  using (profile_id = (select auth.uid()))
  with check (
    profile_id = (select auth.uid()) and (select public.is_active_user())
    and not (verification_status is distinct from (select e.verification_status from public.employer_profiles e where e.profile_id = (select auth.uid())))
    and (company_id is null or public.is_company_member(company_id))
  );

-- vacancies
alter policy vacancies_insert on public.vacancies
  with check (
    owner_profile_id = (select auth.uid()) and status = 'draft'::public.vacancy_status and (select public.is_active_user())
    and not is_featured and featured_until is null and not requires_review and moderation_note is null
    and published_at is null and expires_at is null and paid_until is null and views_count = 0 and applications_count = 0
    and (company_id is null or exists (
      select 1 from public.company_members m
      where m.company_id = vacancies.company_id and m.profile_id = (select auth.uid())
        and m.role = any (array['owner'::public.company_member_role, 'admin'::public.company_member_role, 'recruiter'::public.company_member_role])
    ))
  );

-- conversation_members
alter policy conversation_members_update_own on public.conversation_members
  using (profile_id = (select auth.uid()))
  with check (
    profile_id = (select auth.uid())
    and not (is_blocked is distinct from (select m.is_blocked from public.conversation_members m where m.conversation_id = conversation_members.conversation_id and m.profile_id = (select auth.uid())))
    and not (last_read_at is distinct from (select m.last_read_at from public.conversation_members m where m.conversation_id = conversation_members.conversation_id and m.profile_id = (select auth.uid())))
  );

-- search_path (kam chaqiriladigan funksiyalar)
alter function public.moderation_internal() set search_path = public, pg_temp;
alter function public.payme_error(integer, text, text, text, text) set search_path = public, pg_temp;
alter function public.trg_master_listing_touch() set search_path = public, pg_temp;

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
