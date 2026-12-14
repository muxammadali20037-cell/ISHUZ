-- ISH TOPDIM · prod bazani yangilash: 0108…0108 migratsiyalari BITTA faylda (1 ta).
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

-- ═══════════════ 0108_listing_manage.sql ═══════════════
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
  ('0101', 'manzillar faqat lotincha, eski manzillar yo''naltiriladi (slug_history)', to_regclass('public.vacancy_slug_history') is not null)
) as m(migration, tekshiruv, bor)
order by m.migration;
