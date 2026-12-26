-- 0119 · Ishchi e'loni egasiga kuniga bitta xabar: kasbi va viloyatiga mos yangi vakansiyalar (sayt + davlat bazasi).
-- Aniq kasb (profession_node_id) bo'yicha; kasbi tanlanmagan bo'lsa — soha. To'xtatilgan e'lon, boshqa viloyat, eski e'lon,
-- o'z vakansiyasi hisoblanmaydi; 20 soat ichida qayta yuborilmaydi; foydalanuvchi va anon chaqira olmaydi.
\set ON_ERROR_STOP on
\set QUIET on

create or replace function pg_temp.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'aal', 'aal2')::text, false);
  execute 'set role authenticated';
end $$;
create or replace function pg_temp.service() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, false);
  execute 'set role service_role';
end $$;
create or replace function pg_temp.superuser() returns void language plpgsql as $$
begin execute 'reset role'; perform set_config('request.jwt.claims', '', false); end $$;
create or replace function pg_temp.ok(p_cond boolean, p_name text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then raise exception 'TEST FAILED: %', p_name; end if;
  raise notice 'ok - %', p_name;
end $$;
create or replace function pg_temp.fails(p_sql text, p_name text) returns void language plpgsql as $$
begin
  begin execute p_sql;
  exception when others then raise notice 'ok - % (% %)', p_name, sqlstate, left(sqlerrm, 60); return;
  end;
  raise exception 'TEST FAILED: % — xato kutilgan edi', p_name;
end $$;

begin;
update public.app_settings set value = 'false'::jsonb where key in ('worker_phone_required', 'moderation_enabled');

-- kasb (X) va uning sohasi; boshqa soha (Y) — kasbi tanlanmagan ishchi uchun
create temp table jd_ref as
select (select id from public.profession_nodes where category_id is not null and is_active order by sort_order, slug limit 1) as node_x,
       (select id from public.regions where slug = 'tashkent_city') as r1,
       (select id from public.regions where slug = 'samarkand') as r2;
alter table jd_ref add column cat_x uuid, add column cat_y uuid;
update jd_ref set cat_x = (select category_id from public.profession_nodes where id = node_x);
update jd_ref set cat_y = (select id from public.categories where id <> cat_x and is_active order by sort_order limit 1);
grant select on jd_ref to public;

-- A: kasb X, Toshkent · B: kasbi yo'q, soha Y, Toshkent · C: kasb X, to'xtatilgan · D: kasb X, Samarqand
-- E: ish beruvchi (vakansiya egasi) · F: kasb X, Toshkent, lekin ikkita e'loni bor (bitta xabar)
insert into auth.users (id, phone, phone_confirmed_at, raw_user_meta_data) values
  ('e1190000-0000-0000-0000-00000000000a', '+998901190001', now(), '{"first_name":"Aziz","last_name":"A"}'),
  ('e1190000-0000-0000-0000-00000000000b', '+998901190002', now(), '{"first_name":"Bobur","last_name":"B"}'),
  ('e1190000-0000-0000-0000-00000000000c', '+998901190003', now(), '{"first_name":"Cho''lpon","last_name":"C"}'),
  ('e1190000-0000-0000-0000-00000000000d', '+998901190004', now(), '{"first_name":"Dilshod","last_name":"D"}'),
  ('e1190000-0000-0000-0000-00000000000e', '+998901190005', now(), '{"first_name":"Eldor","last_name":"E"}'),
  ('e1190000-0000-0000-0000-00000000000f', '+998901190006', now(), '{"first_name":"Farrux","last_name":"F"}');

insert into public.worker_profiles (profile_id, is_primary, onboarding_completed_at, is_public, headline, profession_node_id, category_id, region_id)
select p, prim, now(), true, h, node, cat, reg from (values
  ('e1190000-0000-0000-0000-00000000000a'::uuid, true, 'JD-A', (select node_x from jd_ref), (select cat_x from jd_ref), (select r1 from jd_ref)),
  ('e1190000-0000-0000-0000-00000000000b'::uuid, true, 'JD-B', null, (select cat_y from jd_ref), (select r1 from jd_ref)),
  ('e1190000-0000-0000-0000-00000000000c'::uuid, true, 'JD-C', (select node_x from jd_ref), (select cat_x from jd_ref), (select r1 from jd_ref)),
  ('e1190000-0000-0000-0000-00000000000d'::uuid, true, 'JD-D', (select node_x from jd_ref), (select cat_x from jd_ref), (select r2 from jd_ref)),
  ('e1190000-0000-0000-0000-00000000000f'::uuid, true, 'JD-F1', (select node_x from jd_ref), (select cat_x from jd_ref), (select r1 from jd_ref)),
  ('e1190000-0000-0000-0000-00000000000f'::uuid, false, 'JD-F2', (select node_x from jd_ref), (select cat_x from jd_ref), (select r1 from jd_ref))
) as t(p, prim, h, node, cat, reg);
-- moderatsiyadan o'tgan va muddati ochiq (server funksiyalari kabi — ichki rejimda)
select set_config('ishuz.moderation_internal', '1', true), set_config('ishuz.listing_internal', '1', true);
update public.worker_profiles set moderation_state = 'allowed', moderated_version = moderation_version, status = 'active',
  listed_until = now() + interval '20 days' where headline like 'JD-%';
select set_config('ishuz.moderation_internal', '', true), set_config('ishuz.listing_internal', '', true);
update public.worker_profiles set paused_at = now() where headline = 'JD-C';
select pg_temp.ok((select count(*) from public.worker_profiles where headline like 'JD-%' and moderation_state = 'allowed' and listed_until > now()) = 6,
  'tayyorlov: 6 ta e''lon moderatsiyadan o''tgan');

-- davlat bazasi: kasb X — Toshkentda 2 ta yangi, Samarqandda 1 ta yangi, Toshkentda 1 ta eski (10 kun) va 1 ta yopilgan
insert into public.gov_vacancies (group_key, external_id, title, title_lat, company_name, company_lat, region_id, node_id, active, first_seen_at)
select 'jd-test-' || k, k, 'T', 'T', 'C', 'C', reg, (select node_x from jd_ref), act, seen from (values
  (1, (select r1 from jd_ref), true, now() - interval '1 hour'),
  (2, (select r1 from jd_ref), true, now() - interval '2 days'),
  (3, (select r2 from jd_ref), true, now() - interval '3 hours'),
  (4, (select r1 from jd_ref), true, now() - interval '10 days'),
  (5, (select r1 from jd_ref), false, now() - interval '1 hour')
) as t(k, reg, act, seen);
-- bugun bazaga kelgan, lekin 2 oy oldin e'lon qilingan (birinchi yuklashdagi kabi) — «yangi» emas
insert into public.gov_vacancies (group_key, external_id, title, title_lat, company_name, company_lat, region_id, node_id, active, first_seen_at, date_start)
values ('jd-test-7', 7, 'T', 'T', 'C', 'C', (select r1 from jd_ref), (select node_x from jd_ref), true, now() - interval '1 hour', current_date - 60);

-- saytdagi vakansiyalar: E'niki — kasb X Toshkentda; soha Y Toshkentda; A'ning o'zi joylagani (hisoblanmaydi)
insert into public.vacancies (owner_profile_id, title, category_id, profession_node_id, region_id, status, published_at, expires_at)
values
  ('e1190000-0000-0000-0000-00000000000e', 'JD vakansiya X', (select cat_x from jd_ref), (select node_x from jd_ref), (select r1 from jd_ref), 'active', now() - interval '1 hour', now() + interval '20 days'),
  ('e1190000-0000-0000-0000-00000000000e', 'JD vakansiya Y', (select cat_y from jd_ref), null, (select r1 from jd_ref), 'active', now() - interval '1 hour', now() + interval '20 days'),
  ('e1190000-0000-0000-0000-00000000000a', 'JD o''zimniki', (select cat_x from jd_ref), (select node_x from jd_ref), (select r1 from jd_ref), 'active', now() - interval '1 hour', now() + interval '20 days');

-- ---------- huquqlar ----------
select pg_temp.login('e1190000-0000-0000-0000-00000000000a');
select pg_temp.fails('select public.run_worker_job_digest()', 'foydalanuvchi kunlik xabarni ishga tushira olmaydi');
select pg_temp.fails('select * from public.worker_job_digests', 'foydalanuvchi worker_job_digests jadvalini o''qiy olmaydi');

-- ---------- 1-ishga tushirish ----------
select pg_temp.service();
create temp table jd_run1 as select public.run_worker_job_digest() as sent;
select pg_temp.superuser();

create temp table jd_n as
select n.profile_id, n.payload, n.link from public.notifications n
where n.profile_id::text like 'e1190000-%' and n.payload ->> 'kind' = 'job_digest';

select pg_temp.ok((select count(*) from jd_n where profile_id = 'e1190000-0000-0000-0000-00000000000a') = 1, 'A: bitta xabar');
select pg_temp.ok((select (payload ->> 'count')::int = 3 and (payload ->> 'gov')::int = 2 and (payload ->> 'own')::int = 1 from jd_n where profile_id = 'e1190000-0000-0000-0000-00000000000a'),
  'A: 2 ta davlat (Toshkent, yangi, ochiq) + 1 ta sayt vakansiyasi; eski, yopilgan, boshqa viloyat va o''zinikini sanamaydi');
select pg_temp.ok((select link like '/jobs?%region=tashkent_city%' and link like '%profession=%' from jd_n where profile_id = 'e1190000-0000-0000-0000-00000000000a'),
  'A: havola — sayt qidiruvi (kasb + viloyat)');
select pg_temp.ok((select (payload ->> 'count')::int = 1 and (payload ->> 'gov')::int = 0 from jd_n where profile_id = 'e1190000-0000-0000-0000-00000000000b'),
  'B (kasbi yo''q): soha bo''yicha 1 ta sayt vakansiyasi, davlat bazasidan — yo''q');
select pg_temp.ok(not exists (select 1 from jd_n where profile_id = 'e1190000-0000-0000-0000-00000000000c'), 'C: to''xtatilgan e''lon — xabar yo''q');
select pg_temp.ok((select (payload ->> 'count')::int = 1 and link like '/davlat-vakansiyalar?p=%&region=samarkand' from jd_n where profile_id = 'e1190000-0000-0000-0000-00000000000d'),
  'D (Samarqand): 1 ta davlat vakansiyasi, havola — davlat vakansiyalari ro''yxati');
select pg_temp.ok(not exists (select 1 from jd_n where profile_id = 'e1190000-0000-0000-0000-00000000000e'), 'E (ish beruvchi, ishchi e''loni yo''q): xabar yo''q');
select pg_temp.ok((select count(*) from jd_n where profile_id = 'e1190000-0000-0000-0000-00000000000f') = 1, 'F: ikkita e''loni bo''lsa ham bitta xabar');
select pg_temp.ok((select sent from jd_run1) >= 4, '1-ishga tushirish: kamida 4 ta xabar (A, B, D, F)');

-- ---------- 2-ishga tushirish: 20 soat ichida — hech narsa ----------
select pg_temp.service();
select pg_temp.ok(public.run_worker_job_digest() = 0, '20 soat ichida qayta yuborilmaydi');
select pg_temp.superuser();

-- ---------- ertasi kuni: faqat yangi e'lonlar ----------
-- tranzaksiya ichida now() o'zgarmaydi — vaqt o'tganini hamma narsani 22 soat orqaga surib taqlid qilamiz
update public.worker_job_digests set last_sent_at = last_sent_at - interval '22 hours'
where worker_profile_id in (select id from public.worker_profiles where headline like 'JD-%');
update public.gov_vacancies set first_seen_at = first_seen_at - interval '22 hours' where group_key like 'jd-test-%';
update public.vacancies set published_at = published_at - interval '22 hours' where title like 'JD%';
insert into public.gov_vacancies (group_key, external_id, title, title_lat, company_name, company_lat, region_id, node_id, active, first_seen_at)
values ('jd-test-6', 6, 'T', 'T', 'C', 'C', (select r1 from jd_ref), (select node_x from jd_ref), true, now());
select pg_temp.service();
select public.run_worker_job_digest();
select pg_temp.superuser();
select pg_temp.ok((select (payload ->> 'count')::int from public.notifications where profile_id = 'e1190000-0000-0000-0000-00000000000a' and payload ->> 'kind' = 'job_digest' order by created_at desc, id desc limit 1) = 1,
  'ertasi kuni A: faqat bitta yangi davlat vakansiyasi (avvalgilari qayta sanalmaydi)');
select pg_temp.ok((select count(*) from public.notifications where profile_id = 'e1190000-0000-0000-0000-00000000000d' and payload ->> 'kind' = 'job_digest') = 1,
  'ertasi kuni D: yangi e''lon yo''q — yangi xabar ham yo''q');

rollback;
\echo '✓ worker_job_digest'
