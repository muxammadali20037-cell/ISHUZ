-- ISH TOPDIM · prod bazani yangilash: 0111…0111 migratsiyalari BITTA faylda (1 ta).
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

-- ═══════════════ 0111_service_catalog.sql ═══════════════
-- 0111 — Xizmatlar katalogi (ega, 2026-12-17: "ISHTOPDIM AI SERVICES MARKETPLACE" — 1-bosqich «Katalog + AI qidiruv").
-- 1) master_groups — 16 bo'lim (A–P) + «Boshqa»; master_categories.group_id va .licensed (tibbiy — «Malakasi tekshirilmagan»).
-- 2) Yangi turlar: tibbiy parvarish, yetkazib berish, hayvonlar, ijara, xavfsizlik.
-- 3) master_services — har turdagi aniq xizmatlar (4 tilda, sinonimlar, davriylik, litsenziya) — usta e'loni chiplari, qidiruv
--    lug'ati va admin boshqaruvi shu jadvaldan. Qo'lda yozilgan ro'yxat (kod) endi yo'q — bitta manba.
-- 4) master_search_logs — qidiruv statistikasi va AI xatosini admin tuzatishi (foydalanuvchi ID'si saqlanmaydi).
-- 5) master_search() — reyting bo'yicha qidiruv: xizmat mosligi > tuman > reyting > hozir ishlayotgani > narx; faqat haqiqiy e'lonlar
--    (demo — eng oxirida, faqat stendda). master_popular_services() — ko'p qidirilgan xizmatlar (kamida 3 marta).
-- Qayta ishga tushirish xavfsiz (if not exists / on conflict).

-- ---------------------------------------------------------------------------------------------------
-- 1. Bo'limlar
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.master_groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9_]{2,40}$'),
  name_uz text not null check (char_length(name_uz) between 2 and 80),
  name_ru text not null check (char_length(name_ru) between 2 and 80),
  name_en text not null check (char_length(name_en) between 2 and 80),
  name_oz text not null check (char_length(name_oz) between 2 and 80),
  icon text not null default 'grid' check (icon ~ '^[a-z0-9-]{2,40}$'),
  sort_order int not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.master_groups enable row level security;
drop policy if exists master_groups_read on public.master_groups;
create policy master_groups_read on public.master_groups for select to anon, authenticated using (true);
drop policy if exists master_groups_admin on public.master_groups;
create policy master_groups_admin on public.master_groups for all to authenticated
  using ((select public.has_admin_permission('categories.manage'))) with check ((select public.has_admin_permission('categories.manage')));
grant select on public.master_groups to anon, authenticated;
grant insert, update, delete on public.master_groups to authenticated;

insert into public.master_groups (slug, name_uz, name_ru, name_en, name_oz, icon, sort_order) values
  ('home', 'Uy va maishiy xizmatlar', 'Дом и быт', 'Home services', 'Уй ва маиший хизматлар', 'house', 10),
  ('tech', 'Texnika va elektronika', 'Техника и электроника', 'Electronics and appliances', 'Техника ва электроника', 'cpu', 20),
  ('auto', 'Avtomobil xizmatlari', 'Автоуслуги', 'Car services', 'Автомобил хизматлари', 'car', 30),
  ('beauty', 'Go''zallik va parvarish', 'Красота и уход', 'Beauty and care', 'Гўзаллик ва парвариш', 'sparkles', 40),
  ('health', 'Sog''liq va parvarish', 'Здоровье и уход', 'Health and care', 'Соғлиқ ва парвариш', 'heart-pulse', 50),
  ('family', 'Bolalar va oila', 'Дети и семья', 'Kids and family', 'Болалар ва оила', 'baby', 60),
  ('education', 'Ta''lim va o''rgatish', 'Обучение', 'Education and tutoring', 'Таълим ва ўргатиш', 'graduation-cap', 70),
  ('errands', 'Yetkazib berish va kundalik yordam', 'Доставка и поручения', 'Delivery and errands', 'Етказиб бериш ва кундалик ёрдам', 'package', 80),
  ('garden', 'Bog'' va hovli', 'Сад и двор', 'Garden and yard', 'Боғ ва ҳовли', 'trees', 90),
  ('build', 'Qurilish va ta''mirlash', 'Строительство и ремонт', 'Construction and renovation', 'Қурилиш ва таъмирлаш', 'hammer', 100),
  ('events', 'Tadbir va marosim', 'Праздники и мероприятия', 'Events and celebrations', 'Тадбир ва маросим', 'party', 110),
  ('tailor', 'Kiyim va tikuvchilik', 'Одежда и пошив', 'Clothing and tailoring', 'Кийим ва тикувчилик', 'shirt', 120),
  ('business', 'Biznes va ofis', 'Бизнес и офис', 'Business and office', 'Бизнес ва офис', 'briefcase', 130),
  ('pets', 'Hayvonlar', 'Животные', 'Pets', 'Ҳайвонлар', 'paw', 140),
  ('rental', 'Ijara', 'Аренда', 'Rentals', 'Ижара', 'tag', 150),
  ('special', 'Xavfsizlik va maxsus xizmatlar', 'Безопасность и спецуслуги', 'Security and special services', 'Хавфсизлик ва махсус хизматлар', 'shield', 160),
  ('other', 'Boshqa', 'Другое', 'Other', 'Бошқа', 'grid', 999)
on conflict (slug) do nothing;

alter table public.master_categories add column if not exists group_id uuid references public.master_groups (id) on delete set null;
alter table public.master_categories add column if not exists licensed boolean not null default false;
create index if not exists master_categories_group_idx on public.master_categories (group_id);
-- admin (categories.manage) turlarni ham o'zgartira oladi (0076'da faqat o'qish huquqi berilgan edi)
grant insert, update, delete on public.master_categories to authenticated;

-- ---------------------------------------------------------------------------------------------------
-- 2. Yangi turlar va bo'limlarga joylash
-- ---------------------------------------------------------------------------------------------------
insert into public.master_categories (slug, name_uz, name_ru, name_en, name_oz, icon, sort_order) values
  ('health', 'Tibbiy parvarish', 'Медицинский уход', 'Medical care', 'Тиббий парвариш', 'stethoscope', 501),
  ('errands', 'Yetkazib berish va topshiriqlar', 'Доставка и поручения', 'Delivery and errands', 'Етказиб бериш ва топшириқлар', 'package', 801),
  ('pets', 'Hayvonlarga xizmat', 'Услуги для животных', 'Pet services', 'Ҳайвонларга хизмат', 'paw', 1401),
  ('rental', 'Ijara va prokat', 'Прокат и аренда', 'Rentals', 'Ижара ва прокат', 'tag', 1501),
  ('security', 'Xavfsizlik va dezinfeksiya', 'Безопасность и дезинфекция', 'Security and pest control', 'Хавфсизлик ва дезинфексия', 'shield', 1602)
on conflict (slug) do nothing;

-- «Enaga va qarovchi»dagi keksalar va bemorlar parvarishi endi «Tibbiy parvarish»da — tur nomi aniqroq
update public.master_categories set name_uz = 'Enaga va bolalar', name_ru = 'Няни и дети', name_en = 'Nannies and kids', name_oz = 'Энага ва болалар'
where slug = 'care' and name_uz = 'Enaga va qarovchi';

update public.master_categories c set group_id = g.id, sort_order = v.sort_order, licensed = v.licensed
from (values
  ('plumber', 'home', 101, false),
  ('electric', 'home', 102, false),
  ('cleaning', 'home', 103, false),
  ('furniture', 'home', 104, false),
  ('moving', 'home', 105, false),
  ('ac', 'home', 106, false),
  ('computer', 'tech', 201, false),
  ('appliance', 'tech', 202, false),
  ('auto', 'auto', 301, false),
  ('transport', 'auto', 302, false),
  ('beauty', 'beauty', 401, false),
  ('health', 'health', 501, true),
  ('care', 'family', 601, false),
  ('tutor', 'education', 701, false),
  ('errands', 'errands', 801, false),
  ('garden', 'garden', 901, false),
  ('builder', 'build', 1001, false),
  ('repair', 'build', 1002, false),
  ('painter', 'build', 1003, false),
  ('welder', 'build', 1004, false),
  ('events', 'events', 1101, false),
  ('photo', 'events', 1102, false),
  ('catering', 'events', 1103, false),
  ('tailor', 'tailor', 1201, false),
  ('business', 'business', 1301, false),
  ('digital', 'business', 1302, false),
  ('pets', 'pets', 1401, false),
  ('rental', 'rental', 1501, false),
  ('locksmith', 'special', 1601, false),
  ('security', 'special', 1602, false),
  ('other', 'other', 9991, false)
) as v (slug, grp, sort_order, licensed)
join public.master_groups g on g.slug = v.grp
where c.slug = v.slug and c.group_id is null;

-- ---------------------------------------------------------------------------------------------------
-- 3. Aniq xizmatlar
-- ---------------------------------------------------------------------------------------------------
do $$ begin
  create type public.service_frequency as enum ('daily', 'weekly', 'monthly', 'few_per_year', 'once', 'on_demand');
exception when duplicate_object then null; end $$;

create table if not exists public.master_services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.master_categories (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9_]{2,40}$'),
  name_uz text not null check (char_length(name_uz) between 2 and 40),
  name_ru text not null check (char_length(name_ru) between 2 and 40),
  name_en text not null check (char_length(name_en) between 2 and 40),
  name_oz text not null check (char_length(name_oz) between 2 and 40),
  synonyms text[] not null default '{}' check (cardinality(synonyms) <= 60),
  frequency public.service_frequency not null default 'on_demand',
  licensed boolean not null default false,
  sort_order int not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category_id, slug)
);
create index if not exists master_services_category_idx on public.master_services (category_id, sort_order);
alter table public.master_services enable row level security;
drop policy if exists master_services_read on public.master_services;
create policy master_services_read on public.master_services for select to anon, authenticated using (true);
drop policy if exists master_services_admin on public.master_services;
create policy master_services_admin on public.master_services for all to authenticated
  using ((select public.has_admin_permission('categories.manage'))) with check ((select public.has_admin_permission('categories.manage')));
grant select on public.master_services to anon, authenticated;
grant insert, update, delete on public.master_services to authenticated;

drop trigger if exists master_services_touch on public.master_services;
create trigger master_services_touch before update on public.master_services
  for each row execute function public.set_updated_at();

insert into public.master_services (category_id, slug, name_uz, name_ru, name_en, name_oz, frequency, licensed, synonyms, sort_order)
select c.id, v.slug, v.name_uz, v.name_ru, v.name_en, v.name_oz, v.frequency::public.service_frequency, v.licensed, v.synonyms, v.sort_order
from (values
  ('ac', 'install', 'Konditsioner o''rnatish', 'Установка кондиционера', 'AC installation', 'Кондитсионер ўрнатиш', 'on_demand', false, array['konditsioner o''rnatish', 'kondey qo''yish', 'split o''rnatish']::text[], 10),
  ('ac', 'clean', 'Tozalash va servis', 'Чистка и обслуживание', 'Cleaning and service', 'Тозалаш ва сервис', 'few_per_year', false, array['konditsioner tozalash', 'kondey chistka', 'chistka kondicionera']::text[], 20),
  ('ac', 'freon', 'Freon to''ldirish', 'Заправка фреоном', 'Freon refill', 'Фреон тўлдириш', 'few_per_year', false, array['freon', 'zapravka kondicionera', 'sovutmayapti']::text[], 30),
  ('ac', 'repair', 'Ta''mirlash', 'Ремонт', 'Repair', 'Таъмирлаш', 'on_demand', false, array['konditsioner ishlamayapti', 'kondey buzildi', 'remont kondicionera']::text[], 40),
  ('ac', 'dismantle', 'Demontaj (yechish)', 'Демонтаж', 'Dismantling', 'Демонтаж (ечиш)', 'on_demand', false, array['konditsioner yechish', 'demontaj']::text[], 50),
  ('plumber', 'pipes', 'Quvur o''tkazish', 'Прокладка труб', 'Pipe laying', 'Қувур ўтказиш', 'on_demand', false, array['truba', 'quvur', 'vodoprovod']::text[], 10),
  ('plumber', 'taps', 'Kran va smesitel', 'Краны и смесители', 'Taps and mixers', 'Кран ва смесител', 'on_demand', false, array['kran', 'smesitel', 'kran oqyapti', 'kranimdan suv oqyapti']::text[], 20),
  ('plumber', 'toilet', 'Unitaz va rakovina o''rnatish', 'Установка унитаза и раковины', 'Toilet and sink installation', 'Унитаз ва раковина ўрнатиш', 'on_demand', false, array['unitaz', 'rakovina', 'vanna']::text[], 30),
  ('plumber', 'sewer', 'Kanalizatsiya ochish', 'Прочистка канализации', 'Drain unclogging', 'Канализатсия очиш', 'on_demand', false, array['kanalizatsiya', 'zasor', 'tiqilib qoldi', 'kanalizatsiya to''lib qoldi']::text[], 40),
  ('plumber', 'pipe_clean', 'Suv quvurlarini tozalash', 'Промывка водопроводных труб', 'Water pipe cleaning', 'Сув қувурларини тозалаш', 'few_per_year', false, array['quvur tozalash', 'promyvka trub']::text[], 50),
  ('plumber', 'heater', 'Suv isitgich o''rnatish', 'Установка водонагревателя', 'Water heater installation', 'Сув иситгич ўрнатиш', 'on_demand', false, array['kotyol', 'kotel', 'boyler', 'suv isitgich', 'kalonka']::text[], 60),
  ('plumber', 'leak', 'Oqishni tuzatish', 'Устранение протечек', 'Leak repair', 'Оқишни тузатиш', 'on_demand', false, array['suv oqyapti', 'oqyapti', 'protechka', 'teshik']::text[], 70),
  ('plumber', 'radiator', 'Radiator ta''mirlash', 'Ремонт радиаторов', 'Radiator repair', 'Радиатор таъмирлаш', 'on_demand', false, array['radiator', 'batareya']::text[], 80),
  ('plumber', 'heating', 'Isitish tizimi (otopleniye)', 'Система отопления', 'Heating system', 'Иситиш тизими (отопление)', 'on_demand', false, array['otopleniye', 'isitish', 'isitish tizimi', 'issiq suv yo''q']::text[], 90),
  ('plumber', 'install', 'Santexnika montaji (yangi uy)', 'Монтаж сантехники', 'Plumbing installation', 'Сантехника монтажи (янги уй)', 'once', false, array['santexnik montaj', 'santexnika o''rnatish']::text[], 100),
  ('electric', 'wiring', 'Elektr sim tortish', 'Прокладка проводки', 'Wiring', 'Электр сим тортиш', 'on_demand', false, array['provodka', 'sim tortish', 'elektr simi']::text[], 10),
  ('electric', 'sockets', 'Rozetka va viklyuchatel', 'Розетки и выключатели', 'Sockets and switches', 'Розетка ва виключател', 'on_demand', false, array['rozetka', 'viklyuchatel', 'vyklyuchatel']::text[], 20),
  ('electric', 'lights', 'Lyustra va chiroq o''rnatish', 'Установка люстр и светильников', 'Chandelier and light installation', 'Люстра ва чироқ ўрнатиш', 'on_demand', false, array['lyustra', 'chiroq', 'svet', 'svetilnik']::text[], 30),
  ('electric', 'panel', 'Elektr shchit (avtomatlar)', 'Электрощит (автоматы)', 'Electrical panel (breakers)', 'Электр шчит (автоматлар)', 'on_demand', false, array['shchit', 'shitok', 'avtomat']::text[], 40),
  ('electric', 'fault', 'Nosozlikni topish', 'Поиск неисправностей', 'Fault finding', 'Носозликни топиш', 'on_demand', false, array['svet o''chdi', 'tok yo''q', 'elektr yo''q', 'qisqa tutashuv']::text[], 50),
  ('electric', 'montage', 'Elektr montaj (yangi uy)', 'Электромонтаж', 'Electrical installation', 'Электр монтаж (янги уй)', 'once', false, array['elektr montaj', 'elektromontaj']::text[], 60),
  ('cleaning', 'flat', 'Uy tozalash', 'Уборка квартир', 'Home cleaning', 'Уй тозалаш', 'weekly', false, array['uy tozalash', 'kvartira tozalash', 'uborka']::text[], 10),
  ('cleaning', 'general', 'Generalniy uborka', 'Генеральная уборка', 'Deep cleaning', 'Генералний уборка', 'few_per_year', false, array['generalniy', 'general uborka', 'to''liq tozalash']::text[], 20),
  ('cleaning', 'office', 'Ofis tozalash', 'Уборка офисов', 'Office cleaning', 'Офис тозалаш', 'weekly', false, array['ofis tozalash', 'uborka ofisa']::text[], 30),
  ('cleaning', 'after_repair', 'Ta''mirdan keyin tozalash', 'Уборка после ремонта', 'Post-renovation cleaning', 'Таъмирдан кейин тозалаш', 'once', false, array['remontdan keyin', 'posle remonta']::text[], 40),
  ('cleaning', 'windows', 'Deraza yuvish', 'Мытьё окон', 'Window washing', 'Дераза ювиш', 'monthly', false, array['deraza', 'oyna yuvish', 'okna']::text[], 50),
  ('cleaning', 'carpet', 'Gilam yuvish', 'Стирка ковров', 'Carpet washing', 'Гилам ювиш', 'few_per_year', false, array['gilam', 'kover', 'palas']::text[], 60),
  ('cleaning', 'sofa', 'Mebel tozalash (divan)', 'Химчистка мебели', 'Upholstery cleaning', 'Мебел тозалаш (диван)', 'few_per_year', false, array['divan', 'himchistka mebeli', 'kreslo']::text[], 70),
  ('cleaning', 'trash', 'Chiqindi chiqarish', 'Вывоз мусора', 'Trash removal', 'Чиқинди чиқариш', 'on_demand', false, array['musor', 'chiqindi', 'axlat']::text[], 80),
  ('furniture', 'assembly', 'Mebel yig''ish', 'Сборка мебели', 'Furniture assembly', 'Мебел йиғиш', 'on_demand', false, array['mebel yig''ish', 'sborka mebeli']::text[], 10),
  ('furniture', 'disassembly', 'Mebelni qismlarga ajratish', 'Разборка мебели', 'Furniture disassembly', 'Мебелни қисмларга ажратиш', 'on_demand', false, array['razborka mebeli']::text[], 20),
  ('furniture', 'kitchen', 'Oshxona mebeli o''rnatish', 'Установка кухонь', 'Kitchen installation', 'Ошхона мебели ўрнатиш', 'once', false, array['oshxona mebeli', 'kuxnya']::text[], 30),
  ('furniture', 'wardrobe', 'Shkaf-kupe yig''ish', 'Сборка шкафов-купе', 'Wardrobe assembly', 'Шкаф-купе йиғиш', 'on_demand', false, array['shkaf', 'kupe']::text[], 40),
  ('furniture', 'repair', 'Mebel ta''mirlash', 'Ремонт мебели', 'Furniture repair', 'Мебел таъмирлаш', 'on_demand', false, array['mebel ta''mir', 'remont mebeli']::text[], 50),
  ('moving', 'flat', 'Uy ko''chirish', 'Квартирный переезд', 'Home moving', 'Уй кўчириш', 'once', false, array['ko''chish', 'pereezd', 'uy ko''chirish']::text[], 10),
  ('moving', 'office', 'Ofis ko''chirish', 'Офисный переезд', 'Office moving', 'Офис кўчириш', 'once', false, array['ofis ko''chirish']::text[], 20),
  ('moving', 'city', 'Shahar ichida yuk tashish', 'Грузоперевозки по городу', 'City freight', 'Шаҳар ичида юк ташиш', 'on_demand', false, array['yuk tashish', 'gruzoperevozka', 'damas', 'labo', 'gazel']::text[], 30),
  ('moving', 'intercity', 'Viloyatlararo yuk tashish', 'Междугородние перевозки', 'Intercity freight', 'Вилоятлараро юк ташиш', 'on_demand', false, array['mejgorod yuk', 'viloyatga yuk']::text[], 40),
  ('moving', 'truck', 'Yuk mashinasi (soatbay, kunlik)', 'Грузовик с водителем (почасово, на день)', 'Truck with driver (hourly, daily)', 'Юк машинаси (соатбай, кунлик)', 'on_demand', false, array['yuk mashinasi', '3 tonnalik', '5 tonnalik', 'kamaz', 'isuzu']::text[], 50),
  ('moving', 'loaders', 'Yuk ortish va tushirish', 'Грузчики', 'Loaders', 'Юк ортиш ва тушириш', 'on_demand', false, array['gruzchik', 'hammol', 'yuk ortish']::text[], 60),
  ('computer', 'printer', 'Printer ta''mirlash', 'Ремонт принтеров', 'Printer repair', 'Принтер таъмирлаш', 'on_demand', false, array['printer', 'printer qog''oz tortmayapti', 'printer buzildi', 'orgtexnika']::text[], 10),
  ('computer', 'cartridge', 'Kartrij to''ldirish', 'Заправка картриджей', 'Cartridge refill', 'Картриж тўлдириш', 'monthly', false, array['kartrij', 'kartridj', 'zapravka']::text[], 20),
  ('computer', 'pc', 'Kompyuter ta''mirlash', 'Ремонт компьютеров', 'Computer repair', 'Компютер таъмирлаш', 'on_demand', false, array['kompyuter', 'komputer', 'sistemnik']::text[], 30),
  ('computer', 'laptop', 'Noutbuk ta''mirlash', 'Ремонт ноутбуков', 'Laptop repair', 'Ноутбук таъмирлаш', 'on_demand', false, array['noutbuk', 'notebook']::text[], 40),
  ('computer', 'phone', 'Telefon ta''mirlash', 'Ремонт телефонов', 'Phone repair', 'Телефон таъмирлаш', 'on_demand', false, array['telefon ustasi', 'telefon buzildi', 'iphone remont']::text[], 50),
  ('computer', 'screen', 'Telefon ekranini almashtirish', 'Замена экрана телефона', 'Phone screen replacement', 'Телефон экранини алмаштириш', 'on_demand', false, array['ekran', 'displey', 'ekran sindi']::text[], 60),
  ('computer', 'board', 'Elektron plata ta''mirlash', 'Ремонт электронных плат', 'Circuit board repair', 'Электрон плата таъмирлаш', 'on_demand', false, array['plata', 'paykash']::text[], 70),
  ('computer', 'windows', 'Windows o''rnatish', 'Установка Windows', 'Windows installation', 'Windows ўрнатиш', 'on_demand', false, array['windows', 'vindovs', 'pereustanovka']::text[], 80),
  ('computer', 'software', 'Dastur o''rnatish', 'Установка программ', 'Software installation', 'Дастур ўрнатиш', 'on_demand', false, array['dastur', 'programma', 'antivirus', '1c']::text[], 90),
  ('computer', 'network', 'Internet va Wi-Fi sozlash', 'Настройка интернета и Wi-Fi', 'Internet and Wi-Fi setup', 'Интернет ва Wi-Fi созлаш', 'on_demand', false, array['wifi', 'vay fay', 'router', 'internet ulash']::text[], 100),
  ('computer', 'data', 'Ma''lumotlarni tiklash', 'Восстановление данных', 'Data recovery', 'Маълумотларни тиклаш', 'on_demand', false, array['fayllar o''chib ketdi', 'vosstanovlenie dannyh', 'fleshka']::text[], 110),
  ('appliance', 'washer', 'Kir yuvish mashinasi ta''miri', 'Ремонт стиральных машин', 'Washing machine repair', 'Кир ювиш машинаси таъмири', 'on_demand', false, array['kir mashina', 'stiralka', 'kir yuvish']::text[], 10),
  ('appliance', 'fridge', 'Muzlatkich ta''miri', 'Ремонт холодильников', 'Fridge repair', 'Музлаткич таъмири', 'on_demand', false, array['muzlatgich', 'xolodilnik', 'sovutmayapti']::text[], 20),
  ('appliance', 'stove', 'Gaz plita va pech', 'Газовые плиты и духовки', 'Gas stoves and ovens', 'Газ плита ва печ', 'on_demand', false, array['plita', 'duxovka']::text[], 30),
  ('appliance', 'tv', 'Televizor ta''miri', 'Ремонт телевизоров', 'TV repair', 'Телевизор таъмири', 'on_demand', false, array['televizor', 'tv']::text[], 40),
  ('appliance', 'dishwasher', 'Idish yuvish mashinasi', 'Посудомоечные машины', 'Dishwasher repair', 'Идиш ювиш машинаси', 'on_demand', false, array['posudomoyka', 'idish yuvish']::text[], 50),
  ('appliance', 'microwave', 'Mikroto''lqinli pech', 'Микроволновки', 'Microwave repair', 'Микротўлқинли печ', 'on_demand', false, array['mikrovolnovka', 'pech']::text[], 60),
  ('appliance', 'small', 'Changyutgich va mayda texnika', 'Пылесосы и мелкая техника', 'Vacuum cleaners and small appliances', 'Чангютгич ва майда техника', 'on_demand', false, array['changyutgich', 'pylesos', 'dazmol', 'choynak']::text[], 70),
  ('auto', 'mechanic', 'Avtoslesar (avtomexanik)', 'Автослесарь', 'Car mechanic', 'Автослесар (автомеханик)', 'on_demand', false, array['avtomexanik', 'moto usta', 'mashina ustasi']::text[], 10),
  ('auto', 'electric', 'Avtoelektrik', 'Автоэлектрик', 'Auto electrician', 'Автоэлектрик', 'on_demand', false, array['avtoelektrik']::text[], 20),
  ('auto', 'diagnostics', 'Kompyuter diagnostika', 'Компьютерная диагностика', 'Car diagnostics', 'Компютер диагностика', 'on_demand', false, array['diagnostika', 'check engine']::text[], 30),
  ('auto', 'engine', 'Motor ta''mirlash', 'Ремонт двигателя', 'Engine repair', 'Мотор таъмирлаш', 'on_demand', false, array['motor', 'dvigatel', 'kapital']::text[], 40),
  ('auto', 'gearbox', 'Karobka ta''mirlash', 'Ремонт коробки передач', 'Gearbox repair', 'Каробка таъмирлаш', 'on_demand', false, array['karobka', 'korobka', 'avtomat karobka']::text[], 50),
  ('auto', 'oil', 'Moy almashtirish', 'Замена масла', 'Oil change', 'Мой алмаштириш', 'few_per_year', false, array['moy', 'maslo', 'zamena masla']::text[], 60),
  ('auto', 'tires', 'Shina ta''mirlash (vulkanizatsiya)', 'Шиномонтаж', 'Tire service', 'Шина таъмирлаш (вулканизатсия)', 'on_demand', false, array['vulkanizatsiya', 'shinomontaj', 'shina', 'balon teshildi']::text[], 70),
  ('auto', 'mobile_tire', 'Mobil shina xizmati (chiqib)', 'Выездной шиномонтаж', 'Mobile tire service', 'Мобил шина хизмати (чиқиб)', 'on_demand', false, array['yo''lda balon', 'vyezdnoy shinomontaj']::text[], 80),
  ('auto', 'balance', 'Balansirovka', 'Балансировка', 'Wheel balancing', 'Балансировка', 'few_per_year', false, array['balansirovka']::text[], 90),
  ('auto', 'alignment', 'Razval-sxojdeniya', 'Развал-схождение', 'Wheel alignment', 'Развал-схождения', 'few_per_year', false, array['razval', 'sxojdeniya', 'shodjenie']::text[], 100),
  ('auto', 'body', 'Kuzov bo''yash va ta''miri', 'Кузовной ремонт и покраска', 'Body work and paint', 'Кузов бўяш ва таъмири', 'on_demand', false, array['kuzov', 'kraska mashina', 'pokraska']::text[], 110),
  ('auto', 'polish', 'Polirovka', 'Полировка', 'Polishing', 'Полировка', 'few_per_year', false, array['polirovka']::text[], 120),
  ('auto', 'tint', 'Tonirovka', 'Тонировка', 'Window tinting', 'Тонировка', 'once', false, array['tonirovka', 'tonirovka qilish']::text[], 130),
  ('auto', 'wash', 'Avtomobil yuvish (chiqib)', 'Мойка автомобиля (выездная)', 'Car wash (mobile)', 'Автомобил ювиш (чиқиб)', 'weekly', false, array['moyka', 'avtomoyka', 'mashina yuvish']::text[], 140),
  ('auto', 'detailing', 'Salon kimyoviy tozalash', 'Химчистка салона', 'Interior detailing', 'Салон кимёвий тозалаш', 'few_per_year', false, array['ximchistka salona', 'salon tozalash']::text[], 150),
  ('auto', 'alarm', 'Signalizatsiya o''rnatish (avto)', 'Установка автосигнализации', 'Car alarm installation', 'Сигнализатсия ўрнатиш (авто)', 'once', false, array['avtosignalizatsiya', 'signalka']::text[], 160),
  ('auto', 'battery', 'Akkumulyator almashtirish', 'Замена аккумулятора', 'Battery replacement', 'Аккумулятор алмаштириш', 'on_demand', false, array['akkumulyator', 'akkumlyator o''tirib qoldi', 'prikurit']::text[], 170),
  ('auto', 'gas', 'Metan/propan uskunasi', 'Газовое оборудование', 'CNG/LPG equipment', 'Метан/propan ускунаси', 'on_demand', false, array['metan', 'propan', 'gaz ballon mashina']::text[], 180),
  ('auto', 'tow', 'Evakuator', 'Эвакуатор', 'Tow truck', 'Эвакуатор', 'on_demand', false, array['evakuator', 'shatakka olish', 'mashina yurmayapti']::text[], 190),
  ('auto', 'roadside', 'Yo''lda yordam', 'Помощь на дороге', 'Roadside assistance', 'Йўлда ёрдам', 'on_demand', false, array['yo''lda qoldim', 'pomosh na doroge']::text[], 200),
  ('transport', 'taxi', 'Taksi', 'Такси', 'Taxi', 'Такси', 'on_demand', false, array['taksi', 'taxi']::text[], 10),
  ('transport', 'driver', 'Shaxsiy haydovchi', 'Личный водитель', 'Personal driver', 'Шахсий ҳайдовчи', 'on_demand', false, array['haydovchi kerak', 'voditel']::text[], 20),
  ('transport', 'airport', 'Aeroport va vokzalga', 'Трансфер в аэропорт и на вокзал', 'Airport and station transfer', 'Аэропорт ва вокзалга', 'on_demand', false, array['aeroport', 'vokzal', 'transfer']::text[], 30),
  ('transport', 'intercity', 'Shaharlararo yo''lovchi', 'Междугородние поездки', 'Intercity rides', 'Шаҳарлараро йўловчи', 'on_demand', false, array['mejgorod', 'shaharlararo']::text[], 40),
  ('transport', 'school', 'Bolani maktabga olib borish', 'Развоз детей в школу', 'School runs', 'Болани мактабга олиб бориш', 'daily', false, array['maktabga olib borish', 'maktabdan olib kelish', 'bolani olib kelish']::text[], 50),
  ('transport', 'wedding', 'To''y mashinasi', 'Свадебный автомобиль', 'Wedding car', 'Тўй машинаси', 'once', false, array['to''y mashinasi', 'kortej']::text[], 60),
  ('beauty', 'hair', 'Soch turmagi va bo''yash', 'Стрижка и окрашивание', 'Haircut and coloring', 'Соч турмаги ва бўяш', 'monthly', false, array['soch', 'soch bo''yash', 'strijka']::text[], 10),
  ('beauty', 'barber', 'Sartarosh (erkaklar)', 'Барбер (мужской)', 'Barber', 'Сартарош (эркаклар)', 'monthly', false, array['sartarosh', 'parikmaxer', 'barber']::text[], 20),
  ('beauty', 'home_barber', 'Uyga keladigan sartarosh', 'Парикмахер на дом', 'Home hairdresser', 'Уйга келадиган сартарош', 'monthly', false, array['uyga sartarosh', 'parikmaxer na dom']::text[], 30),
  ('beauty', 'nails', 'Manikyur va pedikyur', 'Маникюр и педикюр', 'Manicure and pedicure', 'Маникюр ва педикюр', 'monthly', false, array['manikyur', 'pedikyur', 'nogot']::text[], 40),
  ('beauty', 'makeup', 'Makiyaj (vizajist)', 'Макияж (визажист)', 'Makeup artist', 'Макияж (визажист)', 'on_demand', false, array['makiyaj', 'vizajist']::text[], 50),
  ('beauty', 'brows', 'Qosh va kiprik', 'Брови и ресницы', 'Brows and lashes', 'Қош ва киприк', 'monthly', false, array['qosh', 'kiprik', 'resnitsy', 'brovi']::text[], 60),
  ('beauty', 'cosmetology', 'Kosmetolog', 'Косметолог', 'Cosmetologist', 'Косметолог', 'monthly', false, array['kosmetolog', 'yuz tozalash', 'chistka litsa']::text[], 70),
  ('beauty', 'depilation', 'Depilyatsiya', 'Депиляция', 'Depilation', 'Депилятсия', 'monthly', false, array['depilyatsiya', 'epilyatsiya', 'shugaring']::text[], 80),
  ('beauty', 'massage', 'Massaj', 'Массаж', 'Massage', 'Массаж', 'on_demand', false, array['massaj', 'massaj uyga']::text[], 90),
  ('beauty', 'spa', 'Spa', 'Спа', 'Spa', 'Спа', 'on_demand', false, array['spa']::text[], 100),
  ('beauty', 'bride', 'Kelin bezagi', 'Образ невесты', 'Bridal styling', 'Келин безаги', 'once', false, array['kelin', 'nevesta']::text[], 110),
  ('health', 'nurse', 'Hamshira (uyga)', 'Медсестра на дом', 'Home nurse', 'Ҳамшира (уйга)', 'on_demand', true, array['hamshira', 'medsestra']::text[], 10),
  ('health', 'home_care', 'Uyda tibbiy parvarish', 'Медицинский уход на дому', 'Home medical care', 'Уйда тиббий парвариш', 'on_demand', true, array['tibbiy parvarish', 'patronaj']::text[], 20),
  ('health', 'injection', 'Ukol va tomchi (malakali)', 'Уколы и капельницы', 'Injections and IV drips', 'Укол ва томчи (малакали)', 'on_demand', true, array['ukol', 'tomchi', 'kapelnitsa', 'ukol qilish']::text[], 30),
  ('health', 'physio', 'Fizioterapiya', 'Физиотерапия', 'Physiotherapy', 'Физиотерапия', 'on_demand', true, array['fizioterapiya', 'lfk']::text[], 40),
  ('health', 'rehab', 'Reabilitatsiya', 'Реабилитация', 'Rehabilitation', 'Реабилитатсия', 'on_demand', true, array['reabilitatsiya', 'insultdan keyin']::text[], 50),
  ('health', 'lab', 'Uydan tahlil olish', 'Забор анализов на дому', 'Home lab sample collection', 'Уйдан таҳлил олиш', 'on_demand', true, array['tahlil', 'analiz', 'qon tahlili']::text[], 60),
  ('health', 'elderly', 'Keksalarni parvarishlash', 'Уход за пожилыми', 'Elderly care', 'Кексаларни парваришлаш', 'daily', false, array['keksa', 'qariya', 'sidelka', 'buvimga qarash']::text[], 70),
  ('health', 'patient', 'Bemorni parvarishlash', 'Уход за больными', 'Patient care', 'Беморни парваришлаш', 'daily', false, array['bemor', 'yotib qolgan', 'lejachiy']::text[], 80),
  ('health', 'transport', 'Tibbiy transport', 'Медицинский транспорт', 'Medical transport', 'Тиббий транспорт', 'on_demand', false, array['tibbiy transport', 'bemorni olib borish']::text[], 90),
  ('care', 'nanny', 'Enaga', 'Няня', 'Nanny', 'Энага', 'daily', false, array['enaga', 'nyanya', 'bola qarash']::text[], 10),
  ('care', 'hourly', 'Soatbay bola qarovchi', 'Почасовая няня', 'Hourly babysitter', 'Соатбай бола қаровчи', 'on_demand', false, array['soatbay enaga', 'bebisitter']::text[], 20),
  ('care', 'educator', 'Tarbiyachi (uyga)', 'Воспитатель на дом', 'Home educator', 'Тарбиячи (уйга)', 'daily', false, array['tarbiyachi', 'vospitatel']::text[], 30),
  ('care', 'speech', 'Logoped', 'Логопед', 'Speech therapist', 'Логопед', 'weekly', true, array['logoped', 'gapirmayapti', 'nutq']::text[], 40),
  ('care', 'psych', 'Bolalar psixologi', 'Детский психолог', 'Child psychologist', 'Болалар психологи', 'weekly', true, array['psixolog', 'psiholog']::text[], 50),
  ('care', 'coach', 'Bolalar murabbiyi', 'Детский тренер', 'Kids'' coach', 'Болалар мураббийи', 'weekly', false, array['bolalar murabbiyi', 'trener dlya detey']::text[], 60),
  ('care', 'housekeeper', 'Uy yordamchisi', 'Домработница', 'Housekeeper', 'Уй ёрдамчиси', 'weekly', false, array['uy yordamchisi', 'domrabotnitsa']::text[], 70),
  ('tutor', 'english', 'Ingliz tili', 'Английский язык', 'English', 'Инглиз тили', 'weekly', false, array['ingliz', 'english', 'angliyskiy']::text[], 10),
  ('tutor', 'russian', 'Rus tili', 'Русский язык', 'Russian', 'Рус тили', 'weekly', false, array['rus tili', 'russkiy']::text[], 20),
  ('tutor', 'math', 'Matematika', 'Математика', 'Math', 'Математика', 'weekly', false, array['matematika', 'algebra', 'geometriya']::text[], 30),
  ('tutor', 'exams', 'IELTS, SAT va test tayyorlov', 'Подготовка к IELTS, SAT и тестам', 'IELTS, SAT and test prep', 'IELTS, SAT ва тест тайёрлов', 'weekly', false, array['ielts', 'sat', 'dtm', 'abituriyent']::text[], 40),
  ('tutor', 'school', 'Maktab fanlari (individual repetitor)', 'Школьные предметы (репетитор)', 'School subjects (private tutor)', 'Мактаб фанлари (индивидуал репетитор)', 'weekly', false, array['repetitor', 'individual', 'dars']::text[], 50),
  ('tutor', 'coding', 'IT va dasturlash', 'IT и программирование', 'IT and coding', 'IT ва дастурлаш', 'weekly', false, array['dasturlash', 'programmirovanie', 'python', 'it kurs']::text[], 60),
  ('tutor', 'computer', 'Kompyuter savodxonligi', 'Компьютерная грамотность', 'Computer literacy', 'Компютер саводхонлиги', 'weekly', false, array['kompyuter o''rganish', 'word excel']::text[], 70),
  ('tutor', 'design', 'Grafik dizayn va Photoshop', 'Графический дизайн и Photoshop', 'Graphic design and Photoshop', 'График дизайн ва Пҳотошоп', 'weekly', false, array['photoshop', 'fotoshop', 'dizayn darsi']::text[], 80),
  ('tutor', 'video', 'Video montaj darsi', 'Уроки видеомонтажа', 'Video editing lessons', 'Видео монтаж дарси', 'weekly', false, array['montaj o''rganish', 'premiere']::text[], 90),
  ('tutor', 'music', 'Musiqa (gitara, pianino)', 'Музыка (гитара, пианино)', 'Music (guitar, piano)', 'Мусиқа (гитара, пианино)', 'weekly', false, array['gitara', 'pianino', 'muzika']::text[], 100),
  ('tutor', 'driving', 'Haydovchilik darsi', 'Уроки вождения', 'Driving lessons', 'Ҳайдовчилик дарси', 'weekly', false, array['avtoinstruktor', 'haydashni o''rganish', 'prava']::text[], 110),
  ('tutor', 'chess', 'Shaxmat', 'Шахматы', 'Chess', 'Шахмат', 'weekly', false, array['shaxmat', 'shahmat']::text[], 120),
  ('tutor', 'sport', 'Sport murabbiy', 'Спортивный тренер', 'Sports coach', 'Спорт мураббий', 'weekly', false, array['murabbiy', 'trener', 'fitnes']::text[], 130),
  ('errands', 'food', 'Oziq-ovqat yetkazish', 'Доставка продуктов', 'Grocery delivery', 'Озиқ-овқат етказиш', 'on_demand', false, array['oziq-ovqat', 'produkt', 'dostavka produktov']::text[], 10),
  ('errands', 'pharmacy', 'Dorixonadan olib kelish', 'Доставка из аптеки', 'Pharmacy delivery', 'Дорихонадан олиб келиш', 'on_demand', false, array['dori', 'apteka', 'dorixona']::text[], 20),
  ('errands', 'documents', 'Hujjat yetkazish', 'Доставка документов', 'Document delivery', 'Ҳужжат етказиш', 'on_demand', false, array['hujjat', 'dokument']::text[], 30),
  ('errands', 'market', 'Bozordan olib kelish', 'Покупки на рынке', 'Market shopping', 'Бозордан олиб келиш', 'weekly', false, array['bozor', 'bozorga borib']::text[], 40),
  ('errands', 'queue', 'Navbatda turib berish', 'Постоять в очереди', 'Queue standing', 'Навбатда туриб бериш', 'on_demand', false, array['navbat', 'ochered']::text[], 50),
  ('errands', 'post', 'Pochta jo''natish', 'Отправка почты', 'Mail and parcels', 'Почта жўнатиш', 'on_demand', false, array['pochta', 'posilka']::text[], 60),
  ('errands', 'water', 'Suv yetkazish', 'Доставка воды', 'Water delivery', 'Сув етказиш', 'weekly', false, array['suv yetkazish', '19 litr', 'voda']::text[], 70),
  ('errands', 'gas', 'Gaz ballon yetkazish', 'Доставка газового баллона', 'Gas cylinder delivery', 'Газ баллон етказиш', 'monthly', false, array['gaz ballon', 'propan ballon']::text[], 80),
  ('errands', 'courier', 'Kuryer', 'Курьер', 'Courier', 'Курер', 'on_demand', false, array['kuryer', 'dostavka']::text[], 90),
  ('errands', 'tasks', 'Shaxsiy topshiriqlar', 'Личные поручения', 'Personal errands', 'Шахсий топшириқлар', 'on_demand', false, array['topshiriq', 'poruchenie', 'yordamchi kerak']::text[], 100),
  ('errands', 'hashar', 'Hashar (yordam)', 'Хашар (помощь)', 'Hashar (community help)', 'Ҳашар (ёрдам)', 'on_demand', false, array['hashar']::text[], 110),
  ('garden', 'gardener', 'Bog''bon', 'Садовник', 'Gardener', 'Боғбон', 'weekly', false, array['bog''bon', 'sadovnik']::text[], 10),
  ('garden', 'trees', 'Daraxt kesish va butash', 'Обрезка и спил деревьев', 'Tree trimming and felling', 'Дарахт кесиш ва буташ', 'few_per_year', false, array['daraxt kesish', 'butash', 'spil']::text[], 20),
  ('garden', 'planting', 'Daraxt va ko''chat ekish', 'Посадка деревьев и растений', 'Tree and plant planting', 'Дарахт ва кўчат экиш', 'few_per_year', false, array['ko''chat', 'daraxt ekish', 'posadka']::text[], 30),
  ('garden', 'flowers', 'Gul parvarishi', 'Уход за цветами', 'Flower care', 'Гул парвариши', 'weekly', false, array['gul', 'tsvety']::text[], 40),
  ('garden', 'lawn', 'Maysa o''rish', 'Покос травы', 'Lawn mowing', 'Майса ўриш', 'weekly', false, array['maysa', 'gazon', 'o''t o''rish']::text[], 50),
  ('garden', 'yard', 'Hovli tozalash', 'Уборка двора', 'Yard cleanup', 'Ҳовли тозалаш', 'monthly', false, array['hovli', 'dvor']::text[], 60),
  ('garden', 'pool', 'Hovuz tozalash', 'Чистка бассейна', 'Pool cleaning', 'Ҳовуз тозалаш', 'monthly', false, array['hovuz', 'basseyn']::text[], 70),
  ('garden', 'plot', 'Tomorqa ishlari', 'Работы на огороде', 'Vegetable plot work', 'Томорқа ишлари', 'few_per_year', false, array['tomorqa', 'ogorod']::text[], 80),
  ('garden', 'digging', 'Yer chopish', 'Перекопка земли', 'Digging', 'Ер чопиш', 'few_per_year', false, array['yer chopish', 'kopka']::text[], 90),
  ('garden', 'irrigation', 'Sug''orish tizimi', 'Системы полива', 'Irrigation systems', 'Суғориш тизими', 'once', false, array['sug''orish', 'poliv', 'tomchilatib']::text[], 100),
  ('garden', 'pest', 'Zararkunandalarga qarshi ishlov', 'Обработка от вредителей', 'Garden pest treatment', 'Зараркунандаларга қарши ишлов', 'few_per_year', false, array['zararkunanda', 'daraxtga dori sepish']::text[], 110),
  ('garden', 'landscape', 'Landshaft dizayn', 'Ландшафтный дизайн', 'Landscape design', 'Ландшафт дизайн', 'once', false, array['landshaft']::text[], 120),
  ('builder', 'crew', 'Qurilish brigadasi', 'Строительная бригада', 'Construction crew', 'Қурилиш бригадаси', 'once', false, array['brigada', 'quruvchilar', 'uy qurish']::text[], 10),
  ('builder', 'brick', 'G''isht terish', 'Кладка кирпича', 'Bricklaying', 'Ғишт териш', 'once', false, array['g''isht', 'kirpich', 'g''isht teruvchi']::text[], 20),
  ('builder', 'concrete', 'Beton quyish', 'Бетонные работы', 'Concrete work', 'Бетон қуйиш', 'once', false, array['beton', 'styajka']::text[], 30),
  ('builder', 'foundation', 'Poydevor', 'Фундамент', 'Foundations', 'Пойдевор', 'once', false, array['poydevor', 'fundament']::text[], 40),
  ('builder', 'roof', 'Tom yopish', 'Кровля', 'Roofing', 'Том ёпиш', 'once', false, array['tom', 'krovlya', 'shifer']::text[], 50),
  ('builder', 'roof_repair', 'Tom ta''mirlash', 'Ремонт крыши', 'Roof repair', 'Том таъмирлаш', 'on_demand', false, array['tom oqyapti', 'krysha techet']::text[], 60),
  ('builder', 'small', 'Kichik qurilish ishlari', 'Мелкие строительные работы', 'Small construction jobs', 'Кичик қурилиш ишлари', 'on_demand', false, array['kichik ish']::text[], 70),
  ('builder', 'architect', 'Arxitektor', 'Архитектор', 'Architect', 'Архитектор', 'once', false, array['arxitektor', 'loyiha', 'proekt doma']::text[], 80),
  ('builder', 'interior', 'Interyer dizayner', 'Дизайнер интерьера', 'Interior designer', 'Интерер дизайнер', 'once', false, array['interyer', 'dizayn kvartiry']::text[], 90),
  ('repair', 'flat', 'Kvartira ta''miri', 'Ремонт квартир', 'Flat renovation', 'Квартира таъмири', 'once', false, array['remont', 'evroremont', 'uy ta''miri']::text[], 10),
  ('repair', 'tiles', 'Kafel terish', 'Укладка плитки', 'Tiling', 'Кафел териш', 'once', false, array['kafel', 'plitka', 'kafelchi']::text[], 20),
  ('repair', 'drywall', 'Gipsokarton', 'Гипсокартон', 'Drywall', 'Гипсокартон', 'once', false, array['gipsokarton', 'gips']::text[], 30),
  ('repair', 'plaster', 'Suvoq va shpaklyovka', 'Штукатурка и шпаклёвка', 'Plastering', 'Сувоқ ва шпаклёвка', 'once', false, array['suvoq', 'shtukaturka', 'shpaklyovka', 'suvoqchi']::text[], 40),
  ('repair', 'floor', 'Laminat va linoleum yotqizish', 'Укладка ламината и линолеума', 'Laminate and linoleum laying', 'Ламинат ва линолеум ётқизиш', 'once', false, array['laminat', 'linoleum', 'pol']::text[], 50),
  ('repair', 'parquet', 'Parket yotqizish', 'Укладка паркета', 'Parquet laying', 'Паркет ётқизиш', 'once', false, array['parket', 'parketchi']::text[], 60),
  ('repair', 'doors', 'Eshik va rom o''rnatish', 'Установка дверей и окон', 'Door and window installation', 'Эшик ва ром ўрнатиш', 'on_demand', false, array['eshik', 'rom', 'plastik oyna', 'dver']::text[], 70),
  ('painter', 'walls', 'Devor bo''yash', 'Покраска стен', 'Wall painting', 'Девор бўяш', 'once', false, array['devor bo''yash', 'malyar', 'kraska']::text[], 10),
  ('painter', 'ceiling', 'Shift bo''yash', 'Покраска потолков', 'Ceiling painting', 'Шифт бўяш', 'once', false, array['shift', 'potolok']::text[], 20),
  ('painter', 'facade', 'Fasad bo''yash', 'Покраска фасадов', 'Facade painting', 'Фасад бўяш', 'once', false, array['fasad']::text[], 30),
  ('painter', 'wallpaper', 'Gulqog''oz yopishtirish', 'Поклейка обоев', 'Wallpapering', 'Гулқоғоз ёпиштириш', 'once', false, array['gulqog''oz', 'oboy']::text[], 40),
  ('welder', 'gates', 'Darvoza va panjara', 'Ворота и решётки', 'Gates and grilles', 'Дарвоза ва панжара', 'once', false, array['darvoza', 'panjara', 'vorota']::text[], 10),
  ('welder', 'frames', 'Metall konstruksiya', 'Металлоконструкции', 'Metal structures', 'Металл конструксия', 'once', false, array['metall konstruksiya']::text[], 20),
  ('welder', 'canopy', 'Ayvon va naves', 'Навесы', 'Canopies', 'Айвон ва навес', 'once', false, array['ayvon', 'naves']::text[], 30),
  ('welder', 'welding', 'Payvandlash ishlari', 'Сварочные работы', 'Welding work', 'Пайвандлаш ишлари', 'on_demand', false, array['payvand', 'svarka', 'svarshik']::text[], 40),
  ('events', 'host', 'Boshlovchi (tamada)', 'Ведущий (тамада)', 'Host (MC)', 'Бошловчи (тамада)', 'once', false, array['tamada', 'boshlovchi', 'vedushiy']::text[], 10),
  ('events', 'planner', 'To''y tashkilotchisi', 'Организатор свадеб', 'Wedding planner', 'Тўй ташкилотчиси', 'once', false, array['to''y tashkilotchisi', 'organizator']::text[], 20),
  ('events', 'decor', 'Dekorator (zal bezatish)', 'Декоратор (оформление зала)', 'Decorator', 'Декоратор (зал безатиш)', 'once', false, array['bezatish', 'dekor', 'shar']::text[], 30),
  ('events', 'florist', 'Florist (gul bezagi)', 'Флорист', 'Florist', 'Флорист (гул безаги)', 'once', false, array['florist', 'gul bezagi', 'buket']::text[], 40),
  ('events', 'music', 'Xonanda va musiqachilar', 'Певцы и музыканты', 'Singers and musicians', 'Хонанда ва мусиқачилар', 'once', false, array['xonanda', 'musiqachi', 'muzikant']::text[], 50),
  ('events', 'dj', 'DJ, ovoz va yorug''lik', 'DJ, звук и свет', 'DJ, sound and lighting', 'DJ, овоз ва ёруғлик', 'once', false, array['dj', 'ovoz uskunasi', 'yorug''lik']::text[], 60),
  ('events', 'karnay', 'Karnay-surnay', 'Карнай-сурнай', 'Karnay-surnay', 'Карнай-сурнай', 'once', false, array['karnay', 'surnay']::text[], 70),
  ('events', 'kids', 'Animator va bolalar bayrami', 'Аниматор и детские праздники', 'Animator and kids'' parties', 'Аниматор ва болалар байрами', 'once', false, array['animator', 'bolalar bayrami', 'tug''ilgan kun']::text[], 80),
  ('photo', 'wedding', 'To''y foto va videosi (to''y operatori)', 'Свадебная съёмка', 'Wedding photo and video', 'Тўй фото ва видеоси (тўй оператори)', 'once', false, array['to''y operatori', 'to''yga fotograf', 'svadebnyy fotograf']::text[], 10),
  ('photo', 'photographer', 'Fotograf', 'Фотограф', 'Photographer', 'Фотограф', 'once', false, array['fotograf', 'suratga olish']::text[], 20),
  ('photo', 'video', 'Videograf', 'Видеограф', 'Videographer', 'Видеограф', 'once', false, array['videograf', 'videosyomka', 'operator']::text[], 30),
  ('photo', 'session', 'Fotosessiya', 'Фотосессия', 'Photo session', 'Фотосессия', 'once', false, array['fotosessiya', 'fotosessiya kerak']::text[], 40),
  ('photo', 'kids', 'Bolalar fotografi', 'Детский фотограф', 'Kids'' photographer', 'Болалар фотографи', 'once', false, array['bolalar fotosi']::text[], 50),
  ('photo', 'product', 'Mahsulot suratga olish', 'Предметная съёмка', 'Product photography', 'Маҳсулот суратга олиш', 'once', false, array['predmetnaya syomka']::text[], 60),
  ('photo', 'edit', 'Video montaj', 'Видеомонтаж', 'Video editing', 'Видео монтаж', 'on_demand', false, array['montaj', 'videomontaj']::text[], 70),
  ('photo', 'drone', 'Dron bilan suratga olish', 'Съёмка с дрона', 'Drone filming', 'Дрон билан суратга олиш', 'once', false, array['dron', 'kvadrokopter']::text[], 80),
  ('catering', 'catering', 'Ketring', 'Кейтеринг', 'Catering', 'Кетринг', 'once', false, array['ketring', 'keytering']::text[], 10),
  ('catering', 'plov', 'To''yga osh damlash', 'Плов на свадьбу', 'Wedding plov', 'Тўйга ош дамлаш', 'once', false, array['osh', 'palov', 'plov', 'oshpaz kerak']::text[], 20),
  ('catering', 'home_cook', 'Uyga oshpaz', 'Повар на дом', 'Home cook', 'Уйга ошпаз', 'on_demand', false, array['oshpaz', 'povar']::text[], 30),
  ('catering', 'buffet', 'Furshet va banket', 'Фуршет и банкет', 'Buffet and banquet', 'Фуршет ва банкет', 'once', false, array['furshet', 'banket']::text[], 40),
  ('catering', 'waiters', 'Ofitsiantlar', 'Официанты', 'Waiters', 'Офитсиантлар', 'once', false, array['ofitsiant', 'ofitsant']::text[], 50),
  ('catering', 'cakes', 'Tort tayyorlash', 'Торты на заказ', 'Custom cakes', 'Торт тайёрлаш', 'once', false, array['tort', 'tort buyurtma', 'shirinlik']::text[], 60),
  ('catering', 'lunch', 'Ofisga tushlik yetkazish', 'Обеды в офис', 'Office lunches', 'Офисга тушлик етказиш', 'daily', false, array['tushlik', 'obed']::text[], 70),
  ('tailor', 'sew', 'Kiyim tikish', 'Пошив одежды', 'Tailoring', 'Кийим тикиш', 'on_demand', false, array['tikuvchi', 'tikish', 'atelye']::text[], 10),
  ('tailor', 'alter', 'Kiyim qisqartirish', 'Подгонка и укорачивание', 'Alterations', 'Кийим қисқартириш', 'on_demand', false, array['qisqartirish', 'ukorotit']::text[], 20),
  ('tailor', 'repair', 'Kiyim ta''mirlash', 'Ремонт одежды', 'Clothing repair', 'Кийим таъмирлаш', 'on_demand', false, array['kiyim ta''miri', 'zamok almashtirish']::text[], 30),
  ('tailor', 'national', 'Milliy kiyim tikish', 'Пошив национальной одежды', 'National clothing', 'Миллий кийим тикиш', 'once', false, array['milliy kiyim', 'atlas']::text[], 40),
  ('tailor', 'curtains', 'Parda tikish', 'Пошив штор', 'Curtains', 'Парда тикиш', 'once', false, array['parda', 'shtory']::text[], 50),
  ('tailor', 'iron', 'Dazmollash', 'Глажка белья', 'Ironing', 'Дазмоллаш', 'weekly', false, array['dazmol', 'glajka']::text[], 60),
  ('tailor', 'dry_clean', 'Kimyoviy tozalash (ximchistka)', 'Химчистка одежды', 'Dry cleaning', 'Кимёвий тозалаш (химчистка)', 'on_demand', false, array['ximchistka', 'himchistka']::text[], 70),
  ('tailor', 'shoes', 'Poyabzal ta''mirlash', 'Ремонт обуви', 'Shoe repair', 'Поябзал таъмирлаш', 'on_demand', false, array['poyabzal', 'etik', 'tufli']::text[], 80),
  ('tailor', 'bags', 'Sumka ta''mirlash', 'Ремонт сумок', 'Bag repair', 'Сумка таъмирлаш', 'on_demand', false, array['sumka']::text[], 90),
  ('tailor', 'design', 'Kiyim dizayni', 'Дизайн одежды', 'Fashion design', 'Кийим дизайни', 'once', false, array['dizayner kiyim', 'modelyer']::text[], 100),
  ('business', 'accounting', 'Buxgalteriya va soliq hisobotlari', 'Бухгалтерия и налоговая отчётность', 'Accounting and tax reports', 'Бухгалтерия ва солиқ ҳисоботлари', 'monthly', false, array['buxgalter', 'soliq', 'otchet']::text[], 10),
  ('business', 'legal', 'Yuridik maslahat (yurist)', 'Юридическая консультация', 'Legal advice', 'Юридик маслаҳат (юрист)', 'on_demand', false, array['yurist', 'huquqshunos']::text[], 20),
  ('business', 'advocate', 'Advokat', 'Адвокат', 'Attorney', 'Адвокат', 'on_demand', true, array['advokat', 'sud']::text[], 30),
  ('business', 'docs', 'Hujjat rasmiylashtirish', 'Оформление документов', 'Paperwork', 'Ҳужжат расмийлаштириш', 'on_demand', false, array['hujjat', 'litsenziya olish']::text[], 40),
  ('business', 'translate', 'Tarjimon', 'Переводчик', 'Translator', 'Таржимон', 'on_demand', false, array['tarjima', 'perevod']::text[], 50),
  ('business', 'notary', 'Notarial tarjima', 'Нотариальный перевод', 'Notarized translation', 'Нотариал таржима', 'on_demand', false, array['notarial']::text[], 60),
  ('business', 'consult', 'Biznes konsultant', 'Бизнес-консультант', 'Business consultant', 'Бизнес консултант', 'on_demand', false, array['konsultant', 'biznes maslahat']::text[], 70),
  ('business', 'plan', 'Biznes-reja', 'Бизнес-план', 'Business plan', 'Бизнес-режа', 'once', false, array['biznes reja']::text[], 80),
  ('business', 'typing', 'Matn terish', 'Набор текста', 'Typing', 'Матн териш', 'on_demand', false, array['matn terish', 'nabor teksta']::text[], 90),
  ('business', 'excel', 'Excel mutaxassisi', 'Специалист Excel', 'Excel specialist', 'Excel мутахассиси', 'on_demand', false, array['excel', 'jadval']::text[], 100),
  ('business', 'realty', 'Rieltor (uy-joy)', 'Риелтор', 'Real estate agent', 'Риэлтор (уй-жой)', 'on_demand', false, array['rieltor', 'makler']::text[], 110),
  ('digital', 'site', 'Sayt yaratish', 'Создание сайтов', 'Websites', 'Сайт яратиш', 'once', false, array['sayt', 'veb sayt', 'internet magazin']::text[], 10),
  ('digital', 'bot', 'Telegram bot', 'Telegram-бот', 'Telegram bot', 'Telegram бот', 'once', false, array['bot', 'telegram bot']::text[], 20),
  ('digital', 'apps', 'Mobil ilova', 'Мобильные приложения', 'Mobile apps', 'Мобил илова', 'once', false, array['ilova', 'prilojenie']::text[], 30),
  ('digital', 'design', 'Grafik dizayner', 'Графический дизайнер', 'Graphic designer', 'График дизайнер', 'on_demand', false, array['dizayner', 'banner']::text[], 40),
  ('digital', 'logo', 'Logotip dizayn', 'Дизайн логотипа', 'Logo design', 'Логотип дизайн', 'once', false, array['logo', 'logotip']::text[], 50),
  ('digital', 'smm', 'SMM (Instagram, Telegram)', 'SMM (Instagram, Telegram)', 'SMM (Instagram, Telegram)', 'SMM (Instagram, Telegram)', 'monthly', false, array['smm', 'instagram yuritish']::text[], 60),
  ('digital', 'target', 'Targetolog (reklama)', 'Таргетолог', 'Ads specialist', 'Таргетолог (реклама)', 'monthly', false, array['target', 'targetolog', 'reklama']::text[], 70),
  ('digital', 'copy', 'Kopirayter', 'Копирайтер', 'Copywriter', 'Копирайтер', 'on_demand', false, array['kopirayter', 'matn yozish']::text[], 80),
  ('digital', 'ads', 'Reklama tayyorlash (video, banner)', 'Создание рекламы (видео, баннеры)', 'Ad production (video, banners)', 'Реклама тайёрлаш (видео, баннер)', 'on_demand', false, array['reklama video', 'reklama tayyorlash']::text[], 90),
  ('pets', 'vet', 'Veterinar', 'Ветеринар', 'Veterinarian', 'Ветеринар', 'on_demand', true, array['veterinar', 'vet', 'mushuk kasal', 'it kasal']::text[], 10),
  ('pets', 'walk', 'It sayr qildirish', 'Выгул собак', 'Dog walking', 'It сайр қилдириш', 'daily', false, array['it sayr', 'vygul']::text[], 20),
  ('pets', 'groom', 'Hayvon yuvish (gruming)', 'Груминг', 'Pet grooming', 'Ҳайвон ювиш (груминг)', 'monthly', false, array['gruming', 'it yuvish', 'mushuk yuvish']::text[], 30),
  ('pets', 'care', 'Hayvon parvarishi', 'Уход за животными', 'Pet care', 'Ҳайвон парвариши', 'on_demand', false, array['hayvon qarash', 'mushukka qarash']::text[], 40),
  ('pets', 'boarding', 'Vaqtincha boqish (passajir)', 'Передержка', 'Pet sitting (boarding)', 'Вақтинча боқиш (пассажир)', 'on_demand', false, array['vaqtincha boqish', 'perederjka']::text[], 50),
  ('pets', 'hotel', 'Hayvonlar mehmonxonasi', 'Гостиница для животных', 'Pet hotel', 'Ҳайвонлар меҳмонхонаси', 'on_demand', false, array['zoogostinitsa']::text[], 60),
  ('pets', 'training', 'Hayvonlarni o''rgatish', 'Дрессировка', 'Pet training', 'Ҳайвонларни ўргатиш', 'weekly', false, array['dressirovka', 'it o''rgatish']::text[], 70),
  ('rental', 'car', 'Avtomobil ijarasi', 'Аренда автомобиля', 'Car rental', 'Автомобил ижараси', 'on_demand', false, array['mashina ijarasi', 'arenda avto', 'prokat']::text[], 10),
  ('rental', 'truck', 'Yuk mashinasi ijarasi', 'Аренда грузовика', 'Truck rental', 'Юк машинаси ижараси', 'on_demand', false, array['yuk mashina ijara', 'arenda gruzovika']::text[], 20),
  ('rental', 'construction', 'Qurilish uskunalari', 'Строительное оборудование', 'Construction equipment', 'Қурилиш ускуналари', 'on_demand', false, array['beton aralashtirgich', 'lesa', 'arenda instrumenta']::text[], 30),
  ('rental', 'drill', 'Perforator va drel', 'Перфоратор и дрель', 'Rotary hammer and drill', 'Перфоратор ва дрел', 'on_demand', false, array['perforator', 'drel']::text[], 40),
  ('rental', 'generator', 'Generator', 'Генератор', 'Generator', 'Генератор', 'on_demand', false, array['generator', 'dvijok']::text[], 50),
  ('rental', 'welder', 'Payvandlash apparati', 'Сварочный аппарат', 'Welding machine', 'Пайвандлаш аппарати', 'on_demand', false, array['svarka apparati']::text[], 60),
  ('rental', 'camera', 'Fotoapparat va videokamera', 'Фотоаппарат и видеокамера', 'Camera', 'Фотоаппарат ва видеокамера', 'on_demand', false, array['fotoapparat', 'kamera ijarasi']::text[], 70),
  ('rental', 'projector', 'Proyektor', 'Проектор', 'Projector', 'Проектор', 'on_demand', false, array['proyektor', 'proektor']::text[], 80),
  ('rental', 'sound', 'Ovoz uskunalari', 'Звуковое оборудование', 'Sound equipment', 'Овоз ускуналари', 'on_demand', false, array['kolonka', 'mikrofon ijarasi']::text[], 90),
  ('rental', 'furniture', 'Stol, stul va idish ijarasi', 'Аренда столов, стульев и посуды', 'Tables, chairs and tableware', 'Стол, стул ва идиш ижараси', 'on_demand', false, array['stol stul', 'idish ijarasi']::text[], 100),
  ('rental', 'tent', 'Chodir', 'Шатёр', 'Tent', 'Чодир', 'on_demand', false, array['chodir', 'shatyor']::text[], 110),
  ('rental', 'stroller', 'Bolalar aravachasi', 'Детская коляска', 'Baby stroller', 'Болалар аравачаси', 'on_demand', false, array['aravacha', 'kolyaska']::text[], 120),
  ('security', 'cctv', 'Videokuzatuv (kamera) o''rnatish', 'Установка видеонаблюдения', 'CCTV installation', 'Видеокузатув (камера) ўрнатиш', 'once', false, array['kamera o''rnatish', 'videokuzatuv', 'videonablyudenie']::text[], 10),
  ('security', 'intercom', 'Domofon o''rnatish va ta''miri', 'Домофоны', 'Intercoms', 'Домофон ўрнатиш ва таъмири', 'on_demand', false, array['domofon']::text[], 20),
  ('security', 'alarm', 'Signalizatsiya (uy, ofis)', 'Охранная сигнализация', 'Security alarm', 'Сигнализатсия (уй, офис)', 'once', false, array['signalizatsiya', 'oxrana']::text[], 30),
  ('security', 'fire', 'Yong''in xavfsizligi', 'Пожарная безопасность', 'Fire safety', 'Ёнғин хавфсизлиги', 'few_per_year', false, array['yong''in', 'ognetushitel', 'pojarnaya']::text[], 40),
  ('security', 'disinfection', 'Dezinfeksiya', 'Дезинфекция', 'Disinfection', 'Дезинфексия', 'few_per_year', false, array['dezinfeksiya']::text[], 50),
  ('security', 'insects', 'Dezinseksiya (tarakan, ploshitsa)', 'Дезинсекция (тараканы, клопы)', 'Insect control', 'Дезинсексия (таракан, плошитса)', 'few_per_year', false, array['tarakan', 'ploshitsa', 'klop', 'chumoli']::text[], 60),
  ('security', 'rodents', 'Deratizatsiya (kalamush, sichqon)', 'Дератизация (крысы, мыши)', 'Rodent control', 'Дератизатсия (каламуш, сичқон)', 'few_per_year', false, array['kalamush', 'sichqon', 'krysa']::text[], 70),
  ('locksmith', 'open', 'Qulf ochish', 'Вскрытие замков', 'Lock opening', 'Қулф очиш', 'on_demand', false, array['eshik ochilmayapti', 'kalit yo''qoldi', 'vskrytie']::text[], 10),
  ('locksmith', 'replace', 'Qulf almashtirish', 'Замена замков', 'Lock replacement', 'Қулф алмаштириш', 'on_demand', false, array['zamok', 'qulf']::text[], 20),
  ('locksmith', 'install', 'Eshikka qulf o''rnatish', 'Врезка замков', 'Lock installation', 'Эшикка қулф ўрнатиш', 'on_demand', false, array['vrezka']::text[], 30),
  ('locksmith', 'keys', 'Kalit yasash', 'Изготовление ключей', 'Key cutting', 'Калит ясаш', 'on_demand', false, array['kalit yasash', 'dublikat']::text[], 40)
) as v (category, slug, name_uz, name_ru, name_en, name_oz, frequency, licensed, synonyms, sort_order)
join public.master_categories c on c.slug = v.category
on conflict (category_id, slug) do nothing;

-- ---------------------------------------------------------------------------------------------------
-- 4. Qidiruv statistikasi (foydalanuvchi ID'si yo'q; 180 kundan eskisi o'chiriladi — pastdagi cron)
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.master_search_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  query text not null check (char_length(query) between 1 and 200),
  locale text not null default 'uz' check (locale in ('uz', 'oz', 'ru', 'en')),
  source text not null check (source in ('dictionary', 'ai', 'none')),
  category_id uuid references public.master_categories (id) on delete set null,
  service_id uuid references public.master_services (id) on delete set null,
  details jsonb not null default '{}'::jsonb check (pg_column_size(details) <= 4000),
  clarify boolean not null default false,
  result_count int not null default 0 check (result_count >= 0),
  region_id uuid references public.regions (id) on delete set null,
  corrected_category_id uuid references public.master_categories (id) on delete set null,
  corrected_service_id uuid references public.master_services (id) on delete set null,
  corrected_by uuid references public.profiles (id) on delete set null,
  corrected_at timestamptz
);
create index if not exists master_search_logs_created_idx on public.master_search_logs (created_at desc);
create index if not exists master_search_logs_service_idx on public.master_search_logs (service_id, created_at desc);
alter table public.master_search_logs enable row level security;
drop policy if exists master_search_logs_admin on public.master_search_logs;
create policy master_search_logs_admin on public.master_search_logs for select to authenticated
  using ((select public.has_admin_permission('categories.manage')));
grant select on public.master_search_logs to authenticated;
-- yozish — faqat server (service_role) orqali: brauzer statistikani soxtalashtira olmaydi

-- Admin AI xatosini tuzatadi: to'g'ri xizmat (yoki tur) belgilanadi va so'rov o'sha xizmatning sinonimlariga qo'shiladi —
-- keyingi safar shu gap lug'atdan (AI'siz) darhol topiladi
create or replace function public.master_search_log_correct(p_log bigint, p_category uuid default null, p_service uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_query text;
  v_cat uuid := p_category;
begin
  if not public.has_admin_permission('categories.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  select lower(btrim(regexp_replace(query, '\s+', ' ', 'g'))) into v_query from public.master_search_logs where id = p_log;
  if v_query is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_service is not null then
    select category_id into v_cat from public.master_services where id = p_service;
    if v_cat is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  elsif not exists (select 1 from public.master_categories where id = p_category) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  update public.master_search_logs
     set corrected_category_id = v_cat, corrected_service_id = p_service, corrected_by = auth.uid(), corrected_at = now()
   where id = p_log;
  if p_service is not null and char_length(v_query) between 3 and 60 then
    update public.master_services
       set synonyms = synonyms || v_query
     where id = p_service and not (v_query = any (synonyms)) and cardinality(synonyms) < 60;
  end if;
end $$;
revoke all on function public.master_search_log_correct(bigint, uuid, uuid) from public, anon;
grant execute on function public.master_search_log_correct(bigint, uuid, uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'ishuz-master-search-logs-purge';
    perform cron.schedule('ishuz-master-search-logs-purge', '17 3 * * *', $c$delete from public.master_search_logs where created_at < now() - interval '180 days'$c$);
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------------
-- 5. Qidiruv (reyting bilan) va ko'p qidirilgan xizmatlar
-- ---------------------------------------------------------------------------------------------------
-- p_terms — xizmat nomlari (4 tilda) va sinonimlari: e'londagi xizmatlar, sarlavha yoki tavsifda bo'lsa — yuqoriroq.
-- p_district — o'sha tumandagilar birinchi (filtr emas: qolgan viloyat ham ko'rinadi). Narx/reyting/tajriba — filtr.
create or replace function public.master_search(
  p_category uuid default null,
  p_terms text[] default null,
  p_region uuid default null,
  p_district uuid default null,
  p_query text default null,
  p_min_experience int default null,
  p_price_max int default null,
  p_min_rating numeric default null,
  p_sort text default 'best',
  p_limit int default 24,
  p_offset int default 0
)
returns table (
  id uuid, slug text, display_name text, title text, category_id uuid, category_slug text, experience_years int, services text[],
  region_id uuid, district_id uuid, service_area text, phone_public boolean, price_from int, price_to int, price_negotiable boolean,
  work_from time, work_to time, photos text[], avatar_url text, is_demo boolean, rating_avg numeric, rating_count int,
  published_at timestamptz, licensed boolean, score numeric, total_count bigint
)
language sql stable security definer set search_path = public as $$
  with terms as (
    select distinct lower(btrim(t)) as t from unnest(coalesce(p_terms, '{}'::text[])) t where char_length(btrim(t)) between 2 and 60 limit 40
  ), q as (
    select nullif(replace(replace(btrim(coalesce(p_query, '')), '%', ''), '_', ''), '') as q
  ), base as (
    select l.*, c.slug as c_slug, c.licensed as c_licensed, c.name_uz as c_name_uz, c.name_ru as c_name_ru, p.avatar_url as p_avatar,
           (now() at time zone 'Asia/Tashkent')::time as now_t
    from public.master_listings l
    join public.master_categories c on c.id = l.category_id
    left join public.profiles p on p.id = l.owner_profile_id
    where l.status = 'active' and c.is_active
      and (l.owner_profile_id is null or coalesce(not p.is_blocked, false))
      and (p_category is null or l.category_id = p_category)
      and (p_region is null or l.region_id = p_region)
      and (p_min_experience is null or l.experience_years >= p_min_experience)
      and (p_price_max is null or (l.price_from is not null and l.price_from <= p_price_max))
      and (p_min_rating is null or coalesce(l.rating_avg, 0) >= p_min_rating)
  ), scored as (
    select b.*,
      (select count(*) > 0 from terms, unnest(b.services) s where lower(s) like '%' || terms.t || '%') as svc_hit,
      (select count(*) > 0 from terms where lower(b.title) like '%' || terms.t || '%' or lower(coalesce(b.description, '')) like '%' || terms.t || '%') as text_hit,
      (select q.q is not null and (b.title ilike '%' || q.q || '%' or b.description ilike '%' || q.q || '%'
                                   or b.c_name_uz ilike '%' || q.q || '%' or b.c_name_ru ilike '%' || q.q || '%'
                                   or exists (select 1 from unnest(b.services) s where s ilike '%' || q.q || '%')) from q) as q_hit
    from base b
  )
  select s.id, s.slug, s.display_name, s.title, s.category_id, s.c_slug, s.experience_years, s.services,
         s.region_id, s.district_id, s.service_area, s.phone_public, s.price_from, s.price_to, s.price_negotiable,
         s.work_from, s.work_to, s.photos, s.p_avatar, s.is_demo, s.rating_avg, s.rating_count, s.published_at,
         s.c_licensed or exists (select 1 from public.master_services ms where ms.category_id = s.category_id and ms.licensed
                                   and (ms.name_uz = any (s.services) or ms.name_ru = any (s.services) or ms.name_en = any (s.services) or ms.name_oz = any (s.services))),
         round((case when s.svc_hit then 4 when s.text_hit then 2.5 else 0 end)
           + (case when p_district is not null and s.district_id = p_district then 3 else 0 end)
           + (case when s.rating_count > 0 then coalesce(s.rating_avg, 0) * 0.4 + least(s.rating_count, 20) * 0.03 else 0 end)
           + (case when s.work_from is not null and s.work_to is not null and s.now_t between s.work_from and s.work_to then 0.5 else 0 end)
           + (case when s.price_from is not null or s.price_negotiable then 0.2 else 0 end)
           + (case when s.photos is not null and cardinality(s.photos) > 0 then 0.2 else 0 end), 2) as score,
         count(*) over ()
  from scored s
  -- yozilgan gap bo'lsa — faqat mos kelganlar; xizmat so'zlari bo'lsa va tur tanlanmagan bo'lsa — ham faqat moslari
  where ((select q.q from q) is null or s.q_hit or s.svc_hit or s.text_hit)
    and (p_category is not null or not exists (select 1 from terms) or s.svc_hit or s.text_hit or s.q_hit)
  order by
    s.is_demo asc,
    case when p_sort = 'rating' then coalesce(s.rating_avg, 0) end desc nulls last,
    case when p_sort = 'experience' then s.experience_years end desc nulls last,
    case when p_sort = 'price' then s.price_from end asc nulls last,
    case when p_sort = 'new' then s.published_at end desc nulls last,
    score desc,
    s.published_at desc nulls last, s.id
  limit least(greatest(coalesce(p_limit, 24), 1), 60)
  offset greatest(coalesce(p_offset, 0), 0)
$$;
revoke all on function public.master_search(uuid, text[], uuid, uuid, text, int, int, numeric, text, int, int) from public;
grant execute on function public.master_search(uuid, text[], uuid, uuid, text, int, int, numeric, text, int, int) to anon, authenticated;

-- Ko'p qidirilgan xizmatlar (oxirgi N kun): kamida 3 marta qidirilgani — bitta odamning so'rovi ko'rinib qolmaydi
create or replace function public.master_popular_services(p_days int default 30, p_limit int default 8)
returns table (service_id uuid, searches bigint)
language sql stable security definer set search_path = public as $$
  select coalesce(l.corrected_service_id, l.service_id), count(*)
  from public.master_search_logs l
  join public.master_services s on s.id = coalesce(l.corrected_service_id, l.service_id) and s.is_active
  where l.created_at > now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 180))
  group by 1
  having count(*) >= 3
  order by 2 desc
  limit least(greatest(coalesce(p_limit, 8), 1), 24)
$$;
revoke all on function public.master_popular_services(int, int) from public;
grant execute on function public.master_popular_services(int, int) to anon, authenticated;

-- Demo e'lonlar yoqilgan bazada (stend) — yangi turlarga ham; prod'da demo yo'q — hech narsa qo'shilmaydi
do $$
begin
  if exists (select 1 from public.master_listings where is_demo) then
    perform public.master_demo_seed();
  end if;
end $$;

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
