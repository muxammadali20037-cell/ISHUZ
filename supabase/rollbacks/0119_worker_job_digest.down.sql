-- 0119 ni bekor qilish: kunlik xabar to'xtaydi, yuborilgan bildirishnomalar o'chmaydi
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'ishuz-worker-job-digest';
  end if;
end $$;
drop function if exists public.run_worker_job_digest(int);
drop table if exists public.worker_job_digests;
drop index if exists public.gov_vacancies_node_first_seen_idx;
