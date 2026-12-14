-- 0108: «E'lonlarim» — to'rt holat (Faol · To'xtatilgan · Yakunlangan · Qoralama), «⋮» menyu va xavfsiz o'chirish.
-- Ega (2026-12-14): «Barcha amallar real backend bilan bog'lansin… mavjud e'lonlarni yo'qotma»; «O'chirish» — e'lon
-- yashirilsin (ro'yxatdan va saytdan yo'qoladi, bazada qoladi — arizalar va murojaatlar tarixi saqlanadi).
--
--   1) deleted_at — vakansiya, ishchi e'loni, usta e'loni: egasi o'chirgan vaqt. Bunday e'lon egasining ro'yxatida ham,
--      saytda ham ko'rinmaydi (holati — yopiq/yashirin), qatorning o'zi va unga bog'liq arizalar saqlanadi.
--   2) worker_profiles.paused_at — ishchi e'loni egasi tomonidan to'xtatilgan (avval «to'xtatish» faqat «Ish topdim» edi —
--      u «Yakunlangan»ga tushadi). E'lon qayta qidiruvga chiqsa (is_public = true) belgi o'zi tozalanadi.
--   3) delete_my_listing(kind, id) — yagona o'chirish yo'li (egasi tekshiriladi).
--   4) my_listing_contacts() — egasining e'lonlari bo'yicha «murojaatlar»: raqamni ochganlar soni (contact_reveals —
--      boshqa foydalanuvchilarning qatorlari, shuning uchun security definer; faqat son, kim ochgani emas).
-- Mavjud ma'lumot o'zgarmaydi: ustunlar bo'sh (null) qo'shiladi. Takror ishga tushirish xavfsiz.

alter table public.vacancies add column if not exists deleted_at timestamptz;
alter table public.worker_profiles add column if not exists deleted_at timestamptz;
alter table public.worker_profiles add column if not exists paused_at timestamptz;
alter table public.master_listings add column if not exists deleted_at timestamptz;

comment on column public.vacancies.deleted_at is '0108: egasi o''chirgan (yashirilgan) vaqt — ro''yxat va saytda ko''rinmaydi, qator saqlanadi';
comment on column public.worker_profiles.deleted_at is '0108: egasi o''chirgan (yashirilgan) vaqt';
comment on column public.worker_profiles.paused_at is '0108: egasi to''xtatgan vaqt (qayta faollashtirilsa — null)';
comment on column public.master_listings.deleted_at is '0108: egasi o''chirgan (yashirilgan) vaqt';

-- ishchi e'loni qayta qidiruvga chiqdi yoki joylash so'raldi (qayta faollashtirildi, tahrirlab qayta joylandi) —
-- «to'xtatilgan»/«o'chirilgan» belgisi tozalanadi. Nomi «z» bilan: boshqa before-triggerlardan (moderatsiya, raqam, to'lov) keyin ishlaydi — ular
-- is_public ni false qilsa, belgi saqlanib qoladi.
create or replace function public.trg_worker_z_listing_flags()
returns trigger language plpgsql set search_path = public as $$
begin
  -- qidiruvga chiqdi yoki (moderatsiya yoqiq bo'lsa) joylash so'raldi — egasi e'lonni yana faol qilmoqchi
  if (new.is_public and (tg_op = 'INSERT' or not old.is_public))
     or (new.publish_requested and (tg_op = 'INSERT' or not old.publish_requested)) then
    new.paused_at := null;
    new.deleted_at := null;
  end if;
  return new;
end $$;
drop trigger if exists trg_worker_z_listing_flags on public.worker_profiles;
create trigger trg_worker_z_listing_flags before insert or update on public.worker_profiles
  for each row execute function public.trg_worker_z_listing_flags();

-- o'chirish (yashirish): kind — 'vacancy' | 'worker' | 'master'
create or replace function public.delete_my_listing(p_kind text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n int;
begin
  if me is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p_kind = 'vacancy' then
    if not public.can_edit_vacancy(p_id) then raise exception 'forbidden' using errcode = '42501'; end if;
    -- saytdan chiqadi: ommaviy o'qish faqat status = 'active' (0010); admin yashirgani (hidden) o'z holatida qoladi
    update public.vacancies
       set status = case when status in ('hidden', 'closed') then status else 'closed'::public.vacancy_status end,
           deleted_at = coalesce(deleted_at, now())
     where id = p_id;
    get diagnostics n = row_count;
  elsif p_kind = 'worker' then
    update public.worker_profiles
       set is_public = false, paused_at = null, deleted_at = coalesce(deleted_at, now())
     where id = p_id and profile_id = me;
    get diagnostics n = row_count;
  elsif p_kind = 'master' then
    -- egasi qo'riqchisi (0076) ruxsat bergan o'tishlar: faol → yashirin, tekshiruvda/rad → qoralama
    update public.master_listings
       set status = case when status = 'active' then 'hidden'::public.master_listing_status
                         when status in ('pending_review', 'rejected') then 'draft'::public.master_listing_status
                         else status end,
           deleted_at = coalesce(deleted_at, now())
     where id = p_id and owner_profile_id = me;
    get diagnostics n = row_count;
  else
    raise exception 'invalid_entity' using errcode = '22023';
  end if;
  if n = 0 then raise exception 'not_found' using errcode = 'P0002'; end if;
end $$;
revoke execute on function public.delete_my_listing(text, uuid) from public, anon;
grant execute on function public.delete_my_listing(text, uuid) to authenticated;

-- egasining e'lonlari bo'yicha raqamni ochganlar soni (har e'lon — bitta son)
create or replace function public.my_listing_contacts()
returns table (kind text, id uuid, contacts int) language sql stable security definer set search_path = public as $$
  select r.target_kind::text, r.target_id, count(*)::int
    from public.contact_reveals r
   where (r.target_kind::text = 'vacancy' and exists (select 1 from public.vacancies v where v.id = r.target_id and v.owner_profile_id = auth.uid()))
      or (r.target_kind::text = 'worker' and exists (select 1 from public.worker_profiles w where w.id = r.target_id and w.profile_id = auth.uid()))
   group by 1, 2;
$$;
revoke execute on function public.my_listing_contacts() from public, anon;
grant execute on function public.my_listing_contacts() to authenticated;

-- yopilgan vakansiya sahifasi (0069: «Bu vakansiya yopilgan» + o'xshashlari) — o'chirilgani uchun yo'q (404):
-- egasi uni saytdan olib tashlagan. Matn 0069 dagi bilan bir xil, faqat «deleted_at is null» qo'shildi.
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
    and v.deleted_at is null
    and (v.status in ('closed', 'expired', 'paused')
         or (v.status = 'active' and v.expires_at is not null and v.expires_at <= now()))
  limit 1
$$;
revoke all on function public.vacancy_public_stub(text) from public;
grant execute on function public.vacancy_public_stub(text) to anon, authenticated;
