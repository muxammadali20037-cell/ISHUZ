-- ISH TOPDIM · prod bazani yangilash: 0105…0105 migratsiyalari BITTA faylda (1 ta).
-- BU FAYL AVTOMATIK YARATILADI (scripts/gen-prod-pending.mjs) — qo'lda tahrirlamang.
--
-- Qanday qo'llanadi (ega):
--   1) Supabase → loyiha → Database → Backups: bugungi zaxira nusxa borligini ko'ring.
--   2) Shu faylni to'liq nusxalang (GitHub'da "Raw" → Ctrl+A → Ctrl+C).
--   3) Supabase → SQL Editor → New query → joylang → Run.
--   4) Pastda jadval chiqadi: har qatorda "bor" bo'lishi kerak. Xato chiqsa — matnini yuboring (hech narsa o'zgarmagan bo'ladi).
--
-- Xavfsizlik: hammasi bitta tranzaksiyada (xato bo'lsa to'liq bekor qilinadi). Takror ishga tushirish zarar qilmaydi:
-- allaqachon bor narsalar qayta yaratilmaydi, ma'lumot o'chirilmaydi.

begin;

-- ═══════════════ 0105_profession_images_backfill.sql ═══════════════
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

commit;

-- Natija: har migratsiya bo'yicha holat (hammasi "bor" bo'lishi kerak)
select m.migration, m.tekshiruv,
       case when m.bor then 'bor' else 'YO''Q' end as holat
from (values
  ('0068', 'search_vacancies_v2 funksiyasi',          to_regprocedure('public.search_vacancies_v2(text, uuid, uuid, uuid, uuid[], int, public.employment_type[], public.work_schedule[], public.work_format, int, boolean, text[], boolean, boolean, boolean, uuid, boolean, public.opportunity_type[], boolean, uuid, text, int, int)') is not null),
  ('0069', 'vacancy_public_stub funksiyasi',          to_regprocedure('public.vacancy_public_stub(text)') is not null),
  ('0070', 'search_vacancies_v3 funksiyasi',          exists (select 1 from pg_proc where proname = 'search_vacancies_v3' and pronamespace = 'public'::regnamespace)),
  ('0071', 'public_companies funksiyasi',             exists (select 1 from pg_proc where proname = 'public_companies' and pronamespace = 'public'::regnamespace)),
  ('0072', 'find_duplicate_vacancy funksiyasi',       exists (select 1 from pg_proc where proname = 'find_duplicate_vacancy' and pronamespace = 'public'::regnamespace)),
  ('0073', 'profile_interests jadvali',               to_regclass('public.profile_interests') is not null),
  ('0074', 'contact_reveals jadvali',                 to_regclass('public.contact_reveals') is not null),
  ('0075', 'telegram_updates.attempts ustuni',        exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'telegram_updates' and column_name = 'attempts')),
  ('0076', 'master_listings jadvali (Universal ustalar)', to_regclass('public.master_listings') is not null),
  ('0077', 'demo_vacancies jadvali (namuna vakansiyalar)', to_regclass('public.demo_vacancies') is not null),
  ('0078', 'massaj/spa kasblari katalogdan olingan',  not exists (select 1 from public.profession_nodes where is_active and (name_ru ~* 'массаж' or name_uz ~* 'massaj'))),
  ('0079', 'stories va channel_posts jadvallari (hikoyalar, kanalga avtomatik e''lon)', to_regclass('public.stories') is not null and to_regclass('public.channel_posts') is not null),
  ('0080', 'tariflar (payments.plan, public_tariffs)',  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'payments' and column_name = 'plan') and to_regprocedure('public.public_tariffs()') is not null),
  ('0081', 'e''londagi qo''lda yozilgan raqamlar (worker_listing_phones)', to_regclass('public.worker_listing_phones') is not null and position('listing_phone' in pg_get_functiondef('public.save_simple_worker_listing(jsonb)'::regprocedure)) > 0),
  ('0082', 'qidiruv: kirill/lotin (uz_fold)', to_regprocedure('public.uz_fold(text)') is not null and position('uz_fold' in pg_get_functiondef('public.simple_search_vacancies(uuid,uuid,uuid,boolean,integer,work_schedule,boolean,integer,integer)'::regprocedure)) > 0),
  ('0083', 'vakansiya raqami kanalda: rozilik vaqti (vacancy_contacts.channel_phone_at)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'vacancy_contacts' and column_name = 'channel_phone_at')),
  ('0084', 'mehmonga "Raqamni ko''rsatish" (listing_phones_public)', to_regprocedure('public.listing_phones_public(text, uuid)') is not null),
  ('0085', 'Telegram orqali kodsiz kirish (telegram_web_logins)', to_regclass('public.telegram_web_logins') is not null),
  ('0086', 'bir kishida bir nechta ishchi e''loni (worker_profiles.is_primary)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'worker_profiles' and column_name = 'is_primary') and position('new_listing' in pg_get_functiondef('public.save_simple_worker_listing(jsonb)'::regprocedure)) > 0),
  ('0087', 'listing_images jadvali (e''lon rasmi, AI)', to_regclass('public.listing_images') is not null and to_regprocedure('public.claim_listing_image(text, uuid, uuid, text, text)') is not null),
  ('0088', 'contact_unlocks jadvali (ishchi raqamini ochish, chat)', to_regclass('public.contact_unlocks') is not null and to_regprocedure('public.unlock_worker_contact(uuid)') is not null and to_regprocedure('public.simple_worker_listing(uuid, boolean)') is not null),
  ('0089', 'usta e''loni rasmi (listing_images: master)', exists (select 1 from pg_constraint where conrelid = 'public.listing_images'::regclass and conname = 'listing_images_entity_check' and pg_get_constraintdef(oid) like '%master%')),
  ('0090', 'kanalga usta e''lonlari (channel_posts: master)', exists (select 1 from pg_constraint where conrelid = 'public.channel_posts'::regclass and conname = 'channel_posts_entity_type_check' and pg_get_constraintdef(oid) like '%master%')),
  ('0091', 'e''lon rasmi: adminlarga shaxsiy chegara yo''q', exists (select 1 from pg_proc where proname = 'claim_listing_image' and pg_get_functiondef(oid) like '%admin_users%')),
  ('0092', 'AI natijasiga shikoyat (report_target: ai_content)', exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = 'report_target' and e.enumlabel = 'ai_content')),
  ('0093', 'kasb rasmi: foydalanuvchi va admin navbati (claim_profession_image_by)', to_regprocedure('public.claim_profession_image_by(uuid, uuid, text, text, boolean, boolean)') is not null),
  ('0094', 'ishchi e''loni bepul, vakansiya pullik (worker_listings_paid)', to_regprocedure('public.worker_listings_paid()') is not null),
  ('0098', 'Click Prepare Payme''dagi ochiq tranzaksiyani egallamaydi', position('another provider' in pg_get_functiondef('public.click_prepare(bigint, text, numeric, integer)'::regprocedure)) > 0),
  ('0102', 'Payme sandbox: band buyurtma -31008, bajarilgan to''ldirish bekor (-2)', position('wallet_topup' in pg_get_functiondef('public.payme_cancel(text, integer)'::regprocedure)) > 0),
  ('0103', 'Payme: band buyurtmaga ikkinchi tranzaksiya — -31099', position('-31099' in pg_get_functiondef('public.payme_create(text, bigint, text, bigint)'::regprocedure)) > 0),
  ('0104', '«Hali ish qidiryapsizmi?» (worker_looking_checks, ask_still_looking)', to_regclass('public.worker_looking_checks') is not null and to_regprocedure('public.ask_still_looking()') is not null),
  ('0099', 'taklif va shikoyat (feedback jadvali)', to_regclass('public.feedback') is not null),
  ('0100', '«Fikr»: rasm va avtomatik ma''lumot (feedback.context, shot_path)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'feedback' and column_name = 'shot_path')),
  ('0101', 'manzillar faqat lotincha, eski manzillar yo''naltiriladi (slug_history)', to_regclass('public.vacancy_slug_history') is not null)
) as m(migration, tekshiruv, bor)
order by m.migration;
