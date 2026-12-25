-- 0116 · Davlat bazasidagi vakansiyalar (ish.mehnat.uz): import faqat token bilan; token va bo'laklar jadvali yopiq;
-- ommaga faqat faol qatorlar; yakka tartibdagi tadbirkorning ismi va JShShIR saqlanmaydi; bir xillari birlashadi;
-- 0117: aloqa raqami faqat bitta faol vakansiya uchun, bosilganda.
\set ON_ERROR_STOP on
\set QUIET on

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

begin;

insert into public.gov_import_tokens (token_hash, expires_at, note)
values (encode(extensions.digest('sql-test-token-0123456789abcdefghij', 'sha256'), 'hex'), now() + interval '1 hour', 'sql test'),
       (encode(extensions.digest('sql-old-token-0123456789abcdefghijk', 'sha256'), 'hex'), now() - interval '1 minute', 'muddati o''tgan');

select pg_temp.anon();
select pg_temp.fails($$select public.gov_import_batch('noto''g''ri-token-0123456789abcdefghijkl', 'run0000000001', '[]'::jsonb)$$, 'tokensiz import yo''q', '42501');
select pg_temp.fails($$select public.gov_import_batch('sql-old-token-0123456789abcdefghijk', 'run0000000001', '[]'::jsonb)$$, 'muddati o''tgan token ishlamaydi', '42501');
select pg_temp.fails($$select public.gov_import_finish('x', 'run0000000001', true)$$, 'tokensiz yakunlash yo''q', '42501');
select pg_temp.fails($$select * from public.gov_import_need_details('x', 10)$$, 'tokensiz batafsil ro''yxati yo''q', '42501');
select pg_temp.fails($$select public.gov_import_details('x', '[]'::jsonb)$$, 'tokensiz batafsil yozish yo''q', '42501');
select pg_temp.fails($$select public.gov_map_nodes(10)$$, 'kasb moslash funksiyasi yopiq', '42501');
select pg_temp.fails($$select public.gov_import_authorized('x')$$, 'token tekshiruvi yopiq', '42501');
select pg_temp.fails($$select * from public.gov_import_tokens$$, 'tokenlar jadvali yopiq', '42501');
select pg_temp.fails($$select * from public.gov_vacancy_items$$, 'bo''laklar jadvali yopiq', '42501');
select pg_temp.fails($$insert into public.gov_vacancies (group_key, external_id, title, title_lat, company_name, company_lat) values ('x|y|z', 1, 'a', 'a', 'b', 'b')$$, 'to''g''ridan-to''g''ri yozib bo''lmaydi', '42501');

select pg_temp.fails($$select public.gov_import_batch('sql-test-token-0123456789abcdefghij', 'bad run!', '[]'::jsonb)$$, 'run nomi tekshiriladi', '22023');
select pg_temp.ok((select public.gov_import_batch('sql-test-token-0123456789abcdefghij', 'run0000000001', '[
  {"id": 1, "t": "Ҳайдовчи", "tr": "Водитель", "c": "\"TEST AVTO\" MCHJ", "tin": "300000001", "s7": "1726262", "sal": "4200000.00", "d": "2026-12-25"},
  {"id": 2, "t": "Ҳайдовчи", "c": "\"TEST AVTO\" MCHJ", "tin": "300000001", "s7": "1726262", "sal": "3900000", "d": "2026-12-24"},
  {"id": 3, "t": "Ошпаз", "c": "ISM FAMILIYA O''G''LI", "tin": "31234567890123", "s7": "1703202", "sal": "2000000", "d": "2026-12-25"},
  {"id": 4, "t": "Тикувчи", "c": "Fabrika", "tin": "300000002", "s7": "1703202", "d": "2026-12-25", "phones": ["+998901234567"]}
]'::jsonb) ->> 'groups')::int = 3, 'bir xillari birlashadi (4 ta → 3 guruh)');
select pg_temp.ok((select (public.gov_import_finish('sql-test-token-0123456789abcdefghij', 'run0000000001', true) ->> 'active')::int) = 3, 'yakunlash: 3 ta faol');

select pg_temp.superuser();
select pg_temp.ok((select slots = 2 and salary = 4200000 and title_lat = 'Haydovchi' and external_id = 2 from public.gov_vacancies where title_lat = 'Haydovchi'), 'o''rinlar soni, eng katta maosh, lotin nom, eng yangi id');
select pg_temp.ok((select company_name = '' and company_tin is null and company_person from public.gov_vacancies where title_lat = 'Oshpaz'), 'yakka tartibdagi tadbirkor: ismi va JShShIR saqlanmaydi');
select pg_temp.ok(not exists (select 1 from public.gov_vacancies where row_to_json(gov_vacancies)::text ~ '998901234567'), 'telefon saqlanmaydi');
select pg_temp.ok((select region_id is not null and district_id is not null from public.gov_vacancies where title_lat = 'Haydovchi'), 'viloyat va tuman SOATO bo''yicha');

-- keyingi o'tishda ko'rinmagan — yopiladi va ommaga ko'rinmaydi
select pg_temp.anon();
select pg_temp.ok((select (public.gov_import_batch('sql-test-token-0123456789abcdefghij', 'run0000000002', '[{"id": 5, "t": "Ҳайдовчи", "c": "\"TEST AVTO\" MCHJ", "tin": "300000001", "s7": "1726262", "sal": "4200000", "d": "2026-12-26"}]'::jsonb) ->> 'groups')::int) = 1, 'ikkinchi o''tish');
select pg_temp.ok((select (public.gov_import_finish('sql-test-token-0123456789abcdefghij', 'run0000000002', true) ->> 'closed')::int) = 2, 'ko''rinmay qolgan 2 tasi yopildi');
select pg_temp.ok((select count(*) from public.gov_vacancies) = 1, 'anon faqat faol qatorlarni ko''radi');
select pg_temp.ok((select count(*) from public.search_gov_vacancies(null, 'haydovchi', null, null, 10, 0)) = 1, 'qidiruv: lotin so''z');
select pg_temp.ok((select count(*) from public.search_gov_vacancies(null, 'водитель', null, null, 10, 0)) = 1, 'qidiruv: ruscha so''z');
select pg_temp.ok((select count(*) from public.search_gov_vacancies(null, 'oshpaz', null, null, 10, 0)) = 0, 'yopilgani qidiruvda yo''q');

-- 0117: ish beruvchining aloqa raqami — faqat bosilganda (bitta faol vakansiya), jadval yopiq
select pg_temp.ok((select public.gov_import_details('sql-test-token-0123456789abcdefghij', '[{"id": 5, "phones": ["+998 (71) 200-00-01", "712000001", "abc"]}]'::jsonb)) = 1, 'batafsil + raqam');
select pg_temp.ok((select public.gov_vacancy_phones_public((select id from public.gov_vacancies where title_lat = 'Haydovchi'))) = array['+998712000001'], 'raqam: bitta, +998 ko''rinishida');
select pg_temp.fails($$select * from public.gov_vacancy_phones$$, 'raqamlar jadvali yopiq', '42501');
select pg_temp.superuser();
select pg_temp.ok((select public.gov_vacancy_phones_public(g.id) is null from public.gov_vacancies g where g.title_lat = 'Tikuvchi'), 'yopilgan vakansiya raqami berilmaydi');

rollback;
