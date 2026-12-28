-- ISH TOPDIM · prod bazani yangilash: 0121…0124 migratsiyalari BITTA faylda (4 ta).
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

-- ═══════════════ 0121_worker_job_digest.sql ═══════════════
-- 0121 · Ishchi e'loni egasiga kuniga bir marta: kasbi va viloyatiga mos YANGI vakansiyalar (sayt + davlat bazasi)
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

-- ═══════════════ 0122_gov_search_trgm.sql ═══════════════
-- 0122: davlat vakansiyalari — so'z bilan qidiruv tezroq. search_gov_vacancies matnni uch ustunda qidiradi
-- (lower(title_lat) / lower(title) / lower(coalesce(title_ru, ''))), indeks esa faqat title_lat'da edi — shuning uchun
-- har qidiruvda butun jadval (22 ming qator, ~32 MB) ikki marta o'qilardi (jami va sahifa): ~160 ms x 2, yuklama paytida
-- anon so'rov vaqt chegarasiga (57014) yetardi. Qolgan ikki ustunga ham trigram indeks — reja BitmapOr bo'ladi.
-- Funksiya o'zgarmaydi; ifodalar funksiyadagi bilan aynan bir xil (aks holda indeks ishlatilmaydi).

create index if not exists idx_gov_vacancies_title_orig_trgm
  on public.gov_vacancies using gin (lower(title) extensions.gin_trgm_ops) where active;

create index if not exists idx_gov_vacancies_title_ru_trgm
  on public.gov_vacancies using gin (lower(coalesce(title_ru, '')) extensions.gin_trgm_ops) where active;

analyze public.gov_vacancies;

-- ═══════════════ 0123_gov_search_definer.sql ═══════════════
-- 0123: davlat vakansiyalari qidiruvi — indekslar haqiqatan ishlashi uchun.
-- 0122 dagi trigram indekslar (va 0116 dagi title_lat indeksi) anon/authenticated so'rovlarida ishlatilmas edi: gov_vacancies'da RLS bor
-- (gov_vacancies_read_active: active), LIKE va lower() esa «leakproof» emas — Postgres bunday shartni RLS shartidan oldin indeksda
-- tekshirmaydi, shuning uchun har qidiruv butun jadvalni o'qirdi (prod: ~160 ms x 2, yuklama paytida 3 s → 57014).
-- Endi funksiya SECURITY DEFINER: faqat faol qatorlar (w := 'g.active' — funksiyaning o'zida), faqat ommaviy ustunlar (raqam, STIR, ism yo'q),
-- matn faqat USING bilan (so'rovga qo'shilmaydi), search_path qat'iy. Tana 0119 dagi bilan bir xil.
-- Ro'yxat (matnsiz) uchun saralash tartibidagi indeks — 22 ming qatorni saralash o'rniga indeksdan 10 tasi.

create index if not exists idx_gov_vacancies_list
  on public.gov_vacancies (date_start desc nulls last, slots desc, id desc) where active;

create or replace function public.search_gov_vacancies(
  p_node_id uuid default null,
  p_text text default null,
  p_region_id uuid default null,
  p_district_id uuid default null,
  p_limit int default 10,
  p_offset int default 0,
  p_salary_min bigint default null
)
returns table (
  id bigint, external_id bigint, title text, title_ru text, title_orig text, company text,
  region_id uuid, district_id uuid, salary bigint, slots int, date_start date, total bigint, source text
)
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  t text := nullif(public.normalize_search_text(public.uz_cyr_to_lat(coalesce(p_text, ''))), '');
  raw text := nullif(public.normalize_search_text(coalesce(p_text, '')), '');
  w text := 'g.active';
  n bigint;
begin
  if p_region_id is not null then w := w || ' and g.region_id = $1'; end if;
  if p_district_id is not null then w := w || ' and g.district_id = $2'; end if;
  if p_salary_min is not null then w := w || ' and g.salary >= $3'; end if;
  if p_node_id is not null then
    w := w || ' and g.node_id in (select pn.id from public.profession_nodes pn where pn.path @> array[$4])';
  end if;
  if t is not null and length(t) >= 2 then
    w := w || ' and (lower(g.title_lat) like ''%'' || $5 || ''%'' or lower(g.title) like ''%'' || $6 || ''%'''
              || ' or lower(coalesce(g.title_ru, '''')) like ''%'' || $6 || ''%'')';
  end if;

  execute 'select count(*) from public.gov_vacancies g where ' || w
    into n using p_region_id, p_district_id, p_salary_min, p_node_id, t, raw;
  if n = 0 then return; end if;

  return query execute
    'select g.id, g.external_id, g.title_lat, g.title_ru, g.title, g.company_lat, g.region_id, g.district_id, g.salary, g.slots,'
    || ' g.date_start, $7::bigint, g.source from public.gov_vacancies g where ' || w
    || ' order by g.date_start desc nulls last, g.slots desc, g.id desc limit $8 offset $9'
    using p_region_id, p_district_id, p_salary_min, p_node_id, t, raw, n,
          greatest(1, least(coalesce(p_limit, 10), 50)), greatest(0, least(coalesce(p_offset, 0), 5000));
end $$;
revoke execute on function public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint) from public;
grant execute on function public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint) to anon, authenticated, service_role;

analyze public.gov_vacancies;

-- ═══════════════ 0124_gov_map_tails.sql ═══════════════
-- 0124: davlat vakansiyalarini kasbga bog'lash — to'liq nom mos kelmasa, nomning oxirgi so'zlari bo'yicha.
-- Sabab (2026-12-28): gov_map_nodes faqat to'liq nom bir xil bo'lsa bog'lardi ("avtomobil haydovchisi" ≠ "haydovchi"),
-- mos kelmagani node_checked = true bo'lib qolib, qayta tekshirilmasdi. Prod: 19 041 faol vakansiyadan 11 149 tasi kasbsiz edi
-- — kasb bo'yicha qidiruvda ko'rinmasdi.
--
-- Yangi tartib (avvalgisi o'zgarmaydi, ustunlik birinchi):
--   1) to'liq nom (lotin yoki rus) — avvalgidek, istalgan nom yoki sinonim;
--   2) aks holda — nomning oxirgi 1..5 so'zi, oxirgi so'z asl holida va egalik qo'shimchasisiz
--      (haydovchisi → haydovchi, farroshi → farrosh, santexnigi → santexnik, boshlig'i → boshliq).
--      Ko'proq so'z mos kelgani ustun; kasbning o'z nomi sinonimidan ustun; bitta so'zli moslashda sinonim olinmaydi
--      va umumiy so'zlar (ishchi, rahbar, operator, ...) olinmaydi — "musiqa rahbari" Direktor bo'lib qolmasin.
-- Bir martalik: kasbsiz qolganlar qayta tekshiriladi.

create or replace function public.gov_title_tails(p text)
returns table (k int, c text) language sql immutable parallel safe set search_path = public as $$
  with w as (select string_to_array(p, ' ') ws where coalesce(p, '') <> ''),
  parts as (
    select g.k,
           array_to_string(w.ws[array_length(w.ws, 1) - g.k + 1 : array_length(w.ws, 1) - 1], ' ') as pre,
           w.ws[array_length(w.ws, 1)] as lw
    from w, generate_series(least(array_length(w.ws, 1), 5), 1, -1) g(k)
  )
  select parts.k, btrim(parts.pre || ' ' || x) as c
  from parts, unnest(array[
    parts.lw,
    case when parts.lw ~ '[aeiou'']si$' and length(parts.lw) > 4 then left(parts.lw, -2) end,
    case when parts.lw ~ '[^aeiou'']i$' and parts.lw !~ 'chi$' and length(parts.lw) > 4 then left(parts.lw, -1) end,
    case when parts.lw ~ 'gi$' and length(parts.lw) > 4 then left(parts.lw, -2) || 'k' end,
    case when parts.lw ~ 'g''i$' and length(parts.lw) > 5 then left(parts.lw, -3) || 'q' end
  ]) as x
  where x is not null
$$;
revoke execute on function public.gov_title_tails(text) from public, anon, authenticated;

create or replace function public.gov_map_nodes(p_limit int default 1500)
returns int language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare
  n int;
begin
  with names as (
    select n.id, n.selectable, n.depth, public.normalize_search_text(x.v) as nm, (x.o > 3) as alias
    from public.profession_nodes n,
         unnest(array[n.name_uz, n.name_ru, coalesce(n.name_en, '')] || coalesce(n.aliases, '{}'::text[])) with ordinality as x(v, o)
    where n.is_active and coalesce(x.v, '') <> ''
  ),
  todo as (
    select g.id,
           public.normalize_search_text(public.gov_title_clean(g.title_lat)) as a,
           public.normalize_search_text(public.gov_title_clean(coalesce(g.title_ru, ''))) as b
    from public.gov_vacancies g where not g.node_checked
    limit greatest(1, least(coalesce(p_limit, 1500), 20000))
  ),
  exact as (
    select distinct on (t.id) t.id, h.node
    from todo t
    join lateral (
      select nm.id as node, nm.selectable, nm.depth from names nm where nm.nm = t.a
      union all
      select nm.id, nm.selectable, nm.depth from names nm where t.b <> '' and nm.nm = t.b
    ) h on true
    order by t.id, h.selectable desc, h.depth desc
  ),
  tails as (
    select distinct on (t.id) t.id, nm.id as node
    from todo t
    cross join lateral public.gov_title_tails(t.a) c
    join names nm on nm.nm = c.c and length(nm.nm) >= 4 and (not nm.alias or c.k >= 2)
    where not exists (select 1 from exact e where e.id = t.id)
      and not (c.k = 1 and c.c in ('ishchi', 'rahbar', 'yordamchi', 'operator', 'xodim', 'mutaxassis', 'boshliq', 'mudir',
                                   'usta', 'texnik', 'mashinist', 'shifokor', 'inspektor', 'muhandis', 'menejer', 'agent',
                                   'nazoratchi', 'direktor', 'master', 'boshqaruvchi'))
    order by t.id, c.k desc, nm.alias, nm.selectable desc, nm.depth
  )
  update public.gov_vacancies g
     set node_id = coalesce(e.node, tl.node), node_checked = true
    from todo t
    left join exact e on e.id = t.id
    left join tails tl on tl.id = t.id
   where g.id = t.id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.gov_map_nodes(int) from public, anon, authenticated;

-- bir martalik: kasbsiz qolganlarni yangi tartib bilan qayta tekshirish
update public.gov_vacancies set node_checked = false where node_id is null and node_checked;
select public.gov_map_nodes(20000);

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
  ('0105', 'barcha kasblarga rasm: to''ldirish rejimi (claim_profession_image_backfill)', to_regprocedure('public.claim_profession_image_backfill(uuid, text, text)') is not null),
  ('0106', 'mehmon e''loni kirish orqali yo''qolmaydi (guest_post_handoffs)', to_regclass('public.guest_post_handoffs') is not null),
  ('0107', 'kunlik «Bugungi o''zgarishlar» hisoboti 21:00 da (dispatch_daily_changes_cron)', to_regprocedure('public.dispatch_daily_changes_cron()') is not null),
  ('0108', 'E''lonlarim: o''chirish (yashirish), to''xtatish, murojaatlar soni (delete_my_listing)', to_regprocedure('public.delete_my_listing(text,uuid)') is not null),
  ('0099', 'taklif va shikoyat (feedback jadvali)', to_regclass('public.feedback') is not null),
  ('0100', '«Fikr»: rasm va avtomatik ma''lumot (feedback.context, shot_path)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'feedback' and column_name = 'shot_path')),
  ('0101', 'manzillar faqat lotincha, eski manzillar yo''naltiriladi (slug_history)', to_regclass('public.vacancy_slug_history') is not null),
  ('0112', 'SMS orqali kirish kodi (login_codes.channel)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'login_codes' and column_name = 'channel')),
  ('0116', 'davlat bazasidagi vakansiyalar — ish.mehnat.uz (gov_vacancies, search_gov_vacancies)', to_regclass('public.gov_vacancies') is not null and to_regprocedure('public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint)') is not null),
  ('0117', 'davlat vakansiyalarida aloqa raqami (gov_vacancy_phones, gov_vacancy_phones_public)', to_regclass('public.gov_vacancy_phones') is not null and to_regprocedure('public.gov_vacancy_phones_public(bigint)') is not null),
  ('0118', 'davlat vakansiyalari qidiruvi tez (dinamik filtrlar)', exists (select 1 from pg_proc p join pg_language l on l.oid = p.prolang where p.oid = 'public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint)'::regprocedure and l.lanname = 'plpgsql')),
  ('0119', 'davlat vakansiyalari: bir nechta manba (osonish.uz, vacancy.gov.uz)', to_regprocedure('public.gov_import_batch(text, text, jsonb, text)') is not null and to_regprocedure('public.gov_place_by_name(text)') is not null),
  ('0120', 'davlat vakansiyalari: yakunlashda kasb moslash cheklangan (2000)', position('gov_map_nodes(2000)' in pg_get_functiondef('public.gov_import_finish(text, text, boolean, text)'::regprocedure)) > 0),
  ('0121', 'ishchilarga kuniga bitta xabar: mos yangi vakansiyalar (worker_job_digests, run_worker_job_digest)', to_regclass('public.worker_job_digests') is not null and to_regprocedure('public.run_worker_job_digest(int)') is not null),
  ('0122', 'davlat vakansiyalari: so''z bilan qidiruv tez (title va title_ru trigram indekslari)', to_regclass('public.idx_gov_vacancies_title_orig_trgm') is not null and to_regclass('public.idx_gov_vacancies_title_ru_trgm') is not null),
  ('0123', 'davlat vakansiyalari qidiruvi SECURITY DEFINER (indekslar RLS ostida ishlaydi) va ro''yxat indeksi', (select prosecdef from pg_proc where oid = 'public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint)'::regprocedure) and to_regclass('public.idx_gov_vacancies_list') is not null),
  ('0124', 'davlat vakansiyalari: kasbga bog''lash nomning oxirgi so''zlari bo''yicha ham', to_regprocedure('public.gov_title_tails(text)') is not null)
) as m(migration, tekshiruv, bor)
order by m.migration;
