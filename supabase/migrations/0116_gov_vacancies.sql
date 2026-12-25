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

  -- `where true`: Supabase (pg_safeupdate) WHERE'siz UPDATE'ni rad etadi
  update _gov_src set gk = left(
    (case when person then 'p' else coalesce(tin, '') end) || '|' || public.gov_title_key(public.uz_cyr_to_lat(t)) || '|' || coalesce(s7, ''), 400)
  where true;

  insert into public.gov_vacancies as g (source, group_key, external_id, title, title_lat, title_ru, company_name, company_lat,
                                         company_tin, company_person, soato7, region_id, district_id, salary, rate, date_start, active, last_run, last_seen_at)
  select 'mehnat', a.gk, a.id, a.t, public.uz_cyr_to_lat(a.t), a.tr, a.c, public.uz_cyr_to_lat(a.c), a.tin, a.person, a.s7,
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

-- Kasb moslash: lavozim nomi (lotin yoki ruscha, toifa raqamisiz) katalogdagi nom/sinonimga AYNAN teng bo'lsa — bu
-- search_profession_nodes'dagi score >= 3 bilan bir xil, lekin bitta to'plamli so'rov (har nom uchun alohida qidiruv
-- anon so'rov vaqt chegarasiga sig'masdi). Bir nechta tugun mos kelsa — tanlanadigani, keyin chuqurrog'i.
create or replace function public.gov_map_nodes(p_limit int default 1500)
returns int language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare
  n int;
begin
  with names as (
    select n.id, n.selectable, n.depth, public.normalize_search_text(x) as nm
    from public.profession_nodes n,
         unnest(array[n.name_uz, n.name_ru, coalesce(n.name_en, '')] || coalesce(n.aliases, '{}'::text[])) as x
    where n.is_active and coalesce(x, '') <> ''
  ),
  todo as (
    select g.id,
           public.normalize_search_text(public.gov_title_clean(g.title_lat)) as a,
           public.normalize_search_text(public.gov_title_clean(coalesce(g.title_ru, ''))) as b
    from public.gov_vacancies g where not g.node_checked
    limit greatest(1, least(coalesce(p_limit, 1500), 20000))
  ),
  hits as (
    select distinct on (t.id) t.id, h.node
    from todo t
    join lateral (
      select nm.id as node, nm.selectable, nm.depth from names nm where nm.nm = t.a
      union all
      select nm.id, nm.selectable, nm.depth from names nm where t.b <> '' and nm.nm = t.b
    ) h on true
    order by t.id, h.selectable desc, h.depth desc
  )
  update public.gov_vacancies g
     set node_id = h.node, node_checked = true
    from todo t left join hits h on h.id = t.id
   where g.id = t.id;
  get diagnostics n = row_count;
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

  mapped := public.gov_map_nodes(20000);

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
