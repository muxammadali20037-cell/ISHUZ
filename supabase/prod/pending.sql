-- ISH TOPDIM · prod bazani yangilash: 0116…0116 migratsiyalari BITTA faylda (1 ta).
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

-- ═══════════════ 0116_gov_vacancies.sql ═══════════════
-- 0116: davlat bazasidagi vakansiyalar (ish.mehnat.uz — Milliy vakansiyalar bazasi) saytda ko'rinadi (ega, 2026-12-25:
-- «ko'pchilik ish beruvchilar yo'qligi uchun chiqib ketyapti — qayerdan bo'lsa ham ish beruvchilarni topishimiz kerak»;
-- vazirlik bilan gaplashib ruxsat olgan). Shart: «Materiallardan foydalanganda ish.mehnat.uz saytiga havola berilishi shart».
--
-- Holat (25.12): saytda 8 ta faol vakansiya, 327 ta ishchi e'loni; 14 kunda 1949 ta ish qidiruvi, 600 tasi natijasiz.
-- ish.mehnat.uz'da 74 mingdan ortiq faol vakansiya.
--
-- Muhim: ish.mehnat.uz chet el IP'larini bloklaydi (Vercel fra1'dan TCP timeout). Shuning uchun ma'lumotni O'zbekistondagi
-- "olib keluvchi" (scripts/gov-sync/fetcher.cjs — egasining kompyuteridagi brauzer yoki keyin UZ server) oladi va shu yerdagi
-- RPC'larga token bilan yuboradi:
--   gov_import_batch(token, run, items)   — ro'yxat bo'lagi (≤1000): bir xillari (tashkilot + lavozim + tuman) birlashtiriladi
--   gov_import_finish(token, run, complete) — o'rinlar soni; to'liq o'tilgan bo'lsa ko'rinmay qolganlar yopiladi; kasb moslash
--   gov_import_need_details / gov_import_details — yangi guruhlarning batafsil matni (telefon, email, rahbar ismi OLINMAYDI)
-- Token — gov_import_tokens'da faqat sha256 xeshi va muddati (repo'da emas; server kaliti bilan qo'shiladi).
--
-- Ko'rsatish: search_gov_vacancies — kasb (ichki yo'nalishlari bilan) / matn / hudud bo'yicha; faqat faollari.
-- Telefon raqamlari saqlanmaydi: ish.mehnat.uz'ning o'zida ham ular faqat kirgan foydalanuvchiga ko'rinadi.

-- ---------------------------------------------------------------------------
-- O'zbek kirill (va ruscha) → lotin. So'z bo'yicha: KATTA so'z katta qoladi, bosh harf saqlanadi.
-- ---------------------------------------------------------------------------
create or replace function public.uz_cyr_word_to_lat(w text)
returns text language plpgsql immutable parallel safe set search_path = public as $$
declare
  l text := lower(coalesce(w, ''));
  first text := left(coalesce(w, ''), 1);
begin
  if l = '' then return ''; end if;
  -- е: so'z boshida va unlidan (yoki ъ/ь) keyin — "ye"
  l := regexp_replace(l, '^е', 'ye');
  l := regexp_replace(l, '([аеёиоуўэюяъь])е', '\1ye', 'g');
  -- ц: unlidan keyin "ts", aks holda "s" (rasmiy imlo)
  l := regexp_replace(l, '([аеёиоуўэюя])ц', '\1ts', 'g');
  l := replace(l, 'ц', 's');
  l := replace(l, 'ш', 'sh');
  l := replace(l, 'щ', 'sh');
  l := replace(l, 'ч', 'ch');
  l := replace(l, 'ё', 'yo');
  l := replace(l, 'ю', 'yu');
  l := replace(l, 'я', 'ya');
  l := replace(l, 'ў', 'o''');
  l := replace(l, 'ғ', 'g''');
  l := replace(l, 'ъ', '''');
  l := replace(l, 'ь', '');
  l := translate(l, 'абвгдежзийклмнопрстуфхҳқыэ', 'abvgdejziyklmnoprstufxhqie');
  if length(w) > 1 and w = upper(w) and w <> lower(w) then
    return upper(l);
  end if;
  if first <> lower(first) then
    return upper(left(l, 1)) || substr(l, 2);
  end if;
  return l;
end $$;

create or replace function public.uz_cyr_to_lat(p text)
returns text language sql immutable parallel safe set search_path = public as $$
  select case
    when p is null then null
    when p !~ '[А-Яа-яЁёЎўҚқҒғҲҳ]' then p
    else (
      select string_agg(case when m[1] ~ '[А-Яа-яЁёЎўҚқҒғҲҳ]' then public.uz_cyr_word_to_lat(m[1]) else m[1] end, '' order by n)
      from regexp_matches(p, '([А-Яа-яЁёЎўҚқҒғҲҳЪъЬь]+|[^А-Яа-яЁёЎўҚқҒғҲҳЪъЬь]+)', 'g') with ordinality as t(m, n)
    )
  end
$$;

-- lavozim nomi kasb moslash uchun: qavs ichidagisi va toifa/razryad raqamlari olib tashlanadi (tutuq belgisi qoladi)
create or replace function public.gov_title_clean(p text)
returns text language sql immutable parallel safe set search_path = public as $$
  select btrim(regexp_replace(
    regexp_replace(lower(coalesce(p, '')), '\([^)]*\)|[0-9]+\s*-?\s*(toifa|тоифа|razryad|разряд|darajali|даражали|toifali|тоифали)?', ' ', 'g'),
    '[\s",.;:!?/\\_-]+', ' ', 'g'))
$$;

-- guruh kaliti: tozalangan nom, tinish va tutuq belgilarisiz
create or replace function public.gov_title_key(p text)
returns text language sql immutable parallel safe set search_path = public as $$
  select btrim(regexp_replace(public.gov_title_clean(p), '[\s''‘’ʻʼ`´«»]+', ' ', 'g'))
$$;

-- ---------------------------------------------------------------------------
-- Jadvallar
-- ---------------------------------------------------------------------------
create table if not exists public.gov_vacancies (
  id            bigint generated always as identity primary key,
  source        text not null default 'mehnat' check (source in ('mehnat')),
  group_key     text not null check (length(group_key) between 3 and 400),
  external_id   bigint not null,                 -- guruhdagi eng yangi vakansiya (manba havolasi uchun)
  title         text not null,                   -- asl nom (ko'pincha o'zbek kirill)
  title_lat     text not null,                   -- lotin (ko'rsatish va qidiruv)
  title_ru      text,
  company_name  text not null,                   -- yakka tartibdagi tadbirkor (JShShIR, 14 raqam) — '' (shaxs ismi saqlanmaydi)
  company_lat   text not null,
  company_tin   text,                            -- faqat yuridik shaxs STIR (9 raqam); JShShIR saqlanmaydi
  company_person boolean not null default false,
  soato7        text,
  region_id     uuid references public.regions(id) on delete set null,
  district_id   uuid references public.districts(id) on delete set null,
  salary        bigint check (salary is null or salary between 0 and 1000000000),
  rate          numeric(6, 2),
  slots         int not null default 1 check (slots >= 1),
  node_id       uuid references public.profession_nodes(id) on delete set null,
  node_checked  boolean not null default false,
  date_start    date,
  detail        jsonb,
  detail_at     timestamptz,
  active        boolean not null default true,
  last_run      text,
  first_seen_at timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  unique (source, group_key)
);
create index if not exists idx_gov_vacancies_region on public.gov_vacancies (region_id, date_start desc) where active;
create index if not exists idx_gov_vacancies_node on public.gov_vacancies (node_id, date_start desc) where active;
create index if not exists idx_gov_vacancies_date on public.gov_vacancies (date_start desc, id desc) where active;
create index if not exists idx_gov_vacancies_external on public.gov_vacancies (source, external_id);
create index if not exists idx_gov_vacancies_unmapped on public.gov_vacancies (title_lat) where not node_checked;
create index if not exists idx_gov_vacancies_title_trgm on public.gov_vacancies using gin (lower(title_lat) extensions.gin_trgm_ops) where active;

-- bitta o'tishda ko'rilgan vakansiyalar (o'rinlar sonini bo'laklar bo'ylab ikki marta sanamaslik uchun)
create table if not exists public.gov_vacancy_items (
  run         text not null,
  external_id bigint not null,
  group_id    bigint not null references public.gov_vacancies(id) on delete cascade,
  primary key (run, external_id)
);
create index if not exists idx_gov_vacancy_items_group on public.gov_vacancy_items (run, group_id);

create table if not exists public.gov_import_tokens (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  note       text,
  created_at timestamptz not null default now()
);

alter table public.gov_vacancies enable row level security;
alter table public.gov_vacancy_items enable row level security;
alter table public.gov_import_tokens enable row level security;
drop policy if exists "gov_vacancies_read_active" on public.gov_vacancies;
create policy "gov_vacancies_read_active" on public.gov_vacancies for select to anon, authenticated using (active);
revoke all on public.gov_vacancies, public.gov_vacancy_items, public.gov_import_tokens from anon, authenticated;
grant select on public.gov_vacancies to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Import (token bilan; brauzer anon kaliti bilan chaqiradi)
-- ---------------------------------------------------------------------------
create or replace function public.gov_import_authorized(p_token text)
returns boolean language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select coalesce(length(p_token) between 32 and 200, false) and exists (
    select 1 from public.gov_import_tokens t
    where t.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and t.expires_at > now())
$$;
revoke execute on function public.gov_import_authorized(text) from public, anon, authenticated;

create or replace function public.gov_import_batch(p_token text, p_run text, p_items jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare
  n_items int;
  n_groups int;
begin
  if not public.gov_import_authorized(p_token) then
    raise exception 'forbidden' using errcode = '42501';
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

  -- yakka tartibdagi tadbirkor: STIR o'rnida JShShIR (14 raqam, shaxsiy), nomi — shaxs ismi. Olib keluvchi ularni yubormaydi
  -- (`p: 1`); kelib qolsa ham saqlanmaydi. Sahifada «Yakka tartibdagi tadbirkor».
  insert into _gov_src (id, t, tr, c, tin, s7, sal, rate, d, person)
  select x.id, x.t, x.tr,
         case when x.person then '' else x.c end,
         case when x.person then null else nullif(left(x.tin_raw, 20), '') end,
         x.s7, x.sal, x.rate, x.d, x.person
  from (
    select (e ->> 'id')::bigint as id,
           left(btrim(e ->> 't'), 300) as t,
           nullif(left(btrim(coalesce(e ->> 'tr', '')), 300), '') as tr,
           left(btrim(coalesce(e ->> 'c', '')), 300) as c,
           regexp_replace(coalesce(e ->> 'tin', ''), '\D', '', 'g') as tin_raw,
           (coalesce(e ->> 'p', '') = '1' or regexp_replace(coalesce(e ->> 'tin', ''), '\D', '', 'g') ~ '^\d{14}$') as person,
           nullif(left(regexp_replace(coalesce(e ->> 's7', ''), '\D', '', 'g'), 7), '') as s7,
           case when coalesce(e ->> 'sal', '') ~ '^\d{1,10}(\.\d+)?$' then least(round((e ->> 'sal')::numeric), 1000000000)::bigint end as sal,
           case when coalesce(e ->> 'rate', '') ~ '^\d{1,3}(\.\d+)?$' then (e ->> 'rate')::numeric end as rate,
           case when coalesce(e ->> 'd', '') ~ '^\d{4}-\d{2}-\d{2}$' then (e ->> 'd')::date end as d
    from jsonb_array_elements(p_items) e
    where coalesce(e ->> 'id', '') ~ '^\d{1,15}$' and coalesce(btrim(e ->> 't'), '') <> ''
  ) x
  where x.person or x.c <> '';
  get diagnostics n_items = row_count;

  update _gov_src set gk = left(
    (case when person then 'p' else coalesce(tin, '') end) || '|' || public.gov_title_key(public.uz_cyr_to_lat(t)) || '|' || coalesce(s7, ''), 400);

  insert into public.gov_vacancies as g (source, group_key, external_id, title, title_lat, title_ru, company_name, company_lat,
                                         company_tin, company_person, soato7, region_id, district_id, salary, rate, date_start, active, last_run, last_seen_at)
  select 'mehnat', a.gk, a.id, a.t, public.uz_cyr_to_lat(a.t), a.tr, a.c, public.uz_cyr_to_lat(a.c), a.tin, a.person, a.s7,
         (select r.id from public.regions r where r.soato = left(a.s7, 4)),
         (select d.id from public.districts d where d.soato = a.s7),
         a.sal, a.rate, a.d, true, p_run, now()
  from (
    select gk, max(id) as id,
           (array_agg(t order by id desc))[1] as t, (array_agg(tr order by id desc))[1] as tr,
           (array_agg(c order by id desc))[1] as c, max(tin) as tin, bool_or(person) as person, max(s7) as s7,
           max(sal) as sal, max(rate) as rate, max(d) as d
    from _gov_src group by gk
  ) a
  on conflict (source, group_key) do update set
    external_id = case when g.last_run = p_run then greatest(g.external_id, excluded.external_id) else excluded.external_id end,
    title = excluded.title, title_lat = excluded.title_lat, title_ru = coalesce(excluded.title_ru, g.title_ru),
    company_name = excluded.company_name, company_lat = excluded.company_lat, company_person = excluded.company_person,
    region_id = coalesce(excluded.region_id, g.region_id), district_id = coalesce(excluded.district_id, g.district_id),
    salary = case when g.last_run = p_run then greatest(g.salary, excluded.salary) else excluded.salary end,
    rate = excluded.rate,
    date_start = case when g.last_run = p_run then greatest(g.date_start, excluded.date_start) else excluded.date_start end,
    active = true, last_run = p_run, last_seen_at = now();
  get diagnostics n_groups = row_count;

  insert into public.gov_vacancy_items (run, external_id, group_id)
  select p_run, s.id, g.id from _gov_src s
  join public.gov_vacancies g on g.source = 'mehnat' and g.group_key = s.gk
  on conflict do nothing;

  return jsonb_build_object('items', n_items, 'groups', n_groups);
end $$;
revoke execute on function public.gov_import_batch(text, text, jsonb) from public;
grant execute on function public.gov_import_batch(text, text, jsonb) to anon, authenticated;

-- Kasb moslash: lavozim nomi (lotin, toifa raqamisiz) katalogdagi nom/sinonimga aynan mos kelsa (score >= 3)
create or replace function public.gov_map_nodes(p_limit int default 1500)
returns int language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare
  r record;
  hit uuid;
  n int := 0;
begin
  for r in
    select distinct g.title_lat, g.title_ru from public.gov_vacancies g where not g.node_checked limit greatest(1, least(p_limit, 5000))
  loop
    select h.id into hit from public.search_profession_nodes(public.gov_title_clean(r.title_lat), null, 1) h where h.score >= 3;
    if hit is null and r.title_ru is not null then
      select h.id into hit from public.search_profession_nodes(public.gov_title_clean(r.title_ru), null, 1) h where h.score >= 3;
    end if;
    update public.gov_vacancies set node_id = hit, node_checked = true
     where not node_checked and title_lat = r.title_lat and title_ru is not distinct from r.title_ru;
    n := n + 1;
    hit := null;
  end loop;
  return n;
end $$;
revoke execute on function public.gov_map_nodes(int) from public, anon, authenticated;

create or replace function public.gov_import_finish(p_token text, p_run text, p_complete boolean)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare
  closed int := 0;
  mapped int := 0;
begin
  if not public.gov_import_authorized(p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_run is null or p_run !~ '^[A-Za-z0-9_-]{8,40}$' then
    raise exception 'bad_run' using errcode = '22023';
  end if;

  update public.gov_vacancies g set slots = greatest(c.n, 1)
  from (select group_id, count(*)::int as n from public.gov_vacancy_items where run = p_run group by group_id) c
  where g.id = c.group_id;

  if coalesce(p_complete, false) then
    -- shu o'tishda ko'rilmaganlar — yopilgan yoki muddat oynasidan chiqqan
    update public.gov_vacancies set active = false where active and last_run is distinct from p_run;
    get diagnostics closed = row_count;
    delete from public.gov_vacancy_items where run <> p_run;
  end if;

  mapped := public.gov_map_nodes(1500);

  return jsonb_build_object(
    'active', (select count(*) from public.gov_vacancies where active),
    'closed', closed,
    'mapped_titles', mapped,
    'with_node', (select count(*) from public.gov_vacancies where active and node_id is not null));
end $$;
revoke execute on function public.gov_import_finish(text, text, boolean) from public;
grant execute on function public.gov_import_finish(text, text, boolean) to anon, authenticated;

-- batafsil matni kerak bo'lgan (yangi yoki 14 kundan eski) faol guruhlar — eng yangilari birinchi
create or replace function public.gov_import_need_details(p_token text, p_limit int default 300)
returns table (external_id bigint) language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.gov_import_authorized(p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select g.external_id from public.gov_vacancies g
    where g.active and (g.detail_at is null or g.detail_at < now() - interval '14 days')
    order by g.detail_at nulls first, g.date_start desc nulls last
    limit greatest(1, least(p_limit, 2000));
end $$;
revoke execute on function public.gov_import_need_details(text, int) from public;
grant execute on function public.gov_import_need_details(text, int) to anon, authenticated;

-- batafsil: faqat ruxsat etilgan matn maydonlari, lotinga o'girilgan (telefon, email, rahbar ismi kelsa ham saqlanmaydi)
create or replace function public.gov_import_details(p_token text, p_rows jsonb)
returns int language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare
  n int;
begin
  if not public.gov_import_authorized(p_token) then
    raise exception 'forbidden' using errcode = '42501';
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
  where coalesce(e ->> 'id', '') ~ '^\d{1,15}$' and g.source = 'mehnat' and g.external_id = (e ->> 'id')::bigint;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.gov_import_details(text, jsonb) from public;
grant execute on function public.gov_import_details(text, jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Qidiruv (ommaviy): kasb — ichki yo'nalishlari bilan; matn — lotin yoki asl nomda; hudud / tuman
-- ---------------------------------------------------------------------------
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
  region_id uuid, district_id uuid, salary bigint, slots int, date_start date, total bigint
)
language sql stable security invoker set search_path = public, extensions as $$
  with q as (
    select nullif(public.normalize_search_text(public.uz_cyr_to_lat(coalesce(p_text, ''))), '') as t,
           nullif(public.normalize_search_text(coalesce(p_text, '')), '') as raw
  ),
  f as (
    select g.* from public.gov_vacancies g, q
    where g.active
      and (p_region_id is null or g.region_id = p_region_id)
      and (p_district_id is null or g.district_id = p_district_id)
      and (p_salary_min is null or g.salary >= p_salary_min)
      and (p_node_id is null or g.node_id in (select n.id from public.profession_nodes n where n.path @> array[p_node_id]))
      and (q.t is null or length(q.t) < 2 or lower(g.title_lat) like '%' || q.t || '%'
           or lower(g.title) like '%' || q.raw || '%' or lower(coalesce(g.title_ru, '')) like '%' || q.raw || '%')
  )
  select f.id, f.external_id, f.title_lat, f.title_ru, f.title, f.company_lat, f.region_id, f.district_id, f.salary, f.slots, f.date_start,
         count(*) over ()
  from f
  order by f.date_start desc nulls last, f.slots desc, f.id desc
  limit greatest(1, least(coalesce(p_limit, 10), 50)) offset greatest(0, least(coalesce(p_offset, 0), 5000))
$$;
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
  ('0116', 'davlat bazasidagi vakansiyalar — ish.mehnat.uz (gov_vacancies, search_gov_vacancies)', to_regclass('public.gov_vacancies') is not null and to_regprocedure('public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint)') is not null)
) as m(migration, tekshiruv, bor)
order by m.migration;
