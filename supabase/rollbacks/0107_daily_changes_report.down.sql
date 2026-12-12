-- 0107 ni qaytarish: kunlik hisobot rejasini va chaqiruvchi funksiyani olib tashlaydi (ma'lumot o'chmaydi)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') and exists (select 1 from cron.job where jobname = 'ishuz-daily-changes') then
    perform cron.unschedule('ishuz-daily-changes');
  end if;
end $$;
drop function if exists public.dispatch_daily_changes_cron();
