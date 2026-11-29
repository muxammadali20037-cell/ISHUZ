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
