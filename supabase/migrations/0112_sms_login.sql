-- SMS orqali kirish (Eskiz; ega, 2026-12-23: «telefon raqam orqali kirish — telefonga SMS kelsin»).
-- Telegram'ga ulanmagan raqamga kod SMS bilan yuboriladi: bunday kod Telegram hisobiga emas, raqamga bog'lanadi
-- (telegram_user_id bo'sh). Telegram kodlari avvalgidek (channel = 'telegram').
alter table public.login_codes alter column telegram_user_id drop not null;
alter table public.login_codes add column if not exists channel text not null default 'telegram';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'login_codes_channel_check') then
    alter table public.login_codes add constraint login_codes_channel_check
      check (channel in ('telegram', 'sms') and (channel = 'sms' or telegram_user_id is not null));
  end if;
end $$;
comment on column public.login_codes.channel is 'kod qayerga yuborilgan: telegram (bot) yoki sms (Eskiz)';
