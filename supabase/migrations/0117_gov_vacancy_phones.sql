-- 0117: davlat bazasidagi vakansiyalarda ish beruvchining telefon raqami (ega, 2026-12-25: «telefon nomerlarni ham chiqarib qo'y —
-- bog'lanish bossa telefon nomeri bilan saytga olib boradigan tugma chiqsin»; vazirlik bilan gaplashib ruxsat olgan).
--
-- * gov_vacancy_phones — ish beruvchi vakansiyaga yozgan aloqa raqami (ish.mehnat.uz batafsil sahifasidagi «phones»). Tashkilot
--   reyestridagi raqam, rahbar ismi, email — olinmaydi. Jadval yopiq: ommaviy so'rov bilan hammasini yig'ib bo'lmaydi.
-- * gov_vacancy_phones_public(id) — faqat bitta FAOL vakansiyaning raqami, foydalanuvchi «Bog'lanish»ni bosganda.
-- * gov_import_details — raqamlarni ham yozadi; batafsil matnlar raqamlar bilan qayta olinishi uchun detail_at tozalanadi.

create table if not exists public.gov_vacancy_phones (
  gov_id     bigint primary key references public.gov_vacancies(id) on delete cascade,
  phones     text[] not null check (cardinality(phones) between 1 and 3),
  updated_at timestamptz not null default now()
);
alter table public.gov_vacancy_phones enable row level security;
revoke all on public.gov_vacancy_phones from anon, authenticated;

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

  -- ish beruvchi vakansiyaga yozgan aloqa raqamlari (0117): faqat O'zbekiston raqamlari, ko'pi bilan 3 ta. Raqam kelmasa —
  -- eskisi o'chiriladi. Ommaga faqat bosilganda (gov_vacancy_phones_public), jadvalning o'zi yopiq.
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
    join public.gov_vacancies g on g.source = 'mehnat' and coalesce(e ->> 'id', '') ~ '^\d{1,15}$' and g.external_id = (e ->> 'id')::bigint
  ),
  del as (
    delete from public.gov_vacancy_phones p using src s where p.gov_id = s.gov_id and coalesce(cardinality(s.phones), 0) = 0
  )
  insert into public.gov_vacancy_phones (gov_id, phones, updated_at)
  select s.gov_id, s.phones[1:3], now() from src s where coalesce(cardinality(s.phones), 0) > 0
  on conflict (gov_id) do update set phones = excluded.phones, updated_at = now();

  return n;
end $$;
revoke execute on function public.gov_import_details(text, jsonb) from public;
grant execute on function public.gov_import_details(text, jsonb) to anon, authenticated;

create or replace function public.gov_vacancy_phones_public(p_id bigint)
returns text[] language sql stable security definer set search_path = public, pg_temp as $$
  select p.phones from public.gov_vacancy_phones p
  join public.gov_vacancies g on g.id = p.gov_id
  where g.id = p_id and g.active
$$;
revoke execute on function public.gov_vacancy_phones_public(bigint) from public;
grant execute on function public.gov_vacancy_phones_public(bigint) to anon, authenticated;

-- raqamlar bilan qayta olish: hamma batafsil matn «eski» deb belgilanadi (olib keluvchi navbat bilan qayta oladi)
update public.gov_vacancies set detail_at = null where detail_at is not null and not exists (select 1 from public.gov_vacancy_phones p where p.gov_id = gov_vacancies.id);
