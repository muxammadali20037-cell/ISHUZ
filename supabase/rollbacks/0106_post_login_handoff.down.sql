-- 0106 ni qaytarish: mehmon e'lon javoblari jadvali va kirish so'rovidagi qaytish sahifasi olib tashlanadi.
-- Eslatma: guest_post_handoffs dagi (1 soatlik) javoblar o'chadi — kirishga ketgan mehmon savollarga qaytadan javob beradi.
drop table if exists public.guest_post_handoffs;

drop function if exists public.telegram_web_login_create(text, text, text, text);
create or replace function public.telegram_web_login_create(p_token_hash text, p_browser_hash text, p_user_agent text)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid;
begin
  delete from public.telegram_web_logins where expires_at < now() - interval '1 day';
  insert into public.telegram_web_logins (token_hash, browser_hash, user_agent)
  values (p_token_hash, p_browser_hash, left(nullif(trim(p_user_agent), ''), 120))
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.telegram_web_login_create(text, text, text) from public, anon, authenticated;
grant execute on function public.telegram_web_login_create(text, text, text) to service_role;

alter table public.telegram_web_logins drop constraint if exists telegram_web_logins_next_path;
alter table public.telegram_web_logins drop column if exists next_path;
