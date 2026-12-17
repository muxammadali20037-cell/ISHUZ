-- 0111 · Xizmatlar katalogi: bo'limlar, aniq xizmatlar, qidiruv reytingi, qidiruv statistikasi va admin tuzatishi.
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

-- U: usta · M: mijoz · A: admin (categories.manage)
insert into auth.users (id, phone, phone_confirmed_at, raw_user_meta_data) values
  ('c1110000-0000-0000-0000-00000000000a', '+998909111001', now(), '{"first_name":"Usta","last_name":"U"}'),
  ('c1110000-0000-0000-0000-00000000000b', '+998909111002', now(), '{"first_name":"Mijoz","last_name":"M"}'),
  ('c1110000-0000-0000-0000-00000000000c', '+998909111003', now(), '{"first_name":"Admin","last_name":"A"}');
insert into public.admin_users (profile_id, role) values ('c1110000-0000-0000-0000-00000000000c', 'admin');
delete from public.master_listings where is_demo;

-- ===== 1. Katalog: 16 bo'lim + «Boshqa», har tur bo'limda, xizmatlar 4 tilda =====
select pg_temp.ok((select count(*) from public.master_groups) = 17, '17 bo''lim (A–P + Boshqa)');
select pg_temp.ok(not exists (select 1 from public.master_categories where group_id is null), 'har tur biror bo''limda');
select pg_temp.ok((select count(*) from public.master_categories where slug in ('health', 'errands', 'pets', 'rental', 'security')) = 5, 'yangi 5 tur qo''shildi');
select pg_temp.ok((select count(*) from public.master_services) >= 250, 'kamida 250 ta xizmat');
select pg_temp.ok(not exists (select 1 from public.master_services where name_oz !~ '[А-Яа-яЎўҚқҒғҲҳ]' and name_uz !~ '^[A-Z]{2,}'), 'kirill nomlari to''ldirilgan');
select pg_temp.ok((select licensed from public.master_categories where slug = 'health'), 'tibbiy tur — litsenziyali');
select pg_temp.ok((select s.licensed from public.master_services s join public.master_categories c on c.id = s.category_id where c.slug = 'pets' and s.slug = 'vet'), 'veterinar — litsenziyali');

-- ===== 2. Huquqlar: hamma o'qiydi, faqat admin yozadi; statistika — faqat admin =====
select pg_temp.anon();
select pg_temp.ok((select count(*) from public.master_services) >= 250, 'mehmon xizmatlarni ko''radi');
select pg_temp.fails($$insert into public.master_groups (slug, name_uz, name_ru, name_en, name_oz) values ('xx', 'X x', 'X x', 'X x', 'X x')$$, 'mehmon bo''lim qo''sha olmaydi');
select pg_temp.login('c1110000-0000-0000-0000-00000000000b');
with u as (update public.master_services set name_uz = 'Buzildi' where slug = 'taps' returning 1)
select pg_temp.ok(count(*) = 0, 'oddiy foydalanuvchi xizmatni o''zgartira olmaydi (RLS: 0 qator)') from u;
select pg_temp.ok((select count(*) from public.master_search_logs) = 0, 'oddiy foydalanuvchi statistikani ko''rmaydi');
select pg_temp.fails($$insert into public.master_search_logs (query, source) values ('soxta', 'none')$$, 'brauzer statistikaga yoza olmaydi', '42501');

-- ===== 3. Qidiruv: xizmat mosligi yuqorida, tuman — birinchi, faqat faol e'lonlar, litsenziya belgisi =====
select pg_temp.superuser();
insert into public.master_listings (owner_profile_id, category_id, slug, display_name, title, description, experience_years, services,
  region_id, district_id, phone, phone_public, price_from, price_negotiable, status, published_at, rating_avg, rating_count) values
  ('c1110000-0000-0000-0000-00000000000a', (select id from public.master_categories where slug = 'plumber'), 'santex-kran', 'Usta 1', 'Santexnik',
   'Har qanday santexnika ishlari', 5, array['Kran va smesitel'], (select id from public.regions where slug = 'tashkent_city'), null,
   '+998901110001', true, 100000, false, 'active', now() - interval '3 days', 4.9, 7),
  ('c1110000-0000-0000-0000-00000000000a', (select id from public.master_categories where slug = 'plumber'), 'santex-boshqa', 'Usta 2', 'Santexnik',
   'Quvur o''tkazaman', 2, array['Quvur o''tkazish'], (select id from public.regions where slug = 'tashkent_city'),
   (select id from public.districts where region_id = (select id from public.regions where slug = 'tashkent_city') order by sort_order limit 1),
   '+998901110002', true, null, true, 'active', now() - interval '1 day', null, 0),
  ('c1110000-0000-0000-0000-00000000000a', (select id from public.master_categories where slug = 'health'), 'hamshira-1', 'Usta 3', 'Hamshira',
   'Uyga borib ukol qilaman', 8, array['Ukol va tomchi (malakali)'], (select id from public.regions where slug = 'tashkent_city'), null,
   '+998901110003', true, null, true, 'active', now(), null, 0),
  ('c1110000-0000-0000-0000-00000000000a', (select id from public.master_categories where slug = 'plumber'), 'santex-yashirin', 'Usta 4', 'Kran ustasi',
   'Kran almashtiraman', 1, array['Kran va smesitel'], (select id from public.regions where slug = 'tashkent_city'), null,
   '+998901110004', true, null, true, 'hidden', now(), null, 0);

select pg_temp.anon();
select pg_temp.ok((select slug from public.master_search(p_terms => array['kran va smesitel', 'kran']) limit 1) = 'santex-kran', 'xizmat mosi birinchi');
select pg_temp.ok((select count(*) from public.master_search(p_terms => array['kran va smesitel'])) = 1, 'tur tanlanmasa — faqat mos e''lonlar (yashiringani yo''q)');
select pg_temp.ok((select count(*) from public.master_search(p_category => (select id from public.master_categories where slug = 'plumber'), p_terms => array['kran'])) = 2,
  'tur tanlansa — turdagi barcha faol e''lonlar (mosi yuqorida)');
select pg_temp.ok((select slug from public.master_search(p_category => (select id from public.master_categories where slug = 'plumber'),
  p_district => (select id from public.districts where region_id = (select id from public.regions where slug = 'tashkent_city') order by sort_order limit 1)) limit 1) = 'santex-boshqa',
  'tanlangan tumandagi usta birinchi');
select pg_temp.ok((select count(*) from public.master_search(p_price_max => 150000)) = 1, 'narx filtri: faqat narxi ko''rsatilgan va chegaradan past');
select pg_temp.ok((select count(*) from public.master_search(p_min_rating => 4.5)) = 1, 'reyting filtri');
select pg_temp.ok((select licensed from public.master_search(p_query => 'hamshira') limit 1), 'tibbiy xizmat — «Malakasi tekshirilmagan» belgisi');
select pg_temp.ok(not (select licensed from public.master_search(p_terms => array['kran']) limit 1), 'oddiy xizmatda belgi yo''q');
select pg_temp.ok((select count(*) from public.master_search(p_query => 'umuman yo''q narsa')) = 0, 'topilmasa — bo''sh (soxta natija yo''q)');

-- ===== 4. Statistika va AI xatosini tuzatish =====
select pg_temp.superuser();
insert into public.master_search_logs (query, source, service_id, category_id, result_count)
select 'Kranimdan  suv oqyapti', 'ai', null, (select id from public.master_categories where slug = 'other'), 0;
insert into public.master_search_logs (query, source, service_id, result_count)
select 'kran', 'dictionary', s.id, 1 from public.master_services s join public.master_categories c on c.id = s.category_id
cross join generate_series(1, 3) where c.slug = 'plumber' and s.slug = 'taps';

select pg_temp.anon();
select pg_temp.ok((select count(*) from public.master_popular_services()) = 1, 'ko''p qidirilgan: 3 martadan ko''pi ko''rinadi');

select pg_temp.login('c1110000-0000-0000-0000-00000000000b');
select pg_temp.fails($$select public.master_search_log_correct((select max(id) from public.master_search_logs), null, null)$$, 'oddiy foydalanuvchi tuzata olmaydi', '42501');

select pg_temp.login('c1110000-0000-0000-0000-00000000000c');
select pg_temp.ok((select count(*) from public.master_search_logs) = 4, 'admin statistikani ko''radi');
select public.master_search_log_correct(
  (select id from public.master_search_logs where source = 'ai'), null,
  (select s.id from public.master_services s join public.master_categories c on c.id = s.category_id where c.slug = 'plumber' and s.slug = 'leak'));
select pg_temp.ok((select corrected_category_id = (select id from public.master_categories where slug = 'plumber') from public.master_search_logs where source = 'ai'),
  'tuzatish saqlandi (tur xizmatdan olinadi)');
select pg_temp.ok((select 'kranimdan suv oqyapti' = any (synonyms) from public.master_services s join public.master_categories c on c.id = s.category_id
  where c.slug = 'plumber' and s.slug = 'leak'), 'so''rov xizmat sinonimlariga qo''shildi (kichik harf, bitta bo''shliq)');
select public.master_search_log_correct((select id from public.master_search_logs where source = 'ai'), null,
  (select s.id from public.master_services s join public.master_categories c on c.id = s.category_id where c.slug = 'plumber' and s.slug = 'leak'));
select pg_temp.ok((select count(*) from public.master_services s join public.master_categories c on c.id = s.category_id, unnest(s.synonyms) x
  where c.slug = 'plumber' and s.slug = 'leak' and x = 'kranimdan suv oqyapti') = 1, 'sinonim ikki marta qo''shilmaydi');

rollback;
