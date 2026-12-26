-- 0120 · Ishchi e'loni egasiga kuniga bir marta: kasbi va viloyatiga mos YANGI vakansiyalar (sayt + davlat bazasi)
--
-- Ega (2026-12-26): «odamlar ishonishi, ko'plab yaxshiliklar qilish uchun» → «Ishchilarga mos ish yuborish». Saytda 317 ta faol
-- ishchi e'loni, o'z vakansiyalarimiz 8 ta, davlat bazasida (ish.mehnat.uz, 0116) ~7 500 ta. Aniq kasb va viloyat bo'yicha
-- 109 ta ishchiga mos davlat vakansiyasi bor edi — lekin ular buni bilmasdi.
--
-- Bu 2026-11-22 da o'chirilgan "moslik" EMAS (matching/off.ts: foiz, "Sizga mos yangi ish chiqdi" har e'lon uchun): kuniga
-- ko'pi bilan BITTA xabar, faqat yangi e'lon bo'lsa, faqat aniq kasb (profession_node_id; kasbi tanlanmagan bo'lsa — soha)
-- va viloyat bo'yicha. Xabar turi — 'system' / kind 'job_digest' (bildirishnomalar ro'yxatida va Telegram'da ko'rinadi).
-- Faqat ochiq, moderatsiyadan o'tgan, to'xtatilmagan (paused) va muddati o'tmagan e'lonlar; bloklangan foydalanuvchiga
-- notify() o'zi yubormaydi. Xabar to'xtashi uchun e'lonni to'xtatish yoki yopish kifoya.

create table if not exists public.worker_job_digests (
  worker_profile_id uuid primary key references public.worker_profiles (id) on delete cascade,
  last_sent_at timestamptz not null default now(),
  last_count int not null default 0
);
alter table public.worker_job_digests enable row level security;
-- siyosat yo'q: faqat security definer funksiya yozadi va o'qiydi
revoke all on public.worker_job_digests from anon, authenticated;

create index if not exists gov_vacancies_node_first_seen_idx on public.gov_vacancies (node_id, first_seen_at) where active;

create or replace function public.run_worker_job_digest(p_limit int default 2000)
returns int language plpgsql security definer set search_path = public as $$
declare
  w record;
  since timestamptz;
  n_own int;
  n_gov int;
  sent int := 0;
  done uuid[] := '{}';
  label text;
  link text;
begin
  for w in
    select wp.id, wp.profile_id, wp.profession_node_id as node_id, wp.category_id, wp.region_id, wp.custom_profession,
           wp.is_primary, d.last_sent_at,
           pn.slug as node_slug, pn.name_uz as node_name, pn.name_ru as node_ru, pn.name_en as node_en,
           c.slug as cat_slug, c.name_uz as cat_name, c.name_ru as cat_ru, c.name_en as cat_en,
           r.slug as region_slug, r.name_uz as region_name, r.name_ru as region_ru, r.name_en as region_en, r.name_oz as region_oz
    from public.worker_profiles wp
    left join public.worker_job_digests d on d.worker_profile_id = wp.id
    left join public.profession_nodes pn on pn.id = wp.profession_node_id
    left join public.categories c on c.id = wp.category_id
    left join public.regions r on r.id = wp.region_id
    where wp.deleted_at is null
      and wp.paused_at is null
      and wp.is_public
      and wp.status::text in ('active', 'open')
      and coalesce(wp.moderation_state, 'allowed') = 'allowed'
      and (wp.listed_until is null or wp.listed_until > now())
      and (wp.profession_node_id is not null or wp.category_id is not null)
      and (d.last_sent_at is null or d.last_sent_at < now() - interval '20 hours')
    order by wp.is_primary desc nulls last, d.last_sent_at nulls first
    limit greatest(1, least(p_limit, 5000))
  loop
    -- birinchi marta — oxirgi 7 kun (davlat bazasi 2026-12-25 dan); keyin — oxirgi xabardan beri
    since := coalesce(w.last_sent_at, now() - interval '7 days');

    select count(*)::int into n_own
    from public.vacancies v
    where v.status = 'active'
      and v.published_at > since
      and (v.expires_at is null or v.expires_at > now())
      and v.owner_profile_id is distinct from w.profile_id
      and (case when w.node_id is not null then v.profession_node_id = w.node_id else v.category_id = w.category_id end)
      and (w.region_id is null or v.region_id = w.region_id or v.is_remote);

    n_gov := 0;
    if w.node_id is not null then
      select count(*)::int into n_gov
      from public.gov_vacancies g
      where g.active
        and g.node_id = w.node_id
        and g.first_seen_at > since
        -- 2026-12-25 dagi birinchi yuklashda sentyabrdan beri turgan 7 400 ta e'lon bor edi: «yangi» — faqat oxirgi 7 kunda
        -- e'lon qilingani (date_start), bizga qachon kelganidan qat'i nazar
        and coalesce(g.date_start, g.first_seen_at::date) >= (now() at time zone 'Asia/Tashkent')::date - 7
        and (w.region_id is null or g.region_id = w.region_id);
    end if;

    -- bir odamga kuniga bitta xabar (bir nechta e'loni bo'lsa — asosiysi bo'yicha)
    if n_own + n_gov > 0 and not (w.profile_id = any (done)) then
      label := coalesce(w.node_name, nullif(btrim(w.custom_profession), ''), w.cat_name);
      link := case
        when n_own > 0 then
          '/jobs?' || concat_ws('&',
            case when w.cat_slug is not null then 'category=' || w.cat_slug end,
            case when w.node_slug is not null then 'profession=' || w.node_slug end,
            case when w.region_slug is not null then 'region=' || w.region_slug end)
        else
          '/davlat-vakansiyalar?' || concat_ws('&', 'p=' || w.node_id::text, case when w.region_slug is not null then 'region=' || w.region_slug end)
      end;
      perform public.notify(
        w.profile_id, 'system',
        jsonb_strip_nulls(jsonb_build_object(
          'kind', 'job_digest', 'count', n_own + n_gov, 'own', n_own, 'gov', n_gov,
          -- o'z kasbini yozgan bo'lsa — o'sha matn (tarjimasiz); aks holda katalog nomi har tilda
          'label', label,
          'label_ru', case when w.node_name is not null then w.node_ru when nullif(btrim(w.custom_profession), '') is null then w.cat_ru end,
          'label_en', case when w.node_name is not null then w.node_en when nullif(btrim(w.custom_profession), '') is null then w.cat_en end,
          'region', w.region_name, 'region_ru', w.region_ru, 'region_en', w.region_en, 'region_oz', w.region_oz)),
        link);
      done := done || w.profile_id;
      sent := sent + 1;
    end if;

    insert into public.worker_job_digests as d (worker_profile_id, last_sent_at, last_count)
    values (w.id, now(), n_own + n_gov)
    on conflict (worker_profile_id) do update set last_sent_at = excluded.last_sent_at, last_count = excluded.last_count;
  end loop;
  return sent;
end $$;

revoke execute on function public.run_worker_job_digest(int) from public, anon, authenticated;
grant execute on function public.run_worker_job_digest(int) to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'ishuz-worker-job-digest';
    -- Toshkent 09:20 (UTC 04:20) — saqlangan qidiruv xabarlaridan (04:05) keyin
    perform cron.schedule('ishuz-worker-job-digest', '20 4 * * *', 'select public.run_worker_job_digest()');
  else
    raise notice 'pg_cron yo''q (lokal muhit) — rejalashtirish o''tkazib yuborildi';
  end if;
end $$;
