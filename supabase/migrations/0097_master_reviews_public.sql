-- 0097: Usta sahifasidagi sharhlar tizimga kirmagan mehmonlarga (va Google'ga) ko'rinmasdi.
-- Sabab: master_reviews_read siyosati (0076) master_listings jadvalini o'qiydi, anon rolida esa master_listings'ga
-- SELECT huquqi yo'q (e'lon faqat master_listings_public/master_listing_public funksiyalari orqali ochiladi —
-- telefon maxfiyligi uchun). Natija: mehmon sharhlarni so'raganda "permission denied for table master_listings"
-- (prod jurnali: [masters] reviews, /ustalar/[slug]).
--
-- Tuzatish:
-- 1) master_listing_is_active(uuid) — SECURITY DEFINER yordamchi: faqat "e'lon faolmi" degan ha/yo'q javob qaytaradi
--    (bu ochiq ma'lumot — faol e'lon hammaga ko'rinadi). Siyosat jadvalni to'g'ridan-to'g'ri emas, shu funksiya orqali
--    tekshiradi, shuning uchun anon'ga master_listings huquqi berilmaydi.
-- 2) master_reviews_public(listing, limit) — sahifa uchun sharhlar ro'yxati: muallif nomi "Ism F." ko'rinishida
--    (profiles RLS'iga bog'liq emas — avval mehmon uchun muallif "—" chiqardi). Faqat faol e'lon, bloklangan muallif
--    sharhi ko'rsatilmaydi. Telefon, profil id va boshqa shaxsiy ma'lumot qaytmaydi.
-- Jadval va ma'lumot o'zgarmaydi; qayta ishga tushirsa xavfsiz.

create or replace function public.master_listing_is_active(p_listing_id uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.master_listings l where l.id = p_listing_id and l.status = 'active')
$$;
revoke all on function public.master_listing_is_active(uuid) from public;
grant execute on function public.master_listing_is_active(uuid) to anon, authenticated;

drop policy if exists master_reviews_read on public.master_reviews;
create policy master_reviews_read on public.master_reviews for select to anon, authenticated
  using (public.master_listing_is_active(listing_id) or author_profile_id = (select auth.uid()));

create or replace function public.master_reviews_public(p_listing_id uuid, p_limit int default 20)
returns table (id uuid, rating int, text text, created_at timestamptz, author_name text)
language sql stable security definer set search_path = '' as $$
  select r.id, r.rating, r.text, r.created_at,
         nullif(trim(concat_ws(' ', nullif(trim(p.first_name), ''),
                               case when nullif(trim(p.last_name), '') is not null then left(trim(p.last_name), 1) || '.' end)), '')
  from public.master_reviews r
  join public.master_listings l on l.id = r.listing_id and l.status = 'active'
  join public.profiles p on p.id = r.author_profile_id and not p.is_blocked
  where r.listing_id = p_listing_id
  order by r.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;
revoke all on function public.master_reviews_public(uuid, int) from public;
grant execute on function public.master_reviews_public(uuid, int) to anon, authenticated;
