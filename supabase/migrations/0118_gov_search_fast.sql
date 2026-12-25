-- 0118: davlat vakansiyalari qidiruvi tezroq. Qidiruv sahifasi va chatda chaqiriladi; SQL funksiya umumiy reja bilan bajarilib,
-- bo'sh filtrlar ham har qatorda tekshirilar va `count(*) over ()` hamma qatorni vaqtinchalik faylga yozardi (~90 ms; yuklama
-- paytida anon so'rov vaqt chegarasiga yetardi). Endi: faqat berilgan filtrlar (dinamik so'rov, qiymatlar USING bilan —
-- matn so'rovga qo'shilmaydi), jami — alohida count(*), sahifa — saralash va limit. Natija ustunlari o'zgarmaydi.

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
    || ' g.date_start, $7::bigint from public.gov_vacancies g where ' || w
    || ' order by g.date_start desc nulls last, g.slots desc, g.id desc limit $8 offset $9'
    using p_region_id, p_district_id, p_salary_min, p_node_id, t, raw, n,
          greatest(1, least(coalesce(p_limit, 10), 50)), greatest(0, least(coalesce(p_offset, 0), 5000));
end $$;
grant execute on function public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint) to anon, authenticated;
