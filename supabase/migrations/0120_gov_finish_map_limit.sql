-- 0120: gov_import_finish — kasb moslash bir chaqiruvda 2000 ta yangi nom bilan cheklanadi.
-- Sabab (2026-12-26): osonish.uz (~12 ming) va vacancy.gov.uz (~5 ming) birinchi importida yakunlash 15 ming yangi nomni
-- moslashga urinib anon so'rov vaqt chegarasidan (57014) o'tdi — o'rinlar soni va yopish ham bajarilmay qoldi. Kunlik
-- yangilashda yangi nomlar kam; birinchi import kabi ko'p bo'lsa — qolgani keyingi o'tishlarda moslanadi.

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

  -- kasb moslash — bir chaqiruvda ko'pi bilan 2000 ta yangi nom (anon so'rov vaqt chegarasi ~3 s); qolgani keyingi o'tishda
  mapped := public.gov_map_nodes(2000);

  return jsonb_build_object(
    'active', (select count(*) from public.gov_vacancies where active and source = p_source),
    'active_total', (select count(*) from public.gov_vacancies where active),
    'closed', closed + expired,
    'mapped_titles', mapped,
    'with_node', (select count(*) from public.gov_vacancies where active and node_id is not null));
end $$;
revoke execute on function public.gov_import_finish(text, text, boolean, text) from public;
grant execute on function public.gov_import_finish(text, text, boolean, text) to anon, authenticated;
