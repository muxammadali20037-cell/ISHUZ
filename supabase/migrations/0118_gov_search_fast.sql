-- 0118: davlat vakansiyalari qidiruvi tezroq — bosh sahifa va qidiruvda har ko'rishda chaqiriladi; `g.*` batafsil matnni (jsonb)
-- ham saralashga olib kirib, vaqtinchalik faylga tushardi (~100 ms, yuklama paytida anon so'rov vaqt chegarasiga yetardi).
-- Endi faqat kerakli ustunlar.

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
    select g.id, g.external_id, g.title_lat, g.title_ru, g.title, g.company_lat, g.region_id, g.district_id, g.salary, g.slots, g.date_start
    from public.gov_vacancies g, q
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
