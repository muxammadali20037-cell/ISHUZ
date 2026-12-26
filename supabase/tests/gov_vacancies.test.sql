-- 0116 · Davlat bazasidagi vakansiyalar (ish.mehnat.uz, 0119 dan — osonish.uz, vacancy.gov.uz): import faqat token bilan; token va bo'laklar jadvali yopiq;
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
select pg_temp.ok((select count(*) from public.search_gov_vacancies(null, null, null, null, 50, 0)) = 1, 'qidiruv (SECURITY DEFINER, 0123): matnsiz ham faqat faol');
select pg_temp.ok((select prosecdef from pg_proc where oid = 'public.search_gov_vacancies(uuid, text, uuid, uuid, int, int, bigint)'::regprocedure), 'qidiruv SECURITY DEFINER — indekslar RLS ostida ham ishlaydi');

-- 0117: ish beruvchining aloqa raqami — faqat bosilganda (bitta faol vakansiya), jadval yopiq
select pg_temp.ok((select public.gov_import_details('sql-test-token-0123456789abcdefghij', '[{"id": 5, "phones": ["+998 (71) 200-00-01", "712000001", "abc"]}]'::jsonb)) = 1, 'batafsil + raqam');
select pg_temp.ok((select public.gov_vacancy_phones_public((select id from public.gov_vacancies where title_lat = 'Haydovchi'))) = array['+998712000001'], 'raqam: bitta, +998 ko''rinishida');
select pg_temp.fails($$select * from public.gov_vacancy_phones$$, 'raqamlar jadvali yopiq', '42501');
select pg_temp.superuser();
select pg_temp.ok((select public.gov_vacancy_phones_public(g.id) is null from public.gov_vacancies g where g.title_lat = 'Tikuvchi'), 'yopilgan vakansiya raqami berilmaydi');

-- 0119: bir nechta manba — osonish.uz, vacancy.gov.uz
select pg_temp.anon();
select pg_temp.fails($$select public.gov_import_batch('sql-test-token-0123456789abcdefghij', 'run0000000003', '[]'::jsonb, 'boshqa')$$, 'noma''lum manba rad etiladi', '22023');
select pg_temp.ok((select (r ->> 'duplicates')::int = 1 and (r ->> 'groups')::int = 2 from (select public.gov_import_batch('sql-test-token-0123456789abcdefghij', 'run0000000003', '[
  {"id": 900, "t": "Ҳайдовчи", "c": "\"TEST AVTO\" MCHJ", "tin": "300000001", "s7": "1726262", "sal": "5000000", "d": "2026-12-26"},
  {"id": 901, "t": "Sotuvchi", "c": "ALIYEV VALI", "tin": "412345678", "s7": "1726262", "sal": "3593", "d": "2026-12-26"},
  {"id": 902, "t": "Kassir", "c": "\"SAVDO\" MCHJ", "tin": "300000003", "s7": "1726262", "sal": "4200000000", "d": "2026-12-26"}
]'::jsonb, 'osonish') r) x), 'osonish: ish.mehnat.uz''da bori qo''shilmaydi, qolgan 2 tasi qo''shiladi');
select pg_temp.ok((select public.gov_import_details('sql-test-token-0123456789abcdefghij', '[{"id": 902, "duties": "Kassada ishlash", "phones": ["+998901112233"]}]'::jsonb, 'osonish')) = 1, 'osonish: batafsil va raqam o''z manbasiga yoziladi');
select pg_temp.ok((select count(*) from public.gov_import_need_details('sql-test-token-0123456789abcdefghij', 100, 'osonish')) = 1, 'batafsil navbati — faqat o''z manbasidan');
select pg_temp.ok((select public.gov_import_details('sql-test-token-0123456789abcdefghij', '[{"id": 902, "duties": "x"}]'::jsonb)) = 0, 'standart manba (mehnat) boshqa manba qatoriga yozmaydi');
select pg_temp.ok((select (public.gov_import_finish('sql-test-token-0123456789abcdefghij', 'run0000000003', true, 'osonish') ->> 'closed')::int) = 0, 'osonish yakunlash ish.mehnat.uz qatorlarini yopmaydi');
select pg_temp.ok((select count(*) from public.search_gov_vacancies(null, 'haydovchi', null, null, 10, 0)) = 1, 'ikki manbada bo''lsa ham bitta ko''rinadi');
select pg_temp.ok((select source = 'osonish' from public.search_gov_vacancies(null, 'kassir', null, null, 10, 0)), 'qidiruv natijasida manba');

select pg_temp.ok((select (public.gov_import_batch('sql-test-token-0123456789abcdefghij', 'run0000000004', '[
  {"id": 7001, "t": "Navbatchi hamshira", "c": "Toshkent shahar ko''p tarmoqli shifoxonasi", "tin": "311553968", "reg": "Toshkent shahri  , Chilonzor tumani", "sal": "3000000", "d": "2026-12-26"},
  {"id": 7002, "t": "Navbatchi hamshira", "c": "Toshkent shahar ko''p tarmoqli shifoxonasi", "tin": "311553968", "reg": "Toshkent shahri  , Chilonzor tumani", "sal": "3000000", "d": "2026-12-26"},
  {"id": 7003, "t": "Hokim yordamchisi", "c": "Chimboy tuman hokimligi", "tin": "201301759", "reg": "Qoraqalpog‘iston Respublikasi , Chimboy tumani", "d": "2026-12-20"}
]'::jsonb, 'davxizmat') ->> 'groups')::int) = 2, 'vacancy.gov.uz: bir xil lavozimlar birlashadi');
select pg_temp.ok((select public.gov_import_details('sql-test-token-0123456789abcdefghij', '[{"id": 7002, "date_stop": "2099-12-30"}, {"id": 7003, "date_stop": "2026-01-01"}]'::jsonb, 'davxizmat')) = 2, 'vacancy.gov.uz: ariza muddati yoziladi');
select pg_temp.ok((select (public.gov_import_finish('sql-test-token-0123456789abcdefghij', 'run0000000004', true, 'davxizmat') ->> 'closed')::int) = 1, 'muddati o''tgan tanlov yopiladi');

select pg_temp.ok((select (public.gov_import_batch('sql-test-token-0123456789abcdefghij', 'run0000000005', '[
  {"id": 910, "t": "Tikuvchi", "c": "BIRINCHI SHAXS", "tin": "412345670", "s7": "1703202", "d": "2026-12-26"},
  {"id": 911, "t": "Tikuvchi", "c": "IKKINCHI SHAXS", "tin": "512345670", "s7": "1703202", "d": "2026-12-26"}
]'::jsonb, 'osonish') ->> 'groups')::int) = 2, 'jismoniy shaxslar vakansiyalari birlashtirilmaydi (har birining o''z raqami)');

select pg_temp.superuser();
select pg_temp.ok((select company_name = '' and company_lat = '' and company_tin is null and company_person from public.gov_vacancies where title_lat = 'Sotuvchi'), 'shaxsiy STIR (9 raqam): ismi va STIR saqlanmaydi');
select pg_temp.ok(not exists (select 1 from public.gov_vacancies where group_key ~ '412345670|512345670|412345678'), 'shaxs STIR''i kalitda ham yo''q');
select pg_temp.ok((select salary is null from public.gov_vacancies where title_lat = 'Sotuvchi') and (select salary is null from public.gov_vacancies where title_lat = 'Kassir'), 'aqlga sig''maydigan maosh ko''rsatilmaydi');
select pg_temp.ok((select slots = 2 and district_id = (select id from public.districts where soato = '1726294') and region_id = (select id from public.regions where soato = '1726')
                   from public.gov_vacancies where source = 'davxizmat' and title_lat = 'Navbatchi hamshira'), 'hudud matni bo''yicha viloyat va tuman');
select pg_temp.ok((select public.gov_vacancy_phones_public(g.id) = array['+998901112233'] from public.gov_vacancies g where g.title_lat = 'Kassir'), 'osonish raqami — bosilganda');
select pg_temp.ok((select count(*) from public.gov_vacancies where active and source = 'mehnat') = 1, 'ish.mehnat.uz faol qatori joyida');

rollback;
