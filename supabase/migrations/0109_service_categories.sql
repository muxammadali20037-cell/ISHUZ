-- 0109 — Xizmatlar: yangi xizmat turlari (ega, 2026-12-16: "printer ustasi o'zini xizmatini taklif qilyapti, ketring
-- xizmatlari bo'lishi mumkin… xizmat ko'rsatishdagi o'zini xizmatlarini taklif qila olishi kerak").
-- Faqat ma'lumotnomaga qo'shiladi (mavjud e'lonlar va kategoriyalar o'zgarmaydi). Qayta ishga tushirish xavfsiz.

insert into public.master_categories (slug, name_uz, name_ru, name_en, name_oz, icon, sort_order) values
  ('computer', 'Kompyuter, telefon va orgtexnika', 'Компьютеры, телефоны и оргтехника', 'Computers, phones and office equipment', 'Компьютер, телефон ва оргтехника', 'monitor', 45),
  ('cleaning', 'Tozalash xizmati',                 'Уборка',                            'Cleaning',                               'Тозалаш хизмати',                  'sparkles', 112),
  ('catering', 'Ketring va oshpaz',                'Кейтеринг и повар',                 'Catering and cooking',                   'Кетринг ва ошпаз',                 'chef', 114),
  ('events',   'To''y va tadbirlar',               'Свадьбы и мероприятия',             'Weddings and events',                    'Тўй ва тадбирлар',                 'party', 116),
  ('beauty',   'Go''zallik xizmati',               'Услуги красоты',                    'Beauty services',                        'Гўзаллик хизмати',                 'scissors', 117),
  ('tutor',    'Repetitor va kurslar',             'Репетиторы и курсы',                'Tutors and lessons',                     'Репетитор ва курслар',             'book', 118)
on conflict (slug) do nothing;

-- Demo e'lonlar yoqilgan bazada (sinov/stend: har kategoriyada 4 ta) — yangi turlarga ham 4 tadan, holat izchil qolsin.
-- Prod'da demo e'lonlar olib tashlangan — u yerda hech narsa qo'shilmaydi (shart: demo e'lon bor bo'lsa).
do $$
begin
  if exists (select 1 from public.master_listings where is_demo) then
    perform public.master_demo_seed();
  end if;
end $$;
