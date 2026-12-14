-- 0108: «E'lonlarim» — o'chirish (yashirish), to'xtatish belgisi, murojaatlar soni. Ega (2026-12-14): «O'chirish» — e'lon
-- ro'yxatdan va saytdan yo'qoladi, bazada qoladi; boshqa odamning e'lonini o'chirib bo'lmaydi.
\set ON_ERROR_STOP on
\set QUIET on

create or replace function pg_temp.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'aal', 'aal2')::text, false);
  execute 'set role authenticated';
end $$;
create or replace function pg_temp.anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, false);
  execute 'set role anon';
end $$;
create or replace function pg_temp.superuser() returns void language plpgsql as $$
begin execute 'reset role'; perform set_config('request.jwt.claims', '', false); end $$;
create or replace function pg_temp.ok(p_cond boolean, p_name text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then raise exception 'TEST FAILED: %', p_name; end if;
  raise notice 'ok - %', p_name;
end $$;
create or replace function pg_temp.fails(p_sql text, p_name text, p_expect text default null) returns void language plpgsql as $$
begin
  begin execute p_sql;
  exception when others then
    if p_expect is not null and sqlstate <> p_expect and position(p_expect in sqlerrm) = 0 then
      raise exception 'TEST FAILED: % — kutilgan %, olingan % (%)', p_name, p_expect, sqlstate, sqlerrm;
    end if;
    raise notice 'ok - % (% %)', p_name, sqlstate, left(sqlerrm, 60); return;
  end;
  raise exception 'TEST FAILED: % — xato kutilgan edi', p_name;
end $$;

create or replace function pg_temp.service() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, false);
  execute 'set role service_role';
end $$;

begin;
update public.app_settings set value = 'false'::jsonb where key in ('worker_phone_required', 'moderation_enabled', 'employer_verification_required', 'listings_paid');

insert into auth.users (id, phone, phone_confirmed_at, raw_user_meta_data) values
  ('e1080000-0000-0000-0000-000000000001', '+998906810001', now(), '{"first_name":"Kafe","last_name":"Egasi"}'),
  ('e1080000-0000-0000-0000-000000000002', '+998906810002', now(), '{"first_name":"Ishchi","last_name":"Aziz"}'),
  ('e1080000-0000-0000-0000-000000000003', '+998906810003', now(), '{"first_name":"Boshqa","last_name":"Odam"}');

-- ===== vakansiya: joylanadi, egasi o'chiradi — saytdan yo'qoladi, qator va ariza saqlanadi =====
select pg_temp.login('e1080000-0000-0000-0000-000000000001');
insert into public.employer_profiles (profile_id, employer_type) values (auth.uid(), 'person');
insert into public.vacancies (owner_profile_id, title, category_id, region_id, description)
select auth.uid(), 'LM-Oshpaz-108', c.id, r.id, 'Oshxonaga tajribali oshpaz kerak. Ish vaqti 9:00 dan 18:00 gacha.'
  from public.categories c, public.regions r where c.slug = 'restaurant' and r.slug = 'tashkent_city';
select public.publish_vacancy(id) from public.vacancies where title = 'LM-Oshpaz-108';
select pg_temp.ok((select status from public.vacancies where title = 'LM-Oshpaz-108') = 'active', 'vakansiya joylandi');
select pg_temp.superuser();

-- ishchi raqamni ochadi (murojaat) — egasi sonini ko'radi, kim ochganini emas
insert into public.contact_reveals (viewer_profile_id, target_kind, target_id)
select 'e1080000-0000-0000-0000-000000000002', 'vacancy', id from public.vacancies where title = 'LM-Oshpaz-108';
select pg_temp.login('e1080000-0000-0000-0000-000000000001');
select pg_temp.ok((select contacts from public.my_listing_contacts() where kind = 'vacancy' and id = (select id from public.vacancies where title = 'LM-Oshpaz-108')) = 1, 'egasi: murojaatlar soni 1');
select pg_temp.superuser();
select pg_temp.login('e1080000-0000-0000-0000-000000000003');
select pg_temp.ok(not exists (select 1 from public.my_listing_contacts()), 'begona odam boshqaning murojaatlarini ko''rmaydi');
select pg_temp.fails($$select public.delete_my_listing('vacancy', (select id from public.vacancies where title = 'LM-Oshpaz-108'))$$, 'begona vakansiyani o''chira olmaydi', '42501');
select pg_temp.superuser();
select pg_temp.anon();
select pg_temp.fails($$select public.delete_my_listing('vacancy', gen_random_uuid())$$, 'mehmon o''chirish funksiyasini chaqira olmaydi', '42501');
select pg_temp.ok((select count(*) from public.vacancies where title = 'LM-Oshpaz-108') = 1, 'faol vakansiya saytda ko''rinadi');
select pg_temp.superuser();

select pg_temp.login('e1080000-0000-0000-0000-000000000001');
select public.delete_my_listing('vacancy', (select id from public.vacancies where title = 'LM-Oshpaz-108'));
select pg_temp.superuser();
select pg_temp.ok((select status = 'closed' and deleted_at is not null from public.vacancies where title = 'LM-Oshpaz-108'), 'o''chirilgan vakansiya: yopiq, o''chirilgan vaqti bor, qator saqlandi');
select pg_temp.anon();
select pg_temp.ok((select count(*) from public.vacancies where title = 'LM-Oshpaz-108') = 0, 'o''chirilgan vakansiya saytda ko''rinmaydi');
select pg_temp.superuser();
-- «Bu vakansiya yopilgan» sahifasi: oddiy yopilganida bor, o'chirilganida — yo'q (404)
update public.vacancies set deleted_at = null where title = 'LM-Oshpaz-108';
select pg_temp.ok(public.vacancy_public_stub((select slug from public.vacancies where title = 'LM-Oshpaz-108')) is not null, 'yopilgan (o''chirilmagan) vakansiya sahifasi bor');
update public.vacancies set deleted_at = now() where title = 'LM-Oshpaz-108';
select pg_temp.ok(public.vacancy_public_stub((select slug from public.vacancies where title = 'LM-Oshpaz-108')) is null, 'o''chirilgan vakansiyaning «yopilgan» sahifasi yo''q');
select pg_temp.login('e1080000-0000-0000-0000-000000000001');
select pg_temp.fails($$select public.delete_my_listing('nimadir', gen_random_uuid())$$, 'noma''lum tur — xato', '22023');
select pg_temp.superuser();

-- ===== ishchi e'loni: to'xtatish belgisi qayta joylanganda tozalanadi; o'chirish =====
select pg_temp.login('e1080000-0000-0000-0000-000000000002');
insert into public.worker_profiles (profile_id) values (auth.uid());
update public.worker_profiles set onboarding_completed_at = now(), is_public = true where profile_id = auth.uid();
update public.worker_profiles set is_public = false, paused_at = now() where profile_id = auth.uid();
select pg_temp.ok((select paused_at is not null and not is_public from public.worker_profiles where profile_id = auth.uid()), 'ishchi e''loni to''xtatildi');
update public.worker_profiles set is_public = true where profile_id = auth.uid();
select pg_temp.ok((select paused_at is null and is_public from public.worker_profiles where profile_id = auth.uid()), 'qayta faollashtirildi — to''xtatish belgisi tozalandi');
select pg_temp.superuser();
select pg_temp.login('e1080000-0000-0000-0000-000000000003');
select pg_temp.fails($$select public.delete_my_listing('worker', (select id from public.worker_profiles where profile_id = 'e1080000-0000-0000-0000-000000000002'))$$, 'begona ishchi e''lonini o''chira olmaydi', 'not_found');
select pg_temp.superuser();
select pg_temp.login('e1080000-0000-0000-0000-000000000002');
select public.delete_my_listing('worker', public.current_worker_id());
select pg_temp.ok((select deleted_at is not null and not is_public from public.worker_profiles where profile_id = auth.uid()), 'ishchi e''loni o''chirildi (yashirildi), qator saqlandi');
-- qayta joylasa — yana ko'rinadi (o'chirilgan belgisi tozalanadi)
update public.worker_profiles set is_public = true where profile_id = auth.uid();
select pg_temp.ok((select deleted_at is null and is_public from public.worker_profiles where profile_id = auth.uid()), 'qayta joylangan e''lon yana ro''yxatda');
select pg_temp.superuser();

-- ===== usta e'loni: tekshiruvdagi e'lon o'chirilsa — qoralamaga qaytadi va yashiriladi =====
select pg_temp.login('e1080000-0000-0000-0000-000000000003');
insert into public.master_listings (owner_profile_id, category_id, slug, display_name, title, description, experience_years, region_id, phone, phone_public, price_negotiable)
values (auth.uid(), (select id from public.master_categories where slug = 'plumber'), 'lm-usta-108', 'Usta U', 'Santexnik — har qanday ish',
        'Quvur, kran, isitish tizimi. Toshkent bo''ylab chiqaman.', 6, (select id from public.regions where slug = 'tashkent_city'), '+998906810003', true, true);
update public.master_listings set status = 'pending_review' where slug = 'lm-usta-108';
select pg_temp.superuser();
select pg_temp.login('e1080000-0000-0000-0000-000000000001');
select pg_temp.fails($$select public.delete_my_listing('master', (select id from public.master_listings where slug = 'lm-usta-108'))$$, 'begona usta e''lonini o''chira olmaydi', 'not_found');
select pg_temp.superuser();
select pg_temp.login('e1080000-0000-0000-0000-000000000003');
select public.delete_my_listing('master', (select id from public.master_listings where slug = 'lm-usta-108'));
select pg_temp.ok((select status = 'draft' and deleted_at is not null from public.master_listings where slug = 'lm-usta-108'), 'usta e''loni o''chirildi: qoralama, yashirin, qator saqlandi');
select pg_temp.superuser();

rollback;
\echo '✓ E''lonlarim: o''chirish, to''xtatish, murojaatlar (0108) testlari o''tdi'
