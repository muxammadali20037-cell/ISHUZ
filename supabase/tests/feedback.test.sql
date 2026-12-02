-- 0099 · Taklif va shikoyat: yozish faqat server kaliti orqali (mehmon ham — server amali), o'qish va holatni o'zgartirish —
-- shikoyatlarni ko'radigan adminlar (reports.view / reports.resolve). Oddiy foydalanuvchi va mehmon ro'yxatni ko'rmaydi.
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

-- U: oddiy foydalanuvchi · S: support (reports.view) · A: admin (reports.resolve)
insert into auth.users (id, phone, phone_confirmed_at, raw_user_meta_data) values
  ('f9900000-0000-0000-0000-00000000000a', '+998909990001', now(), '{"first_name":"Umid","last_name":"U"}'),
  ('f9900000-0000-0000-0000-00000000000b', '+998909990002', now(), '{"first_name":"Sevara","last_name":"S"}'),
  ('f9900000-0000-0000-0000-00000000000c', '+998909990003', now(), '{"first_name":"Aziz","last_name":"A"}');
insert into public.admin_users (profile_id, role) values
  ('f9900000-0000-0000-0000-00000000000b', 'support'),
  ('f9900000-0000-0000-0000-00000000000c', 'admin');

-- server kaliti (service_role) yozadi
select pg_temp.superuser();
set role service_role;
insert into public.feedback (kind, message, contact, page, profile_id) values
  ('suggestion', 'Filtrga maosh oralig''ini qo''shing', '@umid', '/jobs', 'f9900000-0000-0000-0000-00000000000a'),
  ('complaint', 'Telefon raqami ochilmayapti', null, '/jobs/x', null);
select pg_temp.superuser();
select pg_temp.fails($$insert into public.feedback (kind, message) values ('other', 'salom salom')$$, 'turi faqat suggestion/complaint', '23514');
select pg_temp.fails($$insert into public.feedback (kind, message) values ('complaint', '  a ')$$, 'bo''sh / juda qisqa matn qabul qilinmaydi', '23514');

-- mehmon va oddiy foydalanuvchi: na yozadi, na o'qiydi
select pg_temp.anon();
select pg_temp.fails($$insert into public.feedback (kind, message) values ('complaint', 'mehmondan to''g''ridan-to''g''ri')$$, 'mehmon jadvalga to''g''ridan-to''g''ri yozmaydi', '42501');
select pg_temp.fails($$select id from public.feedback$$, 'mehmon ro''yxatni o''qimaydi', '42501');
select pg_temp.login('f9900000-0000-0000-0000-00000000000a');
select pg_temp.fails($$insert into public.feedback (kind, message) values ('suggestion', 'sessiyadan to''g''ridan-to''g''ri')$$, 'foydalanuvchi sessiyadan yozmaydi (faqat server amali)', '42501');
select pg_temp.ok((select count(*) from public.feedback) = 0, 'oddiy foydalanuvchi hech narsa ko''rmaydi — o''z yozganini ham');

-- support: ko'radi, lekin holatni o'zgartirmaydi
select pg_temp.login('f9900000-0000-0000-0000-00000000000b');
select pg_temp.ok((select count(*) from public.feedback) = 2, 'support (reports.view) ro''yxatni ko''radi');
update public.feedback set status = 'done' where kind = 'complaint';
select pg_temp.superuser();
select pg_temp.ok((select status from public.feedback where kind = 'complaint') = 'new', 'support holatni o''zgartira olmaydi (reports.resolve yo''q)');

-- admin: "hal qilindi" qiladi; matnni o'zgartira olmaydi
select pg_temp.login('f9900000-0000-0000-0000-00000000000c');
update public.feedback set status = 'done', handled_by = auth.uid(), handled_at = now() where kind = 'complaint';
select pg_temp.fails($$update public.feedback set message = 'o''zgartirildi' where kind = 'complaint'$$, 'admin ham matnni o''zgartira olmaydi', '42501');
select pg_temp.superuser();
select pg_temp.ok((select status = 'done' and handled_by = 'f9900000-0000-0000-0000-00000000000c' from public.feedback where kind = 'complaint'), 'admin (reports.resolve) holatni yangiladi');

-- 0100: rasm, bosilgan joy yoki xato bilan — matn ixtiyoriy; aks holda kamida 3 belgi
select pg_temp.superuser();
set role service_role;
insert into public.feedback (kind, message, shot_path, context) values
  ('complaint', '', '2026/12/0b5f4c2e-1d1a-4c55-9a43-6f1c1c2b3a4d.jpg', '{"device":"phone","target":{"label":"Saqlash","tag":"button"}}');
insert into public.feedback (kind, message, context) values ('complaint', '', '{"error":"Internet aloqasi yo''q"}');
insert into public.feedback (kind, message, context) values ('complaint', ' ', '{"target":{"label":"Filtr","tag":"button"}}');
select pg_temp.superuser();
select pg_temp.fails($$insert into public.feedback (kind, message, context) values ('complaint', '', '{"device":"phone"}')$$, 'rasm/joy/xatosiz bo''sh matn qabul qilinmaydi', '23514');
select pg_temp.fails($$insert into public.feedback (kind, message, shot_path) values ('complaint', '', '../boshqa/fayl.jpg')$$, 'rasm yo''li faqat yyyy/mm/<uuid>.jpg', '23514');
select pg_temp.fails($$insert into public.feedback (kind, message, context) values ('complaint', 'salom', '[1,2]')$$, 'context faqat obyekt', '23514');
select pg_temp.fails($$insert into public.feedback (kind, message, context) values ('complaint', 'salom', jsonb_build_object('x', repeat('a', 20000)))$$, 'context 8 KB dan katta emas', '23514');
select pg_temp.fails(format($$insert into public.feedback (kind, message) values ('complaint', %L)$$, repeat('a', 2001)), 'matn 2000 belgidan uzun emas', '23514');
-- yangi ustunlar ham faqat adminga ko'rinadi
select pg_temp.login('f9900000-0000-0000-0000-00000000000a');
select pg_temp.ok((select count(*) from public.feedback where shot_path is not null) = 0, 'oddiy foydalanuvchi rasm yo''lini ko''rmaydi');
select pg_temp.login('f9900000-0000-0000-0000-00000000000b');
select pg_temp.ok((select count(*) from public.feedback where shot_path is not null and context->'target'->>'label' = 'Saqlash') = 1, 'support rasm yo''li va bosilgan joyni ko''radi');
select pg_temp.fails($$update public.feedback set shot_path = null where shot_path is not null$$, 'rasm yo''lini hech kim (sessiyadan) o''zgartirmaydi', '42501');
select pg_temp.superuser();
select pg_temp.ok(
  not exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets')
  or exists (select 1 from storage.buckets where id = 'feedback' and public = false),
  'feedback bucket yopiq');

rollback;
\echo '✓ feedback'
