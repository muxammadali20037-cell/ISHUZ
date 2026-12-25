-- ISH TOPDIM · prod bazani yangilash: 0115…0115 migratsiyalari BITTA faylda (1 ta).
-- BU FAYL AVTOMATIK YARATILADI (scripts/gen-prod-pending.mjs) — qo'lda tahrirlamang.
--
-- Qanday qo'llanadi (ega):
--   1) Supabase → loyiha → Database → Backups: bugungi zaxira nusxa borligini ko'ring.
--   2) Shu faylni to'liq nusxalang (GitHub'da "Raw" → Ctrl+A → Ctrl+C).
--   3) Supabase → SQL Editor → New query → joylang → Run.
--   4) Pastda jadval chiqadi: har qatorda "bor" bo'lishi kerak. Xato chiqsa — matnini yuboring (hech narsa o'zgarmagan bo'ladi).
--
-- Xavfsizlik: hammasi bitta tranzaksiyada (xato bo'lsa to'liq bekor qilinadi). Takror ishga tushirish zarar qilmaydi:
-- allaqachon bor narsalar qayta yaratilmaydi, ma'lumot o'chirilmaydi.

begin;

-- ═══════════════ 0115_guest_listings.sql ═══════════════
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

commit;

-- Natija: har migratsiya bo'yicha holat (hammasi "bor" bo'lishi kerak)
select m.migration, m.tekshiruv,
       case when m.bor then 'bor' else 'YO''Q' end as holat
from (values
  ('0068', 'search_vacancies_v2 funksiyasi',          to_regprocedure('public.search_vacancies_v2(text, uuid, uuid, uuid, uuid[], int, public.employment_type[], public.work_schedule[], public.work_format, int, boolean, text[], boolean, boolean, boolean, uuid, boolean, public.opportunity_type[], boolean, uuid, text, int, int)') is not null),
  ('0069', 'vacancy_public_stub funksiyasi',          to_regprocedure('public.vacancy_public_stub(text)') is not null),
  ('0070', 'search_vacancies_v3 funksiyasi',          exists (select 1 from pg_proc where proname = 'search_vacancies_v3' and pronamespace = 'public'::regnamespace)),
  ('0071', 'public_companies funksiyasi',             exists (select 1 from pg_proc where proname = 'public_companies' and pronamespace = 'public'::regnamespace)),
  ('0072', 'find_duplicate_vacancy funksiyasi',       exists (select 1 from pg_proc where proname = 'find_duplicate_vacancy' and pronamespace = 'public'::regnamespace)),
  ('0073', 'profile_interests jadvali',               to_regclass('public.profile_interests') is not null),
  ('0074', 'contact_reveals jadvali',                 to_regclass('public.contact_reveals') is not null),
  ('0075', 'telegram_updates.attempts ustuni',        exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'telegram_updates' and column_name = 'attempts')),
  ('0076', 'master_listings jadvali (Universal ustalar)', to_regclass('public.master_listings') is not null),
  ('0077', 'demo_vacancies jadvali (namuna vakansiyalar)', to_regclass('public.demo_vacancies') is not null),
  ('0078', 'massaj/spa kasblari katalogdan olingan',  not exists (select 1 from public.profession_nodes where is_active and (name_ru ~* 'массаж' or name_uz ~* 'massaj'))),
  ('0079', 'stories va channel_posts jadvallari (hikoyalar, kanalga avtomatik e''lon)', to_regclass('public.stories') is not null and to_regclass('public.channel_posts') is not null),
  ('0080', 'tariflar (payments.plan, public_tariffs)',  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'payments' and column_name = 'plan') and to_regprocedure('public.public_tariffs()') is not null),
  ('0081', 'e''londagi qo''lda yozilgan raqamlar (worker_listing_phones)', to_regclass('public.worker_listing_phones') is not null and position('listing_phone' in pg_get_functiondef('public.save_simple_worker_listing(jsonb)'::regprocedure)) > 0),
  ('0082', 'qidiruv: kirill/lotin (uz_fold)', to_regprocedure('public.uz_fold(text)') is not null and position('uz_fold' in pg_get_functiondef('public.simple_search_vacancies(uuid,uuid,uuid,boolean,integer,work_schedule,boolean,integer,integer)'::regprocedure)) > 0),
  ('0083', 'vakansiya raqami kanalda: rozilik vaqti (vacancy_contacts.channel_phone_at)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'vacancy_contacts' and column_name = 'channel_phone_at')),
  ('0084', 'mehmonga "Raqamni ko''rsatish" (listing_phones_public)', to_regprocedure('public.listing_phones_public(text, uuid)') is not null),
  ('0085', 'Telegram orqali kodsiz kirish (telegram_web_logins)', to_regclass('public.telegram_web_logins') is not null),
  ('0086', 'bir kishida bir nechta ishchi e''loni (worker_profiles.is_primary)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'worker_profiles' and column_name = 'is_primary') and position('new_listing' in pg_get_functiondef('public.save_simple_worker_listing(jsonb)'::regprocedure)) > 0),
  ('0087', 'listing_images jadvali (e''lon rasmi, AI)', to_regclass('public.listing_images') is not null and to_regprocedure('public.claim_listing_image(text, uuid, uuid, text, text)') is not null),
  ('0088', 'contact_unlocks jadvali (ishchi raqamini ochish, chat)', to_regclass('public.contact_unlocks') is not null and to_regprocedure('public.unlock_worker_contact(uuid)') is not null and to_regprocedure('public.simple_worker_listing(uuid, boolean)') is not null),
  ('0089', 'usta e''loni rasmi (listing_images: master)', exists (select 1 from pg_constraint where conrelid = 'public.listing_images'::regclass and conname = 'listing_images_entity_check' and pg_get_constraintdef(oid) like '%master%')),
  ('0090', 'kanalga usta e''lonlari (channel_posts: master)', exists (select 1 from pg_constraint where conrelid = 'public.channel_posts'::regclass and conname = 'channel_posts_entity_type_check' and pg_get_constraintdef(oid) like '%master%')),
  ('0091', 'e''lon rasmi: adminlarga shaxsiy chegara yo''q', exists (select 1 from pg_proc where proname = 'claim_listing_image' and pg_get_functiondef(oid) like '%admin_users%')),
  ('0092', 'AI natijasiga shikoyat (report_target: ai_content)', exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = 'report_target' and e.enumlabel = 'ai_content')),
  ('0093', 'kasb rasmi: foydalanuvchi va admin navbati (claim_profession_image_by)', to_regprocedure('public.claim_profession_image_by(uuid, uuid, text, text, boolean, boolean)') is not null),
  ('0094', 'ishchi e''loni bepul, vakansiya pullik (worker_listings_paid)', to_regprocedure('public.worker_listings_paid()') is not null),
  ('0098', 'Click Prepare Payme''dagi ochiq tranzaksiyani egallamaydi', position('another provider' in pg_get_functiondef('public.click_prepare(bigint, text, numeric, integer)'::regprocedure)) > 0),
  ('0102', 'Payme sandbox: band buyurtma -31008, bajarilgan to''ldirish bekor (-2)', position('wallet_topup' in pg_get_functiondef('public.payme_cancel(text, integer)'::regprocedure)) > 0),
  ('0103', 'Payme: band buyurtmaga ikkinchi tranzaksiya — -31099', position('-31099' in pg_get_functiondef('public.payme_create(text, bigint, text, bigint)'::regprocedure)) > 0),
  ('0104', '«Hali ish qidiryapsizmi?» (worker_looking_checks, ask_still_looking)', to_regclass('public.worker_looking_checks') is not null and to_regprocedure('public.ask_still_looking()') is not null),
  ('0105', 'barcha kasblarga rasm: to''ldirish rejimi (claim_profession_image_backfill)', to_regprocedure('public.claim_profession_image_backfill(uuid, text, text)') is not null),
  ('0106', 'mehmon e''loni kirish orqali yo''qolmaydi (guest_post_handoffs)', to_regclass('public.guest_post_handoffs') is not null),
  ('0107', 'kunlik «Bugungi o''zgarishlar» hisoboti 21:00 da (dispatch_daily_changes_cron)', to_regprocedure('public.dispatch_daily_changes_cron()') is not null),
  ('0108', 'E''lonlarim: o''chirish (yashirish), to''xtatish, murojaatlar soni (delete_my_listing)', to_regprocedure('public.delete_my_listing(text,uuid)') is not null),
  ('0099', 'taklif va shikoyat (feedback jadvali)', to_regclass('public.feedback') is not null),
  ('0100', '«Fikr»: rasm va avtomatik ma''lumot (feedback.context, shot_path)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'feedback' and column_name = 'shot_path')),
  ('0101', 'manzillar faqat lotincha, eski manzillar yo''naltiriladi (slug_history)', to_regclass('public.vacancy_slug_history') is not null),
  ('0112', 'SMS orqali kirish kodi (login_codes.channel)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'login_codes' and column_name = 'channel'))
) as m(migration, tekshiruv, bor)
order by m.migration;
