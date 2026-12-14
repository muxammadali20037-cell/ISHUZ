-- 0108 ni qaytarish: funksiyalar va trigger olib tashlanadi. Ustunlar QOLDIRILADI — ulardagi «o'chirilgan»/«to'xtatilgan»
-- belgilarini yo'qotmaslik uchun (kerak bo'lsa alohida, ma'lumotni ko'rib chiqib olib tashlanadi).
drop trigger if exists trg_worker_z_listing_flags on public.worker_profiles;
drop function if exists public.trg_worker_z_listing_flags();
drop function if exists public.delete_my_listing(text, uuid);
drop function if exists public.my_listing_contacts();

-- «yopilgan vakansiya» sahifasi — 0069 dagi holatiga
create or replace function public.vacancy_public_stub(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'slug', v.slug,
    'title', v.title,
    'status', case when v.status = 'active' then 'expired' else v.status::text end,
    'category_id', v.category_id,
    'region_id', v.region_id,
    'district_id', v.district_id,
    'is_remote', v.is_remote,
    'published_at', v.published_at,
    'company', case when c.id is null then null else jsonb_build_object(
      'name', c.name, 'slug', c.slug, 'verified', c.verification_status = 'verified') end)
  from public.vacancies v
  left join public.companies c on c.id = v.company_id
  where v.slug = p_slug
    and v.published_at is not null
    and (v.status in ('closed', 'expired', 'paused')
         or (v.status = 'active' and v.expires_at is not null and v.expires_at <= now()))
  limit 1
$$;
revoke all on function public.vacancy_public_stub(text) from public;
grant execute on function public.vacancy_public_stub(text) to anon, authenticated;
