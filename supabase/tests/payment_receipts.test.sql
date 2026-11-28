-- 0095: Payme fiskal cheklari. Yozish — faqat service_role; o'qish — to'lov egasi va settings.manage admin;
-- boshqa foydalanuvchi va mehmon ko'rmaydi; havola faqat soliq.uz dagi https; to'lov o'chsa chek ham o'chadi.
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
insert into auth.users (id, phone, phone_confirmed_at, raw_user_meta_data) values
  ('e9500000-0000-0000-0000-000000000001', '+998906500001', now(), '{"first_name":"Kafe","last_name":"Egasi"}'),
  ('e9500000-0000-0000-0000-000000000002', '+998906500002', now(), '{"first_name":"Boshqa","last_name":"Odam"}'),
  ('e9500000-0000-0000-0000-000000000003', '+998906500003', now(), '{"first_name":"Admin","last_name":"Pul"}');
insert into public.admin_users (profile_id, role, permissions, is_active) values ('e9500000-0000-0000-0000-000000000003', 'moderator', '{settings.manage}', true);

insert into public.payments (id, profile_id, purpose, amount, status, provider, provider_txn_id, paid_at)
values ('e9500000-0000-0000-0000-0000000000aa', 'e9500000-0000-0000-0000-000000000001', 'wallet_topup', 50000, 'paid', 'payme', 'rcpt-tx1', now());

-- server (Payme route) yozadi
select pg_temp.service();
insert into public.payment_receipts (payment_id, type, status_code, terminal_id, receipt_id, fiscal_sign, qr_code_url, receipt_date)
values ('e9500000-0000-0000-0000-0000000000aa', 'PERFORM', 0, 'EZ000000000030', '2421', '514343190161',
        'https://ofd.soliq.uz/check?t=EZ000000000030&r=2421&c=20231122153012&s=514343190161', '20231122153012');
-- qayta yuborilsa — o'sha qator yangilanadi
insert into public.payment_receipts (payment_id, type, status_code, qr_code_url)
values ('e9500000-0000-0000-0000-0000000000aa', 'PERFORM', 0, 'https://ofd.soliq.uz/check?t=EZ000000000030&r=2422')
on conflict (payment_id, type) do update set qr_code_url = excluded.qr_code_url, received_at = now();
select pg_temp.ok((select count(*) = 1 and max(qr_code_url) like '%r=2422' from public.payment_receipts), 'takroriy chek — bitta qator, yangilangan');
select pg_temp.fails($$insert into public.payment_receipts (payment_id, type, qr_code_url) values ('e9500000-0000-0000-0000-0000000000aa', 'CANCEL', 'https://evil.example/check')$$,
  'soliq.uz dan boshqa havola saqlanmaydi', '23514');
select pg_temp.fails($$insert into public.payment_receipts (payment_id, type, qr_code_url) values ('e9500000-0000-0000-0000-0000000000aa', 'CANCEL', 'http://ofd.soliq.uz/check')$$,
  'https bo''lmagan havola saqlanmaydi', '23514');
select pg_temp.fails($$insert into public.payment_receipts (payment_id, type, qr_code_url) values ('e9500000-0000-0000-0000-0000000000aa', 'CANCEL', 'https://ofd.soliq.uz.evil.com/check')$$,
  'soliq.uz ga o''xshatilgan domen saqlanmaydi', '23514');
select pg_temp.fails($$insert into public.payment_receipts (payment_id, type) values ('e9500000-0000-0000-0000-0000000000aa', 'OTHER')$$,
  'faqat PERFORM yoki CANCEL', '23514');

-- egasi ko'radi, boshqa odam va mehmon — yo'q, admin (settings.manage) — ko'radi
select pg_temp.login('e9500000-0000-0000-0000-000000000001');
select pg_temp.ok((select count(*) = 1 from public.payment_receipts), 'to''lov egasi o''z chekini ko''radi');
select pg_temp.fails($$insert into public.payment_receipts (payment_id, type) values ('e9500000-0000-0000-0000-0000000000aa', 'CANCEL')$$,
  'foydalanuvchi chek yoza olmaydi', '42501');
select pg_temp.fails($$update public.payment_receipts set qr_code_url = null$$, 'foydalanuvchi chekni o''zgartira olmaydi', '42501');
select pg_temp.login('e9500000-0000-0000-0000-000000000002');
select pg_temp.ok((select count(*) = 0 from public.payment_receipts), 'boshqa foydalanuvchi begona chekni ko''rmaydi');
select pg_temp.login('e9500000-0000-0000-0000-000000000003');
select pg_temp.ok((select count(*) = 1 from public.payment_receipts), 'settings.manage admin ko''radi');
select pg_temp.anon();
select pg_temp.fails($$select count(*) from public.payment_receipts$$, 'mehmon jadvalni o''qiy olmaydi', '42501');

-- to'lov o'chirilsa (masalan, hisob o'chirilganda) chek ham o'chadi
select pg_temp.superuser();
delete from public.payments where id = 'e9500000-0000-0000-0000-0000000000aa';
select pg_temp.ok((select count(*) = 0 from public.payment_receipts), 'to''lov bilan birga chek ham o''chadi');
rollback;
