-- ISH TOPDIM · prod bazadagi migratsiya holatini tekshirish (FAQAT O'QIYDI, hech narsani o'zgartirmaydi).
-- Qayerda: Supabase → loyiha → SQL Editor → shu faylni to'liq joylab "Run".
-- Natija: har bir migratsiya uchun "bor" yoki "YO'Q". "YO'Q" bo'lganlarini docs/RELEASE_CHECKLIST.md dagi tartibda qo'llang.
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
  ('0112', 'SMS orqali kirish kodi (login_codes.channel)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'login_codes' and column_name = 'channel')),
  ('0116', 'davlat bazasidagi vakansiyalar — ish.mehnat.uz (gov_vacancies, search_gov_vacancies)', to_regclass('public.gov_vacancies') is not null and to_regprocedure('public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint)') is not null),
  ('0117', 'davlat vakansiyalarida aloqa raqami (gov_vacancy_phones, gov_vacancy_phones_public)', to_regclass('public.gov_vacancy_phones') is not null and to_regprocedure('public.gov_vacancy_phones_public(bigint)') is not null),
  ('0118', 'davlat vakansiyalari qidiruvi tez (dinamik filtrlar)', exists (select 1 from pg_proc p join pg_language l on l.oid = p.prolang where p.oid = 'public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint)'::regprocedure and l.lanname = 'plpgsql')),
  ('0119', 'davlat vakansiyalari: bir nechta manba (osonish.uz, vacancy.gov.uz)', to_regprocedure('public.gov_import_batch(text, text, jsonb, text)') is not null and to_regprocedure('public.gov_place_by_name(text)') is not null),
  ('0120', 'davlat vakansiyalari: yakunlashda kasb moslash cheklangan (2000)', position('gov_map_nodes(2000)' in pg_get_functiondef('public.gov_import_finish(text, text, boolean, text)'::regprocedure)) > 0),
  ('0121', 'ishchilarga kuniga bitta xabar: mos yangi vakansiyalar (worker_job_digests, run_worker_job_digest)', to_regclass('public.worker_job_digests') is not null and to_regprocedure('public.run_worker_job_digest(int)') is not null),
  ('0122', 'davlat vakansiyalari: so''z bilan qidiruv tez (title va title_ru trigram indekslari)', to_regclass('public.idx_gov_vacancies_title_orig_trgm') is not null and to_regclass('public.idx_gov_vacancies_title_ru_trgm') is not null),
  ('0123', 'davlat vakansiyalari qidiruvi SECURITY DEFINER (indekslar RLS ostida ishlaydi) va ro''yxat indeksi', (select prosecdef from pg_proc where oid = 'public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint)'::regprocedure) and to_regclass('public.idx_gov_vacancies_list') is not null),
  ('0124', 'davlat vakansiyalari: kasbga bog''lash nomning oxirgi so''zlari bo''yicha ham', to_regprocedure('public.gov_title_tails(text)') is not null)
) as m(migration, tekshiruv, bor)
order by m.migration;

-- Qo'shimcha: test / bo'sh kompaniyalar (faol vakansiyasi yo'q). O'CHIRMAYDI — faqat ro'yxat.
select c.id, c.name, c.slug, c.created_at,
       (select count(*) from public.vacancies v where v.company_id = c.id) as vakansiyalar_jami,
       (select count(*) from public.vacancies v where v.company_id = c.id and v.status = 'active') as faol
from public.companies c
where not exists (select 1 from public.vacancies v where v.company_id = c.id and v.status = 'active')
order by c.created_at;
