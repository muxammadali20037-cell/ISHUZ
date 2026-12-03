-- 0101 · Manzillar (slug) faqat lotincha; eski manzil saqlanadi va hozirgisiga yo'naltiriladi (faqat ommaga chiqqan narsa).
\set ON_ERROR_STOP on
\set QUIET on

create or replace function pg_temp.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'aal', 'aal2')::text, false);
  execute 'set role authenticated';
end $$;
create or replace function pg_temp.anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, false);
  execute 'set role anon';
end $$;
create or replace function pg_temp.superuser() returns void language plpgsql as $$
begin execute 'reset role'; perform set_config('request.jwt.claims', '', false); end $$;
create or replace function pg_temp.ok(p_cond boolean, p_name text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then raise exception 'TEST FAILED: %', p_name; end if;
  raise notice 'ok - %', p_name;
end $$;
create or replace function pg_temp.fails(p_sql text, p_name text, p_expect text default null) returns void language plpgsql as $$
begin
  begin execute p_sql;
  exception when others then
    if p_expect is not null and sqlstate <> p_expect and position(p_expect in sqlerrm) = 0 then
      raise exception 'TEST FAILED: % — kutilgan %, olingan % (%)', p_name, p_expect, sqlstate, sqlerrm;
    end if;
    raise notice 'ok - % (% %)', p_name, sqlstate, left(sqlerrm, 60); return;
  end;
  raise exception 'TEST FAILED: % — xato kutilgan edi', p_name;
end $$;

begin;

-- transliteratsiya
select pg_temp.ok(public.slugify('Ҳамшира') = 'hamshira', 'o''zbek kirill → lotin');
select pg_temp.ok(public.slugify('Бошланғич синф ўқитувчиси') = 'boshlangich-sinf-oqituvchisi', 'ғ, ў → g, o');
select pg_temp.ok(public.slugify('Кончи (шахтёр)') = 'konchi-shaxtyor', 'рус: ё → yo, ш → sh, х → x');
select pg_temp.ok(public.slugify('Щётка, цех, объект, жилет') = 'shyotka-tsex-obekt-jilet', 'щ, ц, ъ, ж');
select pg_temp.ok(public.slugify('O''qituvchi — g''isht') = 'oqituvchi-gisht', 'tutuq belgisi olib tashlanadi');
select pg_temp.ok(public.slugify('Kassir-konsultant INDEX') = 'kassir-konsultant-index', 'lotin — avvalgidek');
select pg_temp.ok(public.slugify('Café №1') = 'cafe-no1', 'urg''uli lotin harflari (unaccent)');
select pg_temp.ok(public.slugify('Қандолатчи керак') !~ '[^a-z0-9-]', 'faqat [a-z0-9-]');

insert into auth.users (id, phone, phone_confirmed_at, raw_user_meta_data) values
  ('f1010000-0000-0000-0000-00000000000a', '+998901010001', now(), '{"first_name":"Ali","last_name":"A"}');
insert into public.companies (name, created_by) values ('Мухаммадали', 'f1010000-0000-0000-0000-00000000000a');
select pg_temp.ok((select slug from public.companies where created_by = 'f1010000-0000-0000-0000-00000000000a') = 'muxammadali', 'yangi kompaniya — lotin manzil');

insert into public.vacancies (owner_profile_id, company_id, title, category_id, region_id, status, published_at)
select 'f1010000-0000-0000-0000-00000000000a', co.id, 'Сартарош', c.id, r.id, 'active', now()
from public.companies co, public.categories c, public.regions r
where co.created_by = 'f1010000-0000-0000-0000-00000000000a' and c.slug = 'restaurant' and r.slug = 'tashkent_city';
create temp table v as select id, slug from public.vacancies where owner_profile_id = 'f1010000-0000-0000-0000-00000000000a';
grant select on v to anon, authenticated;
select pg_temp.ok((select slug from v) ~ '^sartarosh-muxammadali-toshkent-shahri-[0-9a-f]{6}$', 'yangi e''lon — lotin manzil');

-- eski (kirill) manzilni sun'iy qo'yamiz va qayta yasatamiz — tarixga yoziladi
update public.vacancies set slug = 'сартарош-мухаммадали-' || right((select slug from v), 6) where id = (select id from v);
select pg_temp.ok((select count(*) from public.vacancy_slug_history where vacancy_id = (select id from v)) = 1, 'manzil o''zgarsa — eskisi tarixga');
update public.vacancies set slug = null where id = (select id from v);
select pg_temp.ok((select slug from public.vacancies where id = (select id from v)) = (select slug from v), 'bo''shatilgan manzil qayta lotin yasaladi');
select pg_temp.ok(not exists (select 1 from public.vacancy_slug_history where old_slug = (select slug from v)), 'hozirgi manzil tarixda qolmaydi (aylanma yo''q)');

-- yo'naltirish: mehmon ham oladi; tarix jadvali to'g'ridan-to'g'ri o'qilmaydi
select pg_temp.anon();
select pg_temp.ok(public.vacancy_slug_redirect('сартарош-мухаммадали-' || right((select slug from v), 6)) = (select slug from v), 'eski manzil → hozirgi (mehmon)');
select pg_temp.ok(public.vacancy_slug_redirect('yoq-manzil-000000') is null, 'noma''lum manzil — null');
select pg_temp.fails($$select * from public.vacancy_slug_history$$, 'tarix jadvali mehmonga yopiq', '42501');
select pg_temp.login('f1010000-0000-0000-0000-00000000000a');
select pg_temp.fails($$insert into public.vacancy_slug_history (old_slug, vacancy_id) select 'soxta', id from v$$, 'tarixga sessiyadan yozib bo''lmaydi', '42501');
select pg_temp.superuser();

-- ommaga chiqmagan e'lon (qoralama) — yo'naltirilmaydi
update public.vacancies set published_at = null, status = 'draft' where id = (select id from v);
select pg_temp.anon();
select pg_temp.ok(public.vacancy_slug_redirect('сартарош-мухаммадали-' || right((select slug from v), 6)) is null, 'qoralama — yo''naltirilmaydi');
select pg_temp.superuser();

-- kompaniya: eski manzil → yangisi; bloklangan — yo'q
update public.companies set slug = 'олға' where created_by = 'f1010000-0000-0000-0000-00000000000a';
update public.companies set slug = null where created_by = 'f1010000-0000-0000-0000-00000000000a';
select pg_temp.anon();
select pg_temp.ok(public.company_slug_redirect('олға') = 'muxammadali', 'kompaniya: eski manzil → hozirgi');
select pg_temp.superuser();
update public.companies set is_blocked = true where created_by = 'f1010000-0000-0000-0000-00000000000a';
select pg_temp.anon();
select pg_temp.ok(public.company_slug_redirect('олға') is null, 'bloklangan kompaniya — yo''naltirilmaydi');
select pg_temp.superuser();

rollback;
