-- ISH TOPDIM · SMS orqali kirish kodi (0112; ega, 2026-12-23): SMS kodi Telegram'siz bo'lishi mumkin, Telegram kodi — yo'q;
-- jadval faqat server (service role) uchun
\set ON_ERROR_STOP on
\set QUIET on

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
insert into public.login_codes (phone, code_hash, expires_at, channel) values ('+998935550000', 'h', now() + interval '5 minutes', 'sms');
select pg_temp.ok((select channel = 'sms' and telegram_user_id is null from public.login_codes where phone = '+998935550000'), 'SMS kodi Telegram hisobisiz yoziladi');
select pg_temp.fails($$insert into public.login_codes (phone, code_hash, expires_at) values ('+998935550001', 'h', now() + interval '5 minutes')$$, 'Telegram kodi Telegram hisobisiz — yo''q', '23514');
select pg_temp.fails($$insert into public.login_codes (phone, code_hash, expires_at, channel) values ('+998935550002', 'h', now(), 'email')$$, 'noma''lum kanal — yo''q', '23514');

set role authenticated;
select pg_temp.fails($$select * from public.login_codes$$, 'login_codes: foydalanuvchiga yopiq', '42501');
set role anon;
select pg_temp.fails($$select * from public.login_codes$$, 'login_codes: anon yopiq', '42501');
reset role;
rollback;
\echo '✓ sms_login testlari o''tdi'
