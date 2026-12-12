-- 0107 · Kunlik «Bugungi o'zgarishlar» hisoboti: chaqiruvchi funksiya bor, faqat server (pg_cron) chaqiradi;
-- vault/net bo'lmagan muhitda hech narsa yubormaydi.
\set ON_ERROR_STOP on
\set QUIET on

create or replace function pg_temp.ok(p_cond boolean, p_name text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then raise exception 'TEST FAILED: %', p_name; end if;
  raise notice 'ok - %', p_name;
end $$;

begin;
select pg_temp.ok(to_regprocedure('public.dispatch_daily_changes_cron()') is not null, 'funksiya bor');
select pg_temp.ok(not has_function_privilege('anon', 'public.dispatch_daily_changes_cron()', 'execute'), 'anon chaqirmaydi');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.dispatch_daily_changes_cron()', 'execute'), 'kirgan foydalanuvchi chaqirmaydi');
select pg_temp.ok(
  (select prosecdef from pg_proc where oid = 'public.dispatch_daily_changes_cron()'::regprocedure),
  'security definer (vault sirini o''qiydi)'
);
-- lokal/test muhitda vault yoki net yo'q, yoki sirlar yo'q — hech narsa yubormaydi (null)
select pg_temp.ok(public.dispatch_daily_changes_cron() is null, 'sirsiz muhitda yubormaydi');
-- pg_cron bor muhitda: har kuni 16:00 UTC (= 21:00 Toshkent)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform pg_temp.ok(exists (select 1 from cron.job where jobname = 'ishuz-daily-changes' and schedule = '0 16 * * *'), 'reja: 0 16 * * *');
  end if;
end $$;
rollback;
