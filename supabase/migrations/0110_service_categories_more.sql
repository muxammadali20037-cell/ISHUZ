-- 0110 — Xizmatlar: barcha keng tarqalgan xizmatlar (ega, 2026-12-16: "hamma xizmatlar kirsin bunga"). 0109 dagi 6 tadan
-- keyin yana 8 ta tur: avto usta, haydovchi/taksi, tikuvchi, bog'-hovli, enaga va qarovchi, foto-video, IT/dizayn/SMM,
-- buxgalter/yurist/tarjimon. Ro'yxatda yo'g'i — «Boshqa xizmatlar» (o'z nomi bilan). Faqat ma'lumotnomaga qo'shiladi.
-- Qayta ishga tushirish xavfsiz.

insert into public.master_categories (slug, name_uz, name_ru, name_en, name_oz, icon, sort_order) values
  ('auto',      'Avto ustasi',                    'Автомастер',                          'Car repair',                       'Авто устаси',                       'car', 46),
  ('transport', 'Haydovchi va taksi',             'Водитель и такси',                    'Drivers and taxi',                 'Ҳайдовчи ва такси',                 'taxi', 102),
  ('tailor',    'Tikuvchi va kiyim ta''miri',     'Швея и ремонт одежды',                'Tailoring and alterations',        'Тикувчи ва кийим таъмири',          'shirt', 113),
  ('garden',    'Bog'' va hovli',                 'Сад и двор',                          'Garden and yard',                  'Боғ ва ҳовли',                      'trees', 113),
  ('care',      'Enaga va qarovchi',              'Няня и сиделка',                      'Nannies and caregivers',           'Энага ва қаровчи',                  'heart', 113),
  ('photo',     'Foto va video',                  'Фото и видео',                        'Photo and video',                  'Фото ва видео',                     'camera', 116),
  ('digital',   'IT, dizayn va SMM',              'IT, дизайн и SMM',                    'IT, design and SMM',               'IT, дизайн ва SMM',                 'code', 119),
  ('business',  'Buxgalter, yurist, tarjimon',    'Бухгалтер, юрист, переводчик',        'Accounting, legal, translation',   'Бухгалтер, юрист, таржимон',        'briefcase', 119)
on conflict (slug) do nothing;

-- Demo e'lonlar yoqilgan bazada (sinov/stend) — yangi turlarga ham 4 tadan; prod'da demo yo'q — hech narsa qo'shilmaydi
do $$
begin
  if exists (select 1 from public.master_listings where is_demo) then
    perform public.master_demo_seed();
  end if;
end $$;
