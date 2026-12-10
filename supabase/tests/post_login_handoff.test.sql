-- 0106 · Mehmon e'loni kirish orqali yo'qolmaydi: kirish so'rovida qaytish sahifasi (faqat ichki yo'l), eski 3 argumentli
-- chaqiruv ishlaydi; e'lon javoblari jadvali — faqat server kaliti.
\set ON_ERROR_STOP on
\set QUIET on

create or replace function pg_temp.ok(p_cond boolean, p_name text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then raise exception 'TEST FAILED: %', p_name; end if;
  raise notice 'ok - %', p_name;
end $$;

begin;
create or replace function pg_temp.np(p_tok text, p_next text) returns text language plpgsql as $$
declare v uuid;
begin
  v := public.telegram_web_login_create(repeat(p_tok, 64), repeat(p_tok, 64), 'UA', p_next);
  return (select next_path from public.telegram_web_logins where id = v);
end $$;
-- qaytish sahifasi saqlanadi
select pg_temp.ok(pg_temp.np('a', '/chat?post=1&h=x') = '/chat?post=1&h=x', 'next_path saqlanadi');
-- eski chaqiruv (3 argument, nomlangan) — ishlaydi, next_path bo'sh
do $$
declare v uuid;
begin
  v := public.telegram_web_login_create(p_token_hash => repeat('c', 64), p_browser_hash => repeat('d', 64), p_user_agent => 'UA');
  perform pg_temp.ok((select next_path is null from public.telegram_web_logins where id = v), 'eski chaqiruv ishlaydi');
end $$;
-- begona yoki g'alati manzil — yozilmaydi (xatosiz)
select pg_temp.ok(pg_temp.np('e', '//evil.example/x') is null, '//… — yozilmaydi');
select pg_temp.ok(pg_temp.np('1', 'https://evil.example') is null, 'tashqi manzil — yozilmaydi');
select pg_temp.ok(pg_temp.np('3', '/' || repeat('x', 400)) is null, 'juda uzun — yozilmaydi');
-- jadval cheklovi ham ushlaydi
do $$
begin
  begin
    insert into public.telegram_web_logins (token_hash, browser_hash, next_path) values (repeat('5', 64), repeat('6', 64), '//evil');
    raise exception 'TEST FAILED: cheklov ushlamadi';
  exception when check_violation then raise notice 'ok - jadval cheklovi: //… rad';
  end;
end $$;

-- e'lon javoblari: yoziladi (server), xesh formati va hajmi tekshiriladi
insert into public.guest_post_handoffs (secret_hash, answers) values (repeat('a', 64), '{"phone":"+998901234567"}');
select pg_temp.ok((select count(*) = 1 from public.guest_post_handoffs where secret_hash = repeat('a', 64)), 'javoblar yoziladi');
do $$
begin
  begin
    insert into public.guest_post_handoffs (secret_hash, answers) values ('not-a-hash', '{}');
    raise exception 'TEST FAILED: xesh formati';
  exception when check_violation then raise notice 'ok - xesh formati tekshiriladi';
  end;
  begin
    insert into public.guest_post_handoffs (secret_hash, answers) values (repeat('b', 64), jsonb_build_object('x', repeat(md5(random()::text), 400)));
    raise exception 'TEST FAILED: hajm';
  exception when check_violation then raise notice 'ok - katta javob rad etiladi';
  end;
end $$;

-- huquqlar: faqat server
select pg_temp.ok(not has_table_privilege('anon', 'public.guest_post_handoffs', 'select'), 'anon o''qiy olmaydi');
select pg_temp.ok(not has_table_privilege('authenticated', 'public.guest_post_handoffs', 'select'), 'authenticated o''qiy olmaydi');
select pg_temp.ok(not has_table_privilege('authenticated', 'public.guest_post_handoffs', 'insert'), 'authenticated yoza olmaydi');
select pg_temp.ok(not has_function_privilege('anon', 'public.telegram_web_login_create(text, text, text, text)', 'execute'), 'anon kirish so''rovi yarata olmaydi');
select pg_temp.ok(to_regprocedure('public.telegram_web_login_create(text, text, text)') is null, 'eski 3 argumentli funksiya yo''q (bir xil nomda ikkita bo''lmasin)');

rollback;
\echo '✓ post_login_handoff'
