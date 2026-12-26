-- ISH TOPDIM · prod bazani yangilash: 0119…0119 migratsiyalari BITTA faylda (1 ta).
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

-- ═══════════════ 0119_gov_multi_source.sql ═══════════════
-- 0119: davlat bazalaridan vakansiyalar — bir nechta manba (ega, 2026-12-26: «boshla tort hammasini»).
--
-- Manbalar (gov_vacancies.source):
--   * mehnat    — ish.mehnat.uz (Milliy vakansiyalar bazasi, 0116);
--   * osonish   — osonish.uz (Kambag'allikni qisqartirish va bandlik vazirligi platformasi); xususiy firmalar ham bor, ish
--                 beruvchi yozgan aloqa raqami saytning o'zida ochiq;
--   * davxizmat — vacancy.gov.uz (Davlat fuqarolik xizmati vakant lavozimlari portali): tanlovlar, ariza — portalda.
--
-- O'zgarishlar:
--   1) Import RPC'lari p_source oladi (standart — 'mehnat', avvalgi olib keluvchi o'zgarishsiz ishlayveradi). finish faqat o'z
--      manbasidagi ko'rinmaganlarni yopadi; need_details / details — faqat o'z manbasi.
--   2) Bir xil vakansiya ikki manbada bo'lsa (STIR + lavozim + tuman bir xil) — ikkinchisi qo'shilmaydi.
--   3) vacancy.gov.uz'da SOATO yo'q, hudud matn bilan («Buxoro viloyati , Kogon tumani») — nom bo'yicha moslanadi.
--   4) Maosh: 100 ming so'mdan kam yoki 200 mln so'mdan ko'p — xato kiritilgan (manbada 3 593 yoki 4 200 000 000 uchraydi) — ko'rsatilmaydi.
--   5) Shaxsiy STIR (9 raqam, 4–7 bilan boshlanadi — jismoniy shaxs / yakka tartibdagi tadbirkor) ham shaxs deb olinadi: ismi va
--      STIR'i saqlanmaydi. 0116 faqat 14 raqamli JShShIR'ni ushlardi — mavjud yozuvlar ham tozalanadi.
--   6) search_gov_vacancies natijasida `source` (kartadagi havola va «Manba» uchun).

-- ---------------------------------------------------------------------------
-- Yordamchilar (security invoker)
-- ---------------------------------------------------------------------------
create or replace function public.gov_source_ok(p text)
returns boolean language sql immutable set search_path = public as $$
  select coalesce(p in ('mehnat', 'osonish', 'davxizmat'), false)
$$;

-- jismoniy shaxs: 14 raqamli JShShIR yoki 4–7 bilan boshlanadigan 9 raqamli shaxsiy STIR (yuridik shaxslarniki 2 yoki 3 bilan)
create or replace function public.gov_tin_is_person(p_tin text)
returns boolean language sql immutable set search_path = public as $$
  select regexp_replace(coalesce(p_tin, ''), '\D', '', 'g') ~ '^(\d{14}|[4-7]\d{8})$'
$$;

create or replace function public.gov_norm_place(p text)
returns text language sql immutable set search_path = public as $$
  select btrim(regexp_replace(translate(lower(coalesce(p, '')), 'ʻʼ‘’`´', ''''''''''''), '\s+', ' ', 'g'))
$$;

-- «Viloyat , Tuman» matni → tuman SOATO (7 raqam) yoki faqat viloyat SOATO (4 raqam); topilmasa null
create or replace function public.gov_place_by_name(p_text text)
returns text language sql stable set search_path = public as $$
  with p as (
    select btrim(split_part(public.gov_norm_place(p_text), ',', 1)) as reg,
           btrim(split_part(public.gov_norm_place(p_text), ',', 2)) as dis
  ),
  r as (
    select rg.id, rg.soato from public.regions rg, p
    where p.reg <> '' and p.reg like public.gov_norm_place(rg.name_uz) || '%'
    order by length(rg.name_uz) desc limit 1
  ),
  d as (
    select ds.soato from public.districts ds, r, p
    where ds.region_id = r.id and p.dis <> '' and ds.soato is not null
      and (public.gov_norm_place(ds.name_uz) = p.dis
           or regexp_replace(public.gov_norm_place(ds.name_uz), ' (tumani|shahri)$', '') = regexp_replace(p.dis, ' (tumani|shahri)$', ''))
    order by (public.gov_norm_place(ds.name_uz) = p.dis) desc,
             (public.gov_norm_place(ds.name_uz) like '% tumani') desc
    limit 1
  )
  select coalesce((select soato from d), (select soato from r))
$$;

alter table public.gov_vacancies drop constraint if exists gov_vacancies_source_check;
alter table public.gov_vacancies add constraint gov_vacancies_source_check check (source in ('mehnat', 'osonish', 'davxizmat'));

create index if not exists idx_gov_vacancies_group_active on public.gov_vacancies (group_key) where active;
create index if not exists idx_gov_vacancies_source_active on public.gov_vacancies (source) where active;

-- ---------------------------------------------------------------------------
-- Mavjud yozuvlar: shaxsiy STIR'li ish beruvchilar — ismi va STIR'i olib tashlanadi
-- ---------------------------------------------------------------------------
-- yangi kalit — 'p<vakansiya id>|lavozim|tuman': shaxslar vakansiyalari birlashtirilmaydi (har birining o'z aloqa raqami bor),
-- STIR kalitda ham qolmaydi. To'qnashadigani (amalda bo'lmaydi) o'chirilmaydi — yashiriladi va alohida kalit oladi.
with c as (
  select g.id, g.source, x.nk,
         row_number() over (partition by g.source, x.nk order by g.active desc, g.id desc) as rn
  from public.gov_vacancies g,
       lateral (select 'p' || g.external_id::text || '|' || split_part(g.group_key, '|', 2) || '|' || split_part(g.group_key, '|', 3) as nk) x
  where public.gov_tin_is_person(g.company_tin)
),
k as (
  select c.*, (c.rn = 1 and not exists (
           select 1 from public.gov_vacancies o where o.source = c.source and o.group_key = c.nk)) as keep
  from c
)
update public.gov_vacancies g set
  company_name = '', company_lat = '', company_tin = null, company_person = true,
  active = case when k.keep then g.active else false end,
  group_key = case when k.keep then k.nk else left('px' || g.id::text || '|' || k.nk, 400) end
from k where g.id = k.id;

update public.gov_vacancies set salary = null where salary is not null and (salary < 100000 or salary > 200000000);

-- ---------------------------------------------------------------------------
-- Import (eski imzolar o'rniga — p_source standart 'mehnat')
-- ---------------------------------------------------------------------------
drop function if exists public.gov_import_batch(text, text, jsonb);
drop function if exists public.gov_import_finish(text, text, boolean);
drop function if exists public.gov_import_need_details(text, int);
drop function if exists public.gov_import_details(text, jsonb);

create or replace function public.gov_import_batch(p_token text, p_run text, p_items jsonb, p_source text default 'mehnat')
returns jsonb language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare
  n_items int;
  n_groups int;
  n_dups int;
begin
  if not public.gov_import_authorized(p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not public.gov_source_ok(p_source) then
    raise exception 'bad_source' using errcode = '22023';
  end if;
  if p_run is null or p_run !~ '^[A-Za-z0-9_-]{8,40}$' then
    raise exception 'bad_run' using errcode = '22023';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 1000 then
    raise exception 'bad_items' using errcode = '22023';
  end if;

  create temporary table if not exists _gov_src (
    id bigint, t text, tr text, c text, tin text, s7 text, sal bigint, rate numeric, d date, gk text, person boolean
  ) on commit drop;
  truncate _gov_src;

  -- jismoniy shaxs (JShShIR yoki shaxsiy STIR) — ismi ham, STIR'i ham saqlanmaydi; sahifada «Yakka tartibdagi tadbirkor»
  insert into _gov_src (id, t, tr, c, tin, s7, sal, rate, d, person)
  select x.id, x.t, x.tr,
         case when x.person then '' else x.c end,
         case when x.person then null else nullif(left(x.tin_raw, 20), '') end,
         coalesce(x.s7, public.gov_place_by_name(x.reg)), x.sal, x.rate, x.d, x.person
  from (
    select (e ->> 'id')::bigint as id,
           left(btrim(e ->> 't'), 300) as t,
           nullif(left(btrim(coalesce(e ->> 'tr', '')), 300), '') as tr,
           left(btrim(coalesce(e ->> 'c', '')), 300) as c,
           regexp_replace(coalesce(e ->> 'tin', ''), '\D', '', 'g') as tin_raw,
           (coalesce(e ->> 'p', '') = '1' or public.gov_tin_is_person(e ->> 'tin')) as person,
           nullif(left(regexp_replace(coalesce(e ->> 's7', ''), '\D', '', 'g'), 7), '') as s7,
           nullif(left(btrim(coalesce(e ->> 'reg', '')), 200), '') as reg,
           case when coalesce(e ->> 'sal', '') ~ '^\d{1,12}(\.\d+)?$' and (e ->> 'sal')::numeric between 100000 and 200000000
                then round((e ->> 'sal')::numeric)::bigint end as sal,
           case when coalesce(e ->> 'rate', '') ~ '^\d{1,3}(\.\d+)?$' then (e ->> 'rate')::numeric end as rate,
           case when coalesce(e ->> 'd', '') ~ '^\d{4}-\d{2}-\d{2}' then left(e ->> 'd', 10)::date end as d
    from jsonb_array_elements(p_items) e
    where coalesce(e ->> 'id', '') ~ '^\d{1,15}$' and coalesce(btrim(e ->> 't'), '') <> ''
  ) x
  where x.person or x.c <> '';
  get diagnostics n_items = row_count;

  -- `where true`: Supabase (pg_safeupdate) WHERE'siz UPDATE'ni rad etadi. Jismoniy shaxs — kalitda STIR o'rniga vakansiya
  -- id'si: shaxslar vakansiyalari birlashtirilmaydi (har birining o'z aloqa raqami), STIR hech qayerda qolmaydi.
  update _gov_src set gk = left(
    (case when person then 'p' || id::text else coalesce(tin, '') end) || '|' || public.gov_title_key(public.uz_cyr_to_lat(t)) || '|' || coalesce(s7, ''), 400)
  where true;

  -- boshqa manbada allaqachon bor (faol) — qo'shilmaydi (bir vakansiya ikki marta chiqmasin)
  delete from _gov_src s where exists (
    select 1 from public.gov_vacancies o where o.active and o.source <> p_source and o.group_key = s.gk);
  get diagnostics n_dups = row_count;

  insert into public.gov_vacancies as g (source, group_key, external_id, title, title_lat, title_ru, company_name, company_lat,
                                         company_tin, company_person, soato7, region_id, district_id, salary, rate, date_start, active, last_run, last_seen_at)
  select p_source, a.gk, a.id, a.t, public.uz_cyr_to_lat(a.t), a.tr, a.c, public.uz_cyr_to_lat(a.c), a.tin, a.person, a.s7,
         (select r.id from public.regions r where r.soato = left(a.s7, 4)),
         (select d.id from public.districts d where d.soato = a.s7),
         a.sal, a.rate, a.d, true, p_run, now()
  from (
    select gk, max(id) as id,
           (array_agg(t order by id desc))[1] as t, (array_agg(tr order by id desc) filter (where tr is not null))[1] as tr,
           (array_agg(c order by id desc))[1] as c, max(tin) as tin, bool_or(person) as person, max(s7) as s7,
           max(sal) as sal, max(rate) as rate, max(d) as d
    from _gov_src group by gk
  ) a
  on conflict (source, group_key) do update set
    external_id = case when g.last_run = p_run then greatest(g.external_id, excluded.external_id) else excluded.external_id end,
    title = excluded.title, title_lat = excluded.title_lat, title_ru = coalesce(excluded.title_ru, g.title_ru),
    company_name = excluded.company_name, company_lat = excluded.company_lat, company_tin = excluded.company_tin,
    company_person = excluded.company_person,
    region_id = coalesce(excluded.region_id, g.region_id), district_id = coalesce(excluded.district_id, g.district_id),
    salary = case when g.last_run = p_run then greatest(g.salary, excluded.salary) else excluded.salary end,
    rate = excluded.rate,
    date_start = case when g.last_run = p_run then greatest(g.date_start, excluded.date_start) else excluded.date_start end,
    active = true, last_run = p_run, last_seen_at = now();
  get diagnostics n_groups = row_count;

  insert into public.gov_vacancy_items (run, external_id, group_id)
  select p_run, s.id, g.id from _gov_src s
  join public.gov_vacancies g on g.source = p_source and g.group_key = s.gk
  on conflict do nothing;

  return jsonb_build_object('items', n_items, 'groups', n_groups, 'duplicates', n_dups);
end $$;
revoke execute on function public.gov_import_batch(text, text, jsonb, text) from public;
grant execute on function public.gov_import_batch(text, text, jsonb, text) to anon, authenticated;

create or replace function public.gov_import_finish(p_token text, p_run text, p_complete boolean, p_source text default 'mehnat')
returns jsonb language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare
  closed int := 0;
  expired int := 0;
  mapped int := 0;
begin
  if not public.gov_import_authorized(p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not public.gov_source_ok(p_source) then
    raise exception 'bad_source' using errcode = '22023';
  end if;
  if p_run is null or p_run !~ '^[A-Za-z0-9_-]{8,40}$' then
    raise exception 'bad_run' using errcode = '22023';
  end if;

  update public.gov_vacancies g set slots = greatest(c.n, 1)
  from (select group_id, count(*)::int as n from public.gov_vacancy_items where run = p_run group by group_id) c
  where g.id = c.group_id;

  if coalesce(p_complete, false) then
    -- shu o'tishda ko'rilmaganlar (faqat shu manbadan) — yopilgan yoki muddat oynasidan chiqqan
    update public.gov_vacancies set active = false where active and source = p_source and last_run is distinct from p_run;
    get diagnostics closed = row_count;
    delete from public.gov_vacancy_items i using public.gov_vacancies g
    where i.group_id = g.id and g.source = p_source and i.run <> p_run;
  end if;

  -- davlat xizmati tanlovlari: ariza muddati o'tgani — yopiladi
  if p_source = 'davxizmat' then
    update public.gov_vacancies set active = false
    where active and source = 'davxizmat' and coalesce(detail ->> 'date_stop', '') ~ '^\d{4}-\d{2}-\d{2}$'
      and (detail ->> 'date_stop')::date < (now() at time zone 'Asia/Tashkent')::date;
    get diagnostics expired = row_count;
  end if;

  mapped := public.gov_map_nodes(20000);

  return jsonb_build_object(
    'active', (select count(*) from public.gov_vacancies where active and source = p_source),
    'active_total', (select count(*) from public.gov_vacancies where active),
    'closed', closed + expired,
    'mapped_titles', mapped,
    'with_node', (select count(*) from public.gov_vacancies where active and node_id is not null));
end $$;
revoke execute on function public.gov_import_finish(text, text, boolean, text) from public;
grant execute on function public.gov_import_finish(text, text, boolean, text) to anon, authenticated;

create or replace function public.gov_import_need_details(p_token text, p_limit int default 300, p_source text default 'mehnat')
returns table (external_id bigint) language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.gov_import_authorized(p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not public.gov_source_ok(p_source) then
    raise exception 'bad_source' using errcode = '22023';
  end if;
  return query
    select g.external_id from public.gov_vacancies g
    where g.active and g.source = p_source and (g.detail_at is null or g.detail_at < now() - interval '14 days')
    order by g.detail_at nulls first, g.date_start desc nulls last
    limit greatest(1, least(p_limit, 2000));
end $$;
revoke execute on function public.gov_import_need_details(text, int, text) from public;
grant execute on function public.gov_import_need_details(text, int, text) to anon, authenticated;

-- batafsil: faqat ruxsat etilgan matn maydonlari, lotinga o'girilgan; aloqa raqami — yopiq jadvalga (0117)
create or replace function public.gov_import_details(p_token text, p_rows jsonb, p_source text default 'mehnat')
returns int language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare
  n int;
begin
  if not public.gov_import_authorized(p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not public.gov_source_ok(p_source) then
    raise exception 'bad_source' using errcode = '22023';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then
    raise exception 'bad_items' using errcode = '22023';
  end if;
  update public.gov_vacancies g set
    detail = jsonb_strip_nulls(jsonb_build_object(
      'duties', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'duties')), 3000), ''),
      'requirements', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'requirements')), 3000), ''),
      'conditions', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'conditions')), 3000), ''),
      'specialties', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'specialties')), 1000), ''),
      'benefits', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'benefits')), 1000), ''),
      'education', nullif(left(btrim(e ->> 'education'), 200), ''),
      'experience', case when coalesce(e ->> 'experience', '') ~ '^\d{1,2}$' then (e ->> 'experience')::int end,
      'languages', nullif(left(btrim(e ->> 'languages'), 300), ''),
      'work_type', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'work_type')), 200), ''),
      'district', nullif(left(btrim(public.uz_cyr_to_lat(e ->> 'district')), 200), ''),
      'immediately', case when e ->> 'immediately' in ('true', 'false') then (e ->> 'immediately')::boolean end,
      'hide_salary', case when e ->> 'hide_salary' in ('true', 'false') then (e ->> 'hide_salary')::boolean end,
      'date_stop', case when coalesce(e ->> 'date_stop', '') ~ '^\d{4}-\d{2}-\d{2}$' then e ->> 'date_stop' end)),
    detail_at = now(),
    active = case when e ->> 'active' = 'false' then false else g.active end
  from jsonb_array_elements(p_rows) e
  where coalesce(e ->> 'id', '') ~ '^\d{1,15}$' and g.source = p_source and g.external_id = (e ->> 'id')::bigint;
  get diagnostics n = row_count;

  -- ish beruvchi vakansiyaga yozgan aloqa raqamlari: faqat O'zbekiston raqamlari, ko'pi bilan 3 ta. Raqam kelmasa — eskisi
  -- o'chiriladi. Ommaga faqat bosilganda (gov_vacancy_phones_public), jadvalning o'zi yopiq.
  with src as (
    select g.id as gov_id,
           (select array_agg(distinct x.ph order by x.ph) from (
              select case
                       when length(d) = 9 then '+998' || d
                       when length(d) = 12 and left(d, 3) = '998' then '+' || d
                     end as ph
              from jsonb_array_elements_text(case when jsonb_typeof(e -> 'phones') = 'array' then e -> 'phones' else '[]'::jsonb end) as raw(v),
                   lateral (select regexp_replace(raw.v, '\D', '', 'g') as d) dd
            ) x where x.ph is not null) as phones
    from jsonb_array_elements(p_rows) e
    join public.gov_vacancies g on g.source = p_source and coalesce(e ->> 'id', '') ~ '^\d{1,15}$' and g.external_id = (e ->> 'id')::bigint
  ),
  del as (
    delete from public.gov_vacancy_phones p using src s where p.gov_id = s.gov_id and coalesce(cardinality(s.phones), 0) = 0
  )
  insert into public.gov_vacancy_phones (gov_id, phones, updated_at)
  select s.gov_id, s.phones[1:3], now() from src s where coalesce(cardinality(s.phones), 0) > 0
  on conflict (gov_id) do update set phones = excluded.phones, updated_at = now();

  return n;
end $$;
revoke execute on function public.gov_import_details(text, jsonb, text) from public;
grant execute on function public.gov_import_details(text, jsonb, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Qidiruv: natijada manba (kartadagi havola uchun). Qaytariladigan ustunlar o'zgargani uchun — qayta yaratiladi.
-- ---------------------------------------------------------------------------
drop function if exists public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint);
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
language plpgsql stable security invoker set search_path = public, extensions as $$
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
grant execute on function public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint) to anon, authenticated;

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
  ('0119', 'davlat vakansiyalari: bir nechta manba (osonish.uz, vacancy.gov.uz)', to_regprocedure('public.gov_import_batch(text, text, jsonb, text)') is not null and to_regprocedure('public.gov_place_by_name(text)') is not null)
) as m(migration, tekshiruv, bor)
order by m.migration;
