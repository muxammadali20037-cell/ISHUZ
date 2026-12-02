-- 0100: «Fikr» — nima yoqmaganini yozdirmasdan bilish (ega, 2026-12-02: "biror tugma yoqmasa, ishlamasa — tasvirlashga
-- vaqti ketadi, nimadir o'ylash kerak"; tanlangani: «Joyini ko'rsatish» va xatoda «Xabar berish").
--
--  · context — xabar bilan o'zi qo'shiladigan ma'lumot: qurilma (telefon/kompyuter), ilova yoki sayt, ekran o'lchami,
--    brauzer, oxirgi xatolar, bosilgan joy nomi, qaysi xato chiqqani. Server tekshirib, qisqartirib yozadi.
--  · shot_path — «Joyini ko'rsatish» rasmi (foydalanuvchi ko'rgan ekran, bosilgan joy qizil doirada; kiritilgan matn va
--    telefon raqamlar rasmda yashirilgan). Yopiq `feedback` bucket'ida: faqat server kaliti yozadi va o'qiydi,
--    admin panel rasmni server orqali (reports.view tekshirilib) ko'rsatadi.
--  · Rasm, bosilgan joy yoki xato bilan kelgan xabarda matn ixtiyoriy (odam yozmasa ham bo'ladi).
-- Mavjud ma'lumot o'zgarmaydi; qayta ishga tushirsa xavfsiz.

alter table public.feedback add column if not exists context jsonb;
alter table public.feedback add column if not exists shot_path text;

alter table public.feedback drop constraint if exists feedback_context_check;
alter table public.feedback add constraint feedback_context_check
  check (context is null or (jsonb_typeof(context) = 'object' and pg_column_size(context) <= 8192));

alter table public.feedback drop constraint if exists feedback_shot_path_check;
alter table public.feedback add constraint feedback_shot_path_check
  check (shot_path is null or shot_path ~ '^[0-9]{4}/[0-9]{2}/[0-9a-f-]{36}\.jpg$');

-- matn: 2000 belgigacha; 3 belgidan qisqa bo'lsa — faqat rasm, bosilgan joy yoki xato bilan
alter table public.feedback drop constraint if exists feedback_message_check;
alter table public.feedback drop constraint if exists feedback_message_ok;
alter table public.feedback add constraint feedback_message_ok
  check (
    length(btrim(message)) <= 2000
    and (length(btrim(message)) >= 3 or shot_path is not null or coalesce(context ? 'target', false) or coalesce(context ? 'error', false))
  );

-- rasmlar: yopiq bucket, faqat JPEG, 1 MB gacha. storage.objects uchun siyosat yo'q — anon/authenticated na o'qiydi,
-- na yozadi (faqat server kaliti)
do $$
begin
  if not exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    raise notice 'storage sxemasi yo''q — o''tkazib yuborildi';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('feedback', 'feedback', false, 1048576, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
end $$;
