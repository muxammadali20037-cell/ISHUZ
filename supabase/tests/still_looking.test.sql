-- 0104 · «Hali ish qidiryapsizmi?»: ochiq ishchi e'loni 14 kundan eski bo'lsa — egasiga bitta savol (bir nechta e'lon
-- bo'lsa ham); «Ha» — e'lonlar turadi; «Ishga joylashdim» — hammasi yopiladi; javob bo'lmasa — hech narsa o'chmaydi.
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
update public.app_settings set value = 'false'::jsonb where key in ('worker_phone_required', 'moderation_enabled');
select pg_temp.ok((select value = '14'::jsonb from public.app_settings where key = 'still_looking_days'), 'sozlama bor: still_looking_days = 14');

-- A: ikkita ochiq e'lon, ikkalasi ham eski · B: bitta yangi e'lon · C: eski e'lon, lekin bloklangan
-- D: eski e'lon, lekin "ish qidirmayapman" · E: eski e'lon + kecha qo'shgan yangisi
insert into auth.users (id, phone, phone_confirmed_at, raw_user_meta_data) values
  ('e1040000-0000-0000-0000-00000000000a', '+998901040001', now(), '{"first_name":"Aziz","last_name":"A"}'),
  ('e1040000-0000-0000-0000-00000000000b', '+998901040002', now(), '{"first_name":"Bobur","last_name":"B"}'),
  ('e1040000-0000-0000-0000-00000000000c', '+998901040003', now(), '{"first_name":"Cho''lpon","last_name":"C"}'),
  ('e1040000-0000-0000-0000-00000000000d', '+998901040004', now(), '{"first_name":"Dilshod","last_name":"D"}'),
  ('e1040000-0000-0000-0000-00000000000e', '+998901040005', now(), '{"first_name":"Eldor","last_name":"E"}');

insert into public.worker_profiles (profile_id, is_primary, onboarding_completed_at, is_public, headline) values
  ('e1040000-0000-0000-0000-00000000000a', true, now(), true, 'SL-A1'),
  ('e1040000-0000-0000-0000-00000000000a', false, now(), true, 'SL-A2'),
  ('e1040000-0000-0000-0000-00000000000b', true, now(), true, 'SL-B1'),
  ('e1040000-0000-0000-0000-00000000000c', true, now(), true, 'SL-C1'),
  ('e1040000-0000-0000-0000-00000000000d', true, now(), true, 'SL-D1'),
  ('e1040000-0000-0000-0000-00000000000e', true, now(), true, 'SL-E1'),
  ('e1040000-0000-0000-0000-00000000000e', false, now(), true, 'SL-E2');
update public.worker_profiles set created_at = now() - interval '20 days', moderated_at = null
 where headline in ('SL-A1', 'SL-A2', 'SL-C1', 'SL-D1', 'SL-E1');
update public.worker_profiles set created_at = now() - interval '2 days' where headline in ('SL-B1');
update public.worker_profiles set created_at = now() - interval '1 day' where headline in ('SL-E2');
update public.worker_profiles set status = 'not_looking', is_public = false where headline = 'SL-D1';
update public.profiles set is_blocked = true where id = 'e1040000-0000-0000-0000-00000000000c';
select pg_temp.ok((select count(*) from public.worker_profiles where headline like 'SL-%' and is_public) = 6, 'tayyorlov: 6 ta ochiq e''lon');
-- qolgani — prod'dagidek: moderatsiya va telefon talabi yoqiq (e'lonni yopish ularga to'qnashmasin)
update public.app_settings set value = 'true'::jsonb where key in ('worker_phone_required', 'moderation_enabled');

-- huquqlar: savol berish va boshqaning nomidan javob — faqat server
select pg_temp.login('e1040000-0000-0000-0000-00000000000a');
select pg_temp.fails($$select public.ask_still_looking()$$, 'foydalanuvchi savol yubora olmaydi', '42501');
select pg_temp.fails($$select public.answer_still_looking_for('e1040000-0000-0000-0000-00000000000b', 'found')$$, 'boshqaning nomidan javob yo''q', '42501');
select pg_temp.fails($$insert into public.worker_looking_checks (profile_id, answered_at, answer) values (auth.uid(), now(), 'looking')$$, 'jadvalga to''g''ridan-to''g''ri yozib bo''lmaydi', '42501');
select pg_temp.anon();
select pg_temp.fails($$select public.answer_still_looking('looking')$$, 'mehmon javob bera olmaydi', '42501');
select pg_temp.superuser();

-- 1-kun: faqat A so'raladi (B — yangi, C — bloklangan, D — yopiq, E — kecha yangi e'lon qo'shgan)
select pg_temp.service();
select pg_temp.ok(public.ask_still_looking() = 1, 'savol: faqat bitta odamga');
select pg_temp.superuser();
select pg_temp.ok((select count(*) from public.notifications where payload ->> 'kind' = 'still_looking' and profile_id::text like 'e1040000-%') = 1, 'bitta xabar (A ning ikkita e''loni bo''lsa ham)');
select pg_temp.ok((select (payload ->> 'count')::int = 2 and link = '/cabinet/elonlar' from public.notifications where payload ->> 'kind' = 'still_looking' and profile_id = 'e1040000-0000-0000-0000-00000000000a'), 'xabarda e''lonlar soni (2) va «E''lonlarim» havolasi');
select pg_temp.ok((select asked_at is not null and answered_at is null and asked_count = 1 from public.worker_looking_checks where profile_id = 'e1040000-0000-0000-0000-00000000000a'), 'A: savol vaqti yozildi');
select pg_temp.service();
select pg_temp.ok(public.ask_still_looking() = 0, 'ertasi kuni qayta so''ralmaydi');
select pg_temp.superuser();

-- egasi faqat o'zinikini ko'radi
select pg_temp.login('e1040000-0000-0000-0000-00000000000a');
select pg_temp.ok((select count(*) from public.worker_looking_checks) = 1, 'A o''z savolini ko''radi');
select pg_temp.superuser();
select pg_temp.login('e1040000-0000-0000-0000-00000000000b');
select pg_temp.ok((select count(*) from public.worker_looking_checks) = 0, 'B boshqaning savolini ko''rmaydi');
select pg_temp.superuser();

-- A ilovada: «Ha, qidiryapman» — e'lonlar turadi, xabar o'qilgan
select pg_temp.login('e1040000-0000-0000-0000-00000000000a');
select pg_temp.fails($$select public.answer_still_looking('maybe')$$, 'noto''g''ri javob rad etiladi', '22023');
select pg_temp.ok((select r ->> 'answer' = 'looking' and (r ->> 'closed')::int = 0 and (r ->> 'open')::int = 2 from (select public.answer_still_looking('looking') r) x), '«Ha»: hech narsa yopilmaydi, 2 ta e''lon ochiq');
select pg_temp.superuser();
select pg_temp.ok((select count(*) from public.worker_profiles where headline in ('SL-A1', 'SL-A2') and is_public and status <> 'not_looking') = 2, '«Ha»dan keyin e''lonlar qidiruvda');
select pg_temp.ok((select read_at is not null from public.notifications where payload ->> 'kind' = 'still_looking' and profile_id = 'e1040000-0000-0000-0000-00000000000a'), '«Ha»dan keyin xabar o''qilgan');
select pg_temp.ok((select answer = 'looking' and answered_at >= asked_at from public.worker_looking_checks where profile_id = 'e1040000-0000-0000-0000-00000000000a'), 'javob yozildi');
select pg_temp.service();
select pg_temp.ok(public.ask_still_looking() = 0, 'javobdan keyin 14 kun so''ralmaydi');
select pg_temp.superuser();

-- 15 kundan keyin (javob yo'q edi deb faraz): yana so'raladi, avvalgi o'qilmagan xabar o'qilgan bo'ladi
update public.worker_looking_checks set asked_at = now() - interval '30 days', answered_at = null, answer = null
 where profile_id = 'e1040000-0000-0000-0000-00000000000a';
update public.notifications set read_at = null where payload ->> 'kind' = 'still_looking' and profile_id = 'e1040000-0000-0000-0000-00000000000a';
select pg_temp.service();
select pg_temp.ok(public.ask_still_looking() = 1, 'javob bo''lmasa — 14 kundan keyin yana so''raladi');
select pg_temp.superuser();
select pg_temp.ok((select count(*) from public.notifications where payload ->> 'kind' = 'still_looking' and profile_id = 'e1040000-0000-0000-0000-00000000000a' and read_at is null) = 1, 'qo''ng''iroqchada bitta o''qilmagan savol');
select pg_temp.ok((select asked_count = 2 from public.worker_looking_checks where profile_id = 'e1040000-0000-0000-0000-00000000000a'), 'savollar soni: 2');
select pg_temp.ok((select count(*) from public.worker_profiles where headline in ('SL-A1', 'SL-A2') and is_public) = 2, 'javob bo''lmasa ham e''lonlar o''chmaydi');

-- Telegram tugmasi (server): «Ishga joylashdim» — A ning ikkala e'loni yopiladi, boshqalarga tegmaydi
select pg_temp.service();
select pg_temp.ok((select r ->> 'answer' = 'found' and (r ->> 'closed')::int = 2 and (r ->> 'open')::int = 0
  from (select public.answer_still_looking_for('e1040000-0000-0000-0000-00000000000a', 'found') r) x), '«Ishga joylashdim»: 2 ta e''lon yopildi');
select pg_temp.superuser();
select pg_temp.ok((select count(*) from public.worker_profiles where headline in ('SL-A1', 'SL-A2') and not is_public and status = 'not_looking') = 2, 'A ning e''lonlari qidiruvdan chiqdi');
select pg_temp.ok((select count(*) from public.worker_profiles where headline in ('SL-B1', 'SL-E1', 'SL-E2') and is_public) = 3, 'boshqalarning e''lonlariga tegilmadi');
select pg_temp.ok((select count(*) from public.notifications where payload ->> 'kind' = 'still_looking' and profile_id = 'e1040000-0000-0000-0000-00000000000a' and read_at is null) = 0, 'javobdan keyin o''qilmagan savol yo''q');
select pg_temp.service();
select pg_temp.ok((select (public.answer_still_looking_for('e1040000-0000-0000-0000-00000000000a', 'found') ->> 'closed')::int) = 0, 'qayta bosilsa — hech narsa o''zgarmaydi');
select pg_temp.fails($$select public.answer_still_looking_for('e1040000-0000-0000-0000-00000000000c', 'found')$$, 'bloklangan hisob javob bera olmaydi', 'blocked');
select pg_temp.ok(public.ask_still_looking() = 0, 'yopilgan e''lon egasidan so''ralmaydi');
select pg_temp.superuser();

-- kunlik vazifa ro'yxatda (pg_cron bo'lsa)
do $$
begin
  if to_regclass('cron.job') is not null then
    perform pg_temp.ok(exists (select 1 from cron.job where jobname = 'ishuz-still-looking' and command like '%ask_still_looking%'), 'kunlik vazifa: ishuz-still-looking');
  else
    raise notice 'ok - pg_cron yo''q (lokal) — kunlik vazifa tekshirilmadi';
  end if;
end $$;

rollback;
\echo '✓ «Hali ish qidiryapsizmi?» (0104) testlari o''tdi'
