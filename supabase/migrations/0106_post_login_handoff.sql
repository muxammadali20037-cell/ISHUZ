-- 0106: mehmon e'lonini "Joylash" → kirish qadamida yo'qotmaslik (ega, 2026-12-10: "odamlar qolsin, e'lonini joylasin").
--
-- Statistika (3–10 dekabr): kirmasdan e'lon kartasigacha yetgan 34 kishidan taxminan uchdan ikkisi "Joylash"dagi kirishda
-- to'xtagan. Sabab: Telegram orqali kirishda bot "Ochish" tugmasi saytni boshqa brauzerda (Telegram ichida) va bosh chatda
-- ochardi — e'lon javoblari esa birinchi brauzerning xotirasida qolardi: odam hamma savolga qaytadan javob berishi kerak edi.
--
--   1. telegram_web_logins.next_path — kirish so'ralgan sahifa; bot "Ochish" endi o'sha sahifani ochadi.
--   2. guest_post_handoffs — mehmon "Joylash"ni bosganda e'lon javoblari serverda 1 soat turadi (bir martalik kalit
--      havolada; bazada faqat xeshi). Kirgan odam qaysi brauzerda ochmasin — javoblar qaytadi va e'lon joylanadi; olingan
--      zahoti o'chiriladi, 1 kundan eskilari tozalanadi. Jadvalga faqat server kaliti kiradi.
-- Mavjud ma'lumot o'zgarmaydi; qayta ishga tushirsa xavfsiz.

alter table public.telegram_web_logins add column if not exists next_path text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'telegram_web_logins_next_path') then
    alter table public.telegram_web_logins add constraint telegram_web_logins_next_path
      check (next_path is null or (length(next_path) <= 300 and left(next_path, 1) = '/' and left(next_path, 2) <> '//'));
  end if;
end $$;

-- so'rov yaratish: endi qaytish sahifasi bilan (eski 3 argumentli chaqiruv ham ishlaydi — p_next_path ixtiyoriy)
drop function if exists public.telegram_web_login_create(text, text, text);
create or replace function public.telegram_web_login_create(p_token_hash text, p_browser_hash text, p_user_agent text, p_next_path text default null)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid;
begin
  delete from public.telegram_web_logins where expires_at < now() - interval '1 day';
  insert into public.telegram_web_logins (token_hash, browser_hash, user_agent, next_path)
  values (p_token_hash, p_browser_hash, left(nullif(trim(p_user_agent), ''), 120),
          case when length(p_next_path) <= 300 and left(p_next_path, 1) = '/' and left(p_next_path, 2) <> '//' then p_next_path end)
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.telegram_web_login_create(text, text, text, text) from public, anon, authenticated;
grant execute on function public.telegram_web_login_create(text, text, text, text) to service_role;

create table if not exists public.guest_post_handoffs (
  id          uuid primary key default gen_random_uuid(),
  secret_hash text not null,
  answers     jsonb not null,
  created_at  timestamptz not null default now(),
  constraint guest_post_handoffs_hash_format check (secret_hash ~ '^[0-9a-f]{64}$'),
  constraint guest_post_handoffs_size check (pg_column_size(answers) <= 8192)
);
create index if not exists idx_guest_post_handoffs_created on public.guest_post_handoffs (created_at);
alter table public.guest_post_handoffs enable row level security;
-- siyosat yo'q: faqat server kaliti
revoke all on public.guest_post_handoffs from public, anon, authenticated;
grant all on public.guest_post_handoffs to service_role;
