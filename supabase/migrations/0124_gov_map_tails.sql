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
