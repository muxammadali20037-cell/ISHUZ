-- 0105: barcha kasblarga rasm — fonda, bosqichma-bosqich (ega, 2026-12-10: "hamma kasblarga rasm yaratib saqlab qo'y").
--
-- Hozir rasm kasbga faqat birinchi marta kerak bo'lganda yaratiladi (e'lon tekshiruvi, soatlik fon vazifasi — faqat
-- faol e'lonlardagi kasblar). Bu yerda ixtiyoriy "to'ldirish" rejimi qo'shiladi: yoqilganda fon vazifasi har 15 daqiqada
-- rasmi yo'q tanlanadigan kasblarga navbat bilan rasm yaratadi (avval e'lonlarda ishlatilgani, keyin ommabop, keyin
-- qolgani), hammasi tayyor bo'lgach o'zi to'xtaydi.
--
-- Xarajat nazorati:
--   · profession_images_backfill        — yoqish/o'chirish (standart: O'CHIQ; admin «Kasblar» sahifasidan yoqiladi);
--   · profession_images_backfill_daily  — sutkada ko'pi bilan nechta urinish (standart 300), boshqa limitlardan alohida;
--   · provayder xatosi (429/5xx) — shu chaqiruv to'xtaydi, keyingisida davom etadi.
-- Eski OpenAI modeli yopilgani sababli 3 marta urinib "qulflangan" kasblar (400 invalid_value) — bu rejimda bir marta
-- qayta urinadi (kasbning aybi emas); boshqa sabab bilan 3 marta yiqilgani — urinilmaydi.
-- Mavjud ma'lumot o'zgarmaydi; qayta ishga tushirsa xavfsiz.

insert into public.app_settings (key, value, is_public)
values ('profession_images_backfill', 'false'::jsonb, false),
       ('profession_images_backfill_daily', '300'::jsonb, false)
on conflict (key) do nothing;

-- Rasm kutayotgan kasblar (navbat tartibida). Tanlanadigan va faol kasblar; tayyor yoki hozir yaratilayotgani — yo'q.
create or replace function public.profession_images_backfill_candidates(p_limit int default 20)
returns table (node_id uuid) language sql stable security definer set search_path = public as $$
  with uses as (
    select profession_node_id as id, count(*) as n from (
      select v.profession_node_id from public.vacancies v where v.status = 'active' and v.profession_node_id is not null
      union all
      select w.profession_node_id from public.worker_profiles w where w.is_public and w.profession_node_id is not null
    ) u group by 1
  )
  select n.id
  from public.profession_nodes n
  left join public.profession_images i on i.node_id = n.id
  left join uses on uses.id = n.id
  where n.selectable and n.is_active
    and (
      i.node_id is null
      or (i.status = 'pending' and i.updated_at < now() - interval '15 minutes')
      or (i.status = 'failed' and i.updated_at < now() - interval '30 minutes'
          and (i.attempts < 3 or (i.attempts = 3 and i.last_error like 'provider_http_400_invalid_value%')))
    )
  order by coalesce(uses.n, 0) desc, n.is_popular desc, n.sort_order, n.name_uz, n.id
  limit greatest(1, least(coalesce(p_limit, 20), 100));
$$;
revoke execute on function public.profession_images_backfill_candidates(int) from public, anon, authenticated;
grant execute on function public.profession_images_backfill_candidates(int) to service_role;

-- Bitta kasbni navbatdan olish (to'ldirish rejimi). Natija: ok | off | disabled | invalid | exists | busy | too_many | daily_limit
create or replace function public.claim_profession_image_backfill(p_node_id uuid, p_prompt text, p_model text)
returns text language plpgsql security definer set search_path = public as $$
declare
  r public.profession_images;
begin
  if p_node_id is null then return 'invalid'; end if;
  if not coalesce((select (value #>> '{}')::boolean from public.app_settings where key = 'profession_images_enabled'), false) then return 'disabled'; end if;
  if not coalesce((select (value #>> '{}')::boolean from public.app_settings where key = 'profession_images_backfill'), false) then return 'off'; end if;
  if not exists (select 1 from public.profession_nodes n where n.id = p_node_id and n.is_active and n.selectable) then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtext('profession_images:' || p_node_id::text));
  select * into r from public.profession_images where node_id = p_node_id;
  if r.status = 'ready' then return 'exists'; end if;
  if r.status = 'pending' and r.updated_at > now() - interval '15 minutes' then return 'busy'; end if;
  if r.status = 'failed' and not (r.attempts < 3 or (r.attempts = 3 and r.last_error like 'provider_http_400_invalid_value%')) then
    return 'too_many';
  end if;
  if not public.check_rate_limit('profession_images:backfill_day', public.setting_int('profession_images_backfill_daily', 300), 86400) then
    return 'daily_limit';
  end if;
  insert into public.profession_images (node_id, status, prompt, model, attempts, updated_at)
  values (p_node_id, 'pending', p_prompt, p_model, 1, now())
  on conflict (node_id) do update set status = 'pending', prompt = excluded.prompt, model = excluded.model,
    attempts = public.profession_images.attempts + 1, last_error = null, updated_at = now();
  return 'ok';
end $$;
revoke execute on function public.claim_profession_image_backfill(uuid, text, text) from public, anon, authenticated;
grant execute on function public.claim_profession_image_backfill(uuid, text, text) to service_role;

-- Fon vazifasi: yoqilgan va navbat bo'sh bo'lmasa — saytdagi cron yo'lini chaqiradi (aks holda hech narsa qilmaydi)
create or replace function public.dispatch_profession_images_backfill_cron()
returns bigint language plpgsql security definer set search_path = public as $$
declare
  base text;
  secret text;
begin
  if to_regnamespace('vault') is null or to_regnamespace('net') is null then return null; end if;
  if not coalesce((select (value #>> '{}')::boolean from public.app_settings where key = 'profession_images_enabled'), false) then return null; end if;
  if not coalesce((select (value #>> '{}')::boolean from public.app_settings where key = 'profession_images_backfill'), false) then return null; end if;
  if not exists (select 1 from public.profession_images_backfill_candidates(1)) then return null; end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into base using 'ishuz_app_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into secret using 'ishuz_cron_secret';
  if base is null or secret is null then return null; end if;
  return net.http_post(
    url := rtrim(base, '/') || '/api/cron/profession-images?mode=backfill',
    body := '{}'::jsonb,
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret, 'Content-Type', 'application/json'),
    timeout_milliseconds := 60000
  );
end $$;
revoke execute on function public.dispatch_profession_images_backfill_cron() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('ishuz-profession-images-backfill', '4,19,34,49 * * * *', $job$select public.dispatch_profession_images_backfill_cron();$job$);
  else
    raise notice 'pg_cron yo''q (lokal muhit) — rejalashtirish o''tkazib yuborildi';
  end if;
end $$;
