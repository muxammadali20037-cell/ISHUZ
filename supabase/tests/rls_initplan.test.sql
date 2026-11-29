-- 0055 + 0096: public sxemadagi RLS siyosatlarida auth.uid() `(select auth.uid())` ko'rinishida — so'rov boshida bir marta
-- hisoblanadi (initplan), har qatorda emas (Supabase maslahatchisi: auth_rls_initplan). Yangi siyosat qo'shganda ham shu
-- qoida, aks holda bu test yiqiladi.
-- ISTISNO — o'z jadvaliga ichki so'rov bilan murojaat qiladigan jadvallarning SELECT siyosatlari: ularda ichki so'rov
-- bo'lsa Postgres "infinite recursion detected in policy" beradi (0096 izohi). Ular ichki so'rovsiz qolishi SHART.
\set ON_ERROR_STOP on
\set QUIET on

create or replace function pg_temp.ok(p_cond boolean, p_name text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then raise exception 'TEST FAILED: %', p_name; end if;
  raise notice 'ok - %', p_name;
end $$;

do $$
declare
  bad text;
begin
  -- pg_policies matnida o'ralgan chaqiruv "SELECT auth.uid() AS uid" ko'rinishida bo'ladi
  select string_agg(tablename || '.' || policyname, ', ' order by tablename, policyname) into bad
  from (
    select tablename, policyname, coalesce(qual, '') || ' ' || coalesce(with_check, '') as t
    from pg_policies where schemaname = 'public'
  ) p
  where (length(t) - length(replace(t, 'auth.uid()', ''))) / length('auth.uid()')
     <> (length(t) - length(replace(t, 'SELECT auth.uid()', ''))) / length('SELECT auth.uid()')
    and (tablename, policyname) not in (
      ('vacancies', 'vacancies_read_own'), ('worker_profiles', 'worker_profiles_read'),
      ('employer_profiles', 'employer_profiles_read'), ('profile_contacts', 'contacts_own'),
      ('company_members', 'company_members_read'));
  if bad is not null then
    raise exception 'TEST FAILED: o''ralmagan auth.uid() (har qatorda hisoblanadi) — %', bad;
  end if;
  raise notice 'ok - public siyosatlarida o''ralmagan auth.uid() yo''q';
end $$;

-- istisnolar ichki so'rovsiz qolishi shart (aks holda UPDATE'da cheksiz rekursiya)
select pg_temp.ok(
  (select count(*) = 5 from pg_policies
   where schemaname = 'public'
     and (tablename, policyname) in (('vacancies', 'vacancies_read_own'), ('worker_profiles', 'worker_profiles_read'),
       ('employer_profiles', 'employer_profiles_read'), ('profile_contacts', 'contacts_own'), ('company_members', 'company_members_read'))
     and coalesce(qual, '') !~* '\mselect\M'),
  'istisno SELECT siyosatlarida ichki so''rov yo''q (rekursiya xavfi)');

-- 0096 dagi siyosatlarda argumentsiz yordamchilar ham o'ralgan (har bir chaqiruv "SELECT <fn>(" bilan boshlanadi)
create or replace function pg_temp.n(t text, s text) returns int language sql immutable as $$
  select (length(t) - length(replace(t, s, ''))) / length(s)
$$;
select pg_temp.ok(
  (select count(*) = 0 from (
     select coalesce(qual, '') || ' ' || coalesce(with_check, '') as t from pg_policies
     where schemaname = 'public'
       and policyname in ('companies_insert', 'employer_profiles_insert', 'employer_profiles_update', 'worker_profiles_insert',
                          'worker_profiles_update', 'vacancies_insert', 'worker_listing_phones_own')
   ) p
   where pg_temp.n(t, 'is_admin()') <> pg_temp.n(t, 'SELECT is_admin()')
      or pg_temp.n(t, 'is_active_user()') <> pg_temp.n(t, 'SELECT is_active_user()')
      or pg_temp.n(t, 'has_admin_permission(') <> pg_temp.n(t, 'SELECT has_admin_permission(')
      or pg_temp.n(t, 'is_blocked(') <> pg_temp.n(t, 'SELECT is_blocked(')),
  '0096: is_admin / is_active_user / has_admin_permission / is_blocked — (select …) ichida');

-- search_path: kam chaqiriladigan uchta funksiya
select pg_temp.ok(
  (select count(*) = 3 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('moderation_internal', 'payme_error', 'trg_master_listing_touch')
     and array_to_string(p.proconfig, ',') like 'search_path=%'),
  '0096: moderation_internal, payme_error, trg_master_listing_touch — search_path belgilangan');
