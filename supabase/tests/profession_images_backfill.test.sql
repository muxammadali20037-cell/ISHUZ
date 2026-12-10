-- 0105 · Barcha kasblarga rasm (to'ldirish rejimi): standart o'chiq; navbat — e'lonlarda ishlatilgani birinchi; tayyori va
-- 3 marta boshqa sabab bilan yiqilgani olinmaydi; yopilgan model xatosi bilan qulflangani — bir marta qayta; o'z sutkalik
-- chegarasi; faqat server chaqiradi.
\set ON_ERROR_STOP on
\set QUIET on

create or replace function pg_temp.ok(p_cond boolean, p_name text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then raise exception 'TEST FAILED: %', p_name; end if;
  raise notice 'ok - %', p_name;
end $$;

begin;
-- standart: o'chiq va chegara 300
select pg_temp.ok((select value = 'false'::jsonb from public.app_settings where key = 'profession_images_backfill'), 'standart: o''chiq');
select pg_temp.ok(public.setting_int('profession_images_backfill_daily', 0) = 300, 'standart chegara: 300');

-- sinov uchun faqat shu kasblar tanlanadigan bo'lsin (tranzaksiya oxirida qaytadi)
update public.profession_nodes set selectable = false where selectable;
insert into public.profession_nodes (id, category_id, name_uz, name_ru, name_en, slug, is_popular, sort_order)
select v.id::uuid, (select id from public.categories order by slug limit 1), v.uz, v.uz, v.uz, v.slug, v.pop, 100
from (values
  ('93050000-0000-0000-0000-0000000000a1', 'Bf kasb A', 'zz-bf-a', false),
  ('93050000-0000-0000-0000-0000000000a2', 'Bf kasb B', 'zz-bf-b', true),
  ('93050000-0000-0000-0000-0000000000a3', 'Bf kasb C', 'zz-bf-c', false),
  ('93050000-0000-0000-0000-0000000000a4', 'Bf kasb D', 'zz-bf-d', false),
  ('93050000-0000-0000-0000-0000000000a5', 'Bf kasb E', 'zz-bf-e', false),
  ('93050000-0000-0000-0000-0000000000a6', 'Bf kasb F', 'zz-bf-f', false)
) as v(id, uz, slug, pop);
-- A — tayyor; D — boshqa sabab bilan 3 marta yiqilgan; E — eski model yopilgani sababli qulflangan; F — e'londa ishlatiladi
insert into public.profession_images (node_id, status, image_url, attempts, last_error, updated_at) values
  ('93050000-0000-0000-0000-0000000000a1', 'ready', 'https://x/a.jpg', 1, null, now()),
  ('93050000-0000-0000-0000-0000000000a4', 'failed', null, 3, 'moderation_reject', now() - interval '1 hour'),
  ('93050000-0000-0000-0000-0000000000a5', 'failed', null, 3, 'provider_http_400_invalid_value', now() - interval '1 hour');
insert into auth.users (id, phone, phone_confirmed_at, raw_user_meta_data) values
  ('93050000-0000-0000-0000-000000000001', '+998909305001', now(), '{"first_name":"Bf"}');
-- (ommaviy e'lon shartlari — telefon, to'lov — bu sinovga aloqasi yo'q: triggerlarsiz qo'yiladi)
set local session_replication_role = replica;
insert into public.worker_profiles (profile_id, profession_node_id, is_public)
values ('93050000-0000-0000-0000-000000000001', '93050000-0000-0000-0000-0000000000a6', true);
set local session_replication_role = origin;
select pg_temp.ok((select is_public from public.worker_profiles where profile_id = '93050000-0000-0000-0000-000000000001'), 'sinov: F kasbli ommaviy e''lon');

-- navbat: F (e'londa) → B (ommabop) → C, E (nom bo'yicha); A (tayyor) va D (qulflangan) — yo'q
select pg_temp.ok(
  (select array_agg(node_id::text order by ord) from public.profession_images_backfill_candidates(10) with ordinality as c(node_id, ord))
  = array['93050000-0000-0000-0000-0000000000a6', '93050000-0000-0000-0000-0000000000a2', '93050000-0000-0000-0000-0000000000a3', '93050000-0000-0000-0000-0000000000a5'],
  'navbat tartibi: e''londa → ommabop → qolgani; tayyor va qulflangan yo''q');
select pg_temp.ok((select count(*) = 2 from public.profession_images_backfill_candidates(2)), 'navbat chegarasi');

-- o'chiq — hech narsa olinmaydi; fon vazifasi ham chaqirmaydi
update public.app_settings set value = 'true'::jsonb where key = 'profession_images_enabled';
select pg_temp.ok(public.claim_profession_image_backfill('93050000-0000-0000-0000-0000000000a2', 'p', 'm') = 'off', 'o''chiq: off');
select pg_temp.ok(public.dispatch_profession_images_backfill_cron() is null, 'o''chiq: fon vazifasi chaqirmaydi');

update public.app_settings set value = 'true'::jsonb where key = 'profession_images_backfill';
update public.app_settings set value = '2'::jsonb where key = 'profession_images_backfill_daily';
delete from public.rate_limits where key like 'profession_images:%';

select pg_temp.ok(public.claim_profession_image_backfill('93050000-0000-0000-0000-0000000000a2', 'p', 'm') = 'ok', 'B: ok');
select pg_temp.ok(public.claim_profession_image_backfill('93050000-0000-0000-0000-0000000000a2', 'p', 'm') = 'busy', 'B yaratilayotganda: busy');
select pg_temp.ok(public.claim_profession_image_backfill('93050000-0000-0000-0000-0000000000a1', 'p', 'm') = 'exists', 'A tayyor: exists');
select pg_temp.ok(public.claim_profession_image_backfill('93050000-0000-0000-0000-0000000000a4', 'p', 'm') = 'too_many', 'D (3 marta boshqa xato): too_many');
select pg_temp.ok(public.claim_profession_image_backfill('93050000-0000-0000-0000-0000000000ff', 'p', 'm') = 'invalid', 'yo''q kasb: invalid');
select pg_temp.ok(public.claim_profession_image_backfill('93050000-0000-0000-0000-0000000000a5', 'p', 'm') = 'ok', 'E (yopilgan model): bir marta qayta — ok');
select pg_temp.ok((select attempts = 4 and status = 'pending' from public.profession_images where node_id = '93050000-0000-0000-0000-0000000000a5'), 'E: urinish 4');
-- E yana yiqilsa — endi qulflanadi
update public.profession_images set status = 'failed', last_error = 'provider_http_400_invalid_value', updated_at = now() - interval '1 hour'
where node_id = '93050000-0000-0000-0000-0000000000a5';
select pg_temp.ok(public.claim_profession_image_backfill('93050000-0000-0000-0000-0000000000a5', 'p', 'm') = 'too_many', 'E qayta yiqildi: too_many');
select pg_temp.ok(not exists (select 1 from public.profession_images_backfill_candidates(10) where node_id = '93050000-0000-0000-0000-0000000000a5'), 'E navbatda yo''q');
-- sutkalik chegara (sinovda 2: B va E olindi)
select pg_temp.ok(public.claim_profession_image_backfill('93050000-0000-0000-0000-0000000000a3', 'p', 'm') = 'daily_limit', 'sutkalik chegara: daily_limit');
select pg_temp.ok(not exists (select 1 from public.profession_images where node_id = '93050000-0000-0000-0000-0000000000a3'), 'chegarada yozuv yaratilmaydi');
-- boshqa limitlar bilan aralashmaydi
select pg_temp.ok(not exists (select 1 from public.rate_limits where key in ('profession_images:day', 'profession_images:admin_day', 'listing_images:day')), 'boshqa hisoblagichlarga tegmaydi');

-- umumiy o'chirgich ham to'xtatadi
update public.app_settings set value = 'false'::jsonb where key = 'profession_images_enabled';
select pg_temp.ok(public.claim_profession_image_backfill('93050000-0000-0000-0000-0000000000a3', 'p', 'm') = 'disabled', 'umumiy o''chiq: disabled');

-- huquqlar: faqat server
select pg_temp.ok(not has_function_privilege('authenticated', 'public.claim_profession_image_backfill(uuid, text, text)', 'execute'), 'authenticated navbat ololmaydi');
select pg_temp.ok(not has_function_privilege('anon', 'public.claim_profession_image_backfill(uuid, text, text)', 'execute'), 'anon navbat ololmaydi');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.profession_images_backfill_candidates(int)', 'execute'), 'authenticated navbatni ko''rmaydi');
select pg_temp.ok(not has_function_privilege('anon', 'public.dispatch_profession_images_backfill_cron()', 'execute'), 'anon fon vazifasini chaqirmaydi');

rollback;
\echo '✓ profession_images_backfill'
