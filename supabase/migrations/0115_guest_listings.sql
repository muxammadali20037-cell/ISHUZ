-- 0115: kirmasdan e'lon joylash — mehmon e'lonlarini keyin kirgan hisobga ko'chirish (ega, 2026-12-25: «kirish so'ralganda
-- ko'p odam tashlab chiqib ketyapti — kirmasdan joylay versin»).
--
-- Statistika (18–25 dekabr): e'lonni oxirigacha to'ldirgan 35 mehmondan faqat 8 tasi kirish tugmasini bosgan; Telegram orqali
-- kirishni boshlaganlarning 59% i oxirigacha yetmagan. Endi saytdagi «Joylash» e'lonni yengil mehmon hisobi nomidan joylaydi
-- (auth foydalanuvchisi, app_metadata.guest = true; brauzerda faqat httpOnly kalit, sessiya yo'q — src/features/post/guest-owner.ts).
--
-- claim_guest_listings(mehmon, ega): o'sha brauzerdagi odam keyin Telegram / Google / telefon bilan kirganda server chaqiradi —
-- ishchi e'lonlari, vakansiyalar (kompaniya a'zoligi bilan), usta e'lonlari va rollar kirgan hisobga o'tadi; egada ism bo'sh
-- bo'lsa — e'londagi ism yoziladi. Shundan keyin server mehmon hisobini o'chiradi (qolgan qatorlar kaskad bilan).
-- Faqat server kaliti chaqiradi; mehmon bo'lmagan hisobdan hech narsa ko'chirilmaydi. Mavjud ma'lumot o'zgarmaydi.

create or replace function public.claim_guest_listings(p_guest uuid, p_owner uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  moved_w int := 0;
  moved_v int := 0;
  moved_m int := 0;
begin
  if p_guest is null or p_owner is null or p_guest = p_owner then
    return jsonb_build_object('ok', false, 'error', 'same');
  end if;
  if not exists (select 1 from auth.users u where u.id = p_guest and coalesce(u.raw_app_meta_data ->> 'guest', '') = 'true') then
    return jsonb_build_object('ok', false, 'error', 'not_guest');
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_owner)
     or exists (select 1 from auth.users u where u.id = p_owner and coalesce(u.raw_app_meta_data ->> 'guest', '') = 'true') then
    return jsonb_build_object('ok', false, 'error', 'bad_owner');
  end if;

  -- egada ism / jins bo'sh bo'lsa — mehmon e'lonidagisi (e'lon kartasida ko'rinadigan ism yo'qolmasin)
  update public.profiles o
     set first_name = coalesce(nullif(o.first_name, ''), nullif(g.first_name, ''), o.first_name),
         last_name = coalesce(nullif(o.last_name, ''), nullif(g.last_name, ''), o.last_name),
         gender = coalesce(o.gender, g.gender)
    from public.profiles g
   where o.id = p_owner and g.id = p_guest;

  -- ishchi e'lonlari: egada asosiy e'lon bo'lsa — ko'chganlari qo'shimcha; bo'lmasa eng yangisi asosiy
  update public.worker_profiles set is_primary = false where profile_id = p_guest and is_primary;
  update public.worker_profiles set profile_id = p_owner where profile_id = p_guest;
  get diagnostics moved_w = row_count;
  if moved_w > 0 and not exists (select 1 from public.worker_profiles where profile_id = p_owner and is_primary) then
    update public.worker_profiles set is_primary = true
     where id = (select id from public.worker_profiles where profile_id = p_owner order by created_at desc limit 1);
  end if;

  -- vakansiyalar: mehmonning kompaniyasi (e'londa yozilgan nom) saqlanadi, egasi va a'zosi — kirgan hisob
  update public.companies set created_by = p_owner where created_by = p_guest;
  insert into public.company_members (company_id, profile_id, role, invited_by)
  select m.company_id, p_owner, m.role, null from public.company_members m where m.profile_id = p_guest
  on conflict (company_id, profile_id) do nothing;
  delete from public.company_members where profile_id = p_guest;
  if not exists (select 1 from public.employer_profiles where profile_id = p_owner) then
    update public.employer_profiles set profile_id = p_owner where profile_id = p_guest;
  end if;
  -- mehmonda surat yuklash yo'q (photo_path egasining papkasiga bog'liq) — surati borlari ko'chirilmaydi
  update public.vacancies set owner_profile_id = p_owner where owner_profile_id = p_guest and photo_path is null;
  get diagnostics moved_v = row_count;

  update public.master_listings set owner_profile_id = p_owner where owner_profile_id = p_guest;
  get diagnostics moved_m = row_count;

  insert into public.user_roles (profile_id, role)
  select p_owner, r.role from public.user_roles r where r.profile_id = p_guest
  on conflict do nothing;
  update public.profiles o set active_role = coalesce(o.active_role, g.active_role)
    from public.profiles g where o.id = p_owner and g.id = p_guest;

  return jsonb_build_object('ok', true, 'workers', moved_w, 'vacancies', moved_v, 'masters', moved_m);
end $$;

revoke execute on function public.claim_guest_listings(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_guest_listings(uuid, uuid) to service_role;
