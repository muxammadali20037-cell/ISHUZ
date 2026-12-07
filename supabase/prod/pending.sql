-- ISH TOPDIM · prod bazani yangilash: 0102…0102 migratsiyalari BITTA faylda (1 ta).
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

-- ═══════════════ 0102_payme_sandbox.sql ═══════════════
-- 0102: Payme sandbox (test.paycom.uz) talablariga moslash.
--
-- 1) CreateTransaction: buyurtmada boshqa faol (state=1) tranzaksiya bo'lsa endi -31008 («Невозможно выполнить операцию»).
--    Sandbox «В ожидании оплаты» holatidagi buyurtmaga yangi tranzaksiya uchun aynan -31008 ni kutadi (oldin -31099 edi).
-- 2) CancelTransaction state=2: sandbox bajarilgan tranzaksiyani bekor qilish muvaffaqiyatli bo'lishini kutadi.
--    Hamyonni to'ldirish (wallet_topup) bekor qilinadi: shu to'lov bilan tushgan summa (to'ldirish + bonus) hamyondan
--    qaytarib olinadi (tarixda 'adjust', manfiy), holat -2. Hamyonda shuncha pul qolmagan bo'lsa (ishlatilgan) — -31007.
--    Boshqa xizmatlar (e'lon, TOP, raqam ochish) allaqachon berilgan — avvalgidek -31007 (Payme protokoliga mos).
-- Takror qo'llash xavfsiz (create or replace; imzo va huquqlar o'zgarmaydi).

create or replace function public.payme_create(p_txn text, p_time bigint, p_order text, p_amount bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  p public.payments;
  r jsonb;
  now_ms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  select * into p from public.payments where provider = 'payme' and provider_txn_id = p_txn for update;
  if p.id is not null then
    if p.provider_state <> 1 then return public.payme_error(-31008, 'Amalni bajarib bo''lmaydi', 'Невозможно выполнить операцию', 'Unable to perform operation'); end if;
    if now_ms - p.provider_create_time > 43200000 then
      update public.payments set provider_state = -1, status = 'cancelled', cancel_reason = 4, provider_cancel_time = now_ms, cancelled_at = now() where id = p.id;
      return public.payme_error(-31008, 'Tranzaksiya muddati o''tgan', 'Время транзакции истекло', 'Transaction timed out');
    end if;
    return jsonb_build_object('result', jsonb_build_object('create_time', p.provider_create_time, 'transaction', p.id::text, 'state', 1));
  end if;

  r := public.payme_validate_order(p_order, p_amount);
  if r ? 'error' then return r; end if;
  select * into p from public.payments where id = (r ->> 'payment_id')::uuid for update;
  -- Buyurtma boshqa tranzaksiyada to'lanmoqda («В ожидании оплаты») — sandbox talabi: -31008
  if p.provider_txn_id is not null and p.provider_state = 1 then
    return public.payme_error(-31008, 'Buyurtma boshqa tranzaksiyada to''lanmoqda', 'Заказ ожидает оплаты в другой транзакции', 'Order is awaiting payment in another transaction');
  end if;
  update public.payments
  set provider = 'payme', provider_txn_id = p_txn, provider_state = 1, provider_create_time = p_time,
      provider_perform_time = null, provider_cancel_time = null, cancel_reason = null
  where id = p.id;
  return jsonb_build_object('result', jsonb_build_object('create_time', p_time, 'transaction', p.id::text, 'state', 1));
end $$;

create or replace function public.payme_cancel(p_txn text, p_reason int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  p public.payments;
  now_ms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  credited bigint;
  bal bigint;
begin
  select * into p from public.payments where provider = 'payme' and provider_txn_id = p_txn for update;
  if p.id is null then return public.payme_error(-31003, 'Tranzaksiya topilmadi', 'Транзакция не найдена', 'Transaction not found'); end if;
  if p.provider_state = 1 then
    update public.payments set provider_state = -1, status = 'cancelled', cancel_reason = p_reason, provider_cancel_time = now_ms, cancelled_at = now() where id = p.id;
    return jsonb_build_object('result', jsonb_build_object('transaction', p.id::text, 'cancel_time', now_ms, 'state', -1));
  end if;
  if p.provider_state = 2 then
    if p.purpose::text <> 'wallet_topup' or p.profile_id is null then
      -- Xizmat allaqachon berilgan (vakansiya e'lon qilingan / TOP yoqilgan / raqam ochilgan) — bekor qilib bo'lmaydi
      return public.payme_error(-31007, 'Xizmat ko''rsatilgan, bekor qilib bo''lmaydi', 'Услуга оказана, отмена невозможна', 'Service delivered, cannot cancel');
    end if;
    -- Hamyonni to'ldirish: shu to'lov bilan tushgan summa (to'ldirish + bonus) qaytarib olinadi
    select coalesce(sum(delta), 0) into credited from public.wallet_ledger where payment_id = p.id and kind in ('topup', 'bonus');
    select balance into bal from public.wallets where profile_id = p.profile_id for update;
    if credited > 0 and coalesce(bal, 0) < credited then
      return public.payme_error(-31007, 'Hamyondagi mablag'' ishlatilgan, bekor qilib bo''lmaydi', 'Средства уже использованы, отмена невозможна', 'Funds already spent, cannot cancel');
    end if;
    if credited > 0 then
      update public.wallets set balance = balance - credited, updated_at = now() where profile_id = p.profile_id;
      insert into public.wallet_ledger (profile_id, delta, kind, payment_id) values (p.profile_id, -credited, 'adjust', p.id);
    end if;
    update public.payments set provider_state = -2, status = 'cancelled', cancel_reason = p_reason, provider_cancel_time = now_ms, cancelled_at = now() where id = p.id;
    return jsonb_build_object('result', jsonb_build_object('transaction', p.id::text, 'cancel_time', now_ms, 'state', -2));
  end if;
  return jsonb_build_object('result', jsonb_build_object('transaction', p.id::text, 'cancel_time', p.provider_cancel_time, 'state', p.provider_state));
end $$;

revoke execute on function public.payme_create(text, bigint, text, bigint) from public, anon, authenticated;
grant execute on function public.payme_create(text, bigint, text, bigint) to service_role;
revoke execute on function public.payme_cancel(text, int) from public, anon, authenticated;
grant execute on function public.payme_cancel(text, int) to service_role;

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
  ('0099', 'taklif va shikoyat (feedback jadvali)', to_regclass('public.feedback') is not null),
  ('0100', '«Fikr»: rasm va avtomatik ma''lumot (feedback.context, shot_path)', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'feedback' and column_name = 'shot_path')),
  ('0101', 'manzillar faqat lotincha, eski manzillar yo''naltiriladi (slug_history)', to_regclass('public.vacancy_slug_history') is not null)
) as m(migration, tekshiruv, bor)
order by m.migration;
