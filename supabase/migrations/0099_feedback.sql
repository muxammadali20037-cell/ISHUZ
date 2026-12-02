-- 0099: Taklif va shikoyat (ega, 2026-12-02: "taklif va shikoyat uchun oyna bo'lsin, har bitta oynada — bizga odamlarning
-- taklifi, shikoyati muhim"). Har sahifadagi «Fikr» tugmasidan yuboriladi; mehmon ham yubora oladi.
--
-- Yozish faqat serverda (service_role): server amali tezlik cheklovi va spam tuzog'i bilan qabul qiladi, shuning uchun
-- anon/authenticated rollariga INSERT berilmaydi. O'qish va "ko'rildi / hal qilindi" — shikoyatlarni ko'ra oladigan adminlar
-- (has_admin_permission: reports.view / reports.resolve; ikki bosqichli kirish talab qilinadi).
-- Ixtiyoriy aloqa (telefon yoki Telegram) — faqat javob berish uchun, boshqa joyda ko'rsatilmaydi.
-- Mavjud jadval va ma'lumot o'zgarmaydi; qayta ishga tushirsa xavfsiz.

create table if not exists public.feedback (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('suggestion', 'complaint')),
  message     text not null check (length(btrim(message)) between 3 and 2000),
  contact     text check (contact is null or length(contact) <= 100),
  page        text check (page is null or length(page) <= 300),
  locale      text check (locale is null or length(locale) <= 5),
  profile_id  uuid references public.profiles(id) on delete set null,
  status      text not null default 'new' check (status in ('new', 'read', 'done')),
  handled_by  uuid references public.profiles(id) on delete set null,
  handled_at  timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists feedback_status_created_idx on public.feedback (status, created_at desc);
create index if not exists feedback_profile_idx on public.feedback (profile_id);
create index if not exists feedback_handled_by_idx on public.feedback (handled_by);

alter table public.feedback enable row level security;

revoke all on public.feedback from anon, authenticated;
grant select, update (status, handled_by, handled_at) on public.feedback to authenticated;
grant all on public.feedback to service_role;

drop policy if exists feedback_admin_read on public.feedback;
create policy feedback_admin_read on public.feedback for select to authenticated
  using ((select public.has_admin_permission('reports.view')));

drop policy if exists feedback_admin_update on public.feedback;
create policy feedback_admin_update on public.feedback for update to authenticated
  using ((select public.has_admin_permission('reports.resolve')))
  with check ((select public.has_admin_permission('reports.resolve')));
