-- 0107 · Kunlik «Bugungi o'zgarishlar» hisoboti adminlarga (ega, 2026-12-12: "har kuni kechki soat 9 da admin botiga
-- nima o'zgartirgan bo'lsak tashlab turish kerak").
-- pg_cron har kuni 16:00 UTC (= 21:00 Toshkent) /api/cron/daily-changes ni chaqiradi; u docs/CHANGELOG.md dagi bugungi
-- sarlavhalarni har bir admin'ga bildirishnoma (sayt + Telegram bot) qilib yuboradi. Jadval o'zgarmaydi.

create or replace function public.dispatch_daily_changes_cron()
returns bigint language plpgsql security definer set search_path = public as $$
declare
  base text;
  secret text;
begin
  if to_regnamespace('vault') is null or to_regnamespace('net') is null then return null; end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into base using 'ishuz_app_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into secret using 'ishuz_cron_secret';
  if base is null or secret is null then return null; end if;
  return net.http_post(
    url := rtrim(base, '/') || '/api/cron/daily-changes',
    body := '{}'::jsonb,
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret, 'Content-Type', 'application/json'),
    timeout_milliseconds := 60000
  );
end $$;
revoke execute on function public.dispatch_daily_changes_cron() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('ishuz-daily-changes', '0 16 * * *', $job$select public.dispatch_daily_changes_cron();$job$);
  else
    raise notice 'pg_cron yo''q (lokal muhit) — rejalashtirish o''tkazib yuborildi';
  end if;
end $$;
