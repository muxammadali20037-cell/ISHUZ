-- 0105 · rasm modeli yopilgani sababli to'xtagan rasmlar qayta navbatga: faqat 'provider_http_400_invalid_value' bilan
-- failed bo'lganlar; tayyor rasm va boshqa xatolar o'zgarmaydi.
\set ON_ERROR_STOP on
\set QUIET on

create or replace function pg_temp.ok(p_cond boolean, p_name text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then raise exception 'TEST FAILED: %', p_name; end if;
  raise notice 'ok - %', p_name;
end $$;

begin;
-- uchta kasb: model xatosi (qulflangan), boshqa xato (moderatsiya), tayyor rasm
with n as (select id, row_number() over (order by id) r from public.profession_nodes where selectable limit 3)
insert into public.profession_images (node_id, status, image_url, attempts, last_error, updated_at)
select id,
  case r when 3 then 'ready' else 'failed' end,
  case r when 3 then 'https://cdn.example/ready.jpg' end,
  case r when 3 then 1 else 3 end,
  case r when 1 then 'provider_http_400_invalid_value' when 2 then 'moderation_reject' end,
  now()
from n
on conflict (node_id) do update set status = excluded.status, image_url = excluded.image_url, attempts = excluded.attempts, last_error = excluded.last_error;

\ir ../migrations/0105_image_model_retry.sql

select pg_temp.ok((select count(*) from public.profession_images where last_error = 'provider_http_400_invalid_value' and status = 'failed' and attempts = 0) >= 1, 'model xatosi bilan qulflangan kasb rasmi — urinishlar 0');
select pg_temp.ok((select attempts = 3 from public.profession_images where last_error = 'moderation_reject' order by updated_at desc limit 1), 'boshqa xato (moderatsiya) — o''zgarmaydi');
select pg_temp.ok((select attempts = 1 and status = 'ready' from public.profession_images where image_url = 'https://cdn.example/ready.jpg'), 'tayyor rasm — o''zgarmaydi');
-- qayta navbat: admin bo'lmagan foydalanuvchi ham endi claim qila oladi (too_many emas)
select pg_temp.ok(
  (select public.claim_profession_image_by(node_id, (select id from public.profiles limit 1), 'p', 'gpt-image-2.6-flare') <> 'too_many'
   from public.profession_images where last_error = 'provider_http_400_invalid_value' limit 1) or not exists (select 1 from public.profiles),
  'qayta yaratish mumkin (too_many emas)');
rollback;
\echo '✓ rasm modeli qayta navbat (0105) testlari o''tdi'
