-- 0095: Payme fiskal cheklari (SetFiscalData). Payme chekni soliq tizimida (OFD) ro'yxatdan o'tkazgach SetFiscalData
-- yuboradi: PERFORM — to'lov cheki, CANCEL — qaytarish cheki. Chek havolasi (ofd.soliq.uz) saqlanadi: foydalanuvchi
-- «To'lovlarim»da, admin «To'lovlar»da ko'radi (avval saqlanmasdi — faqat Payme kabinetida edi).
--
-- Yozish — faqat server (service_role: /api/payments/payme). O'qish — to'lov egasi va settings.manage admin (payments_own
-- bilan bir xil qoida). Payme bir chekni qayta yuborsa — o'sha qator yangilanadi (to'lov + tur bo'yicha bitta).
-- Yangi jadval; mavjud ma'lumot o'zgarmaydi; qayta ishga tushirsa xavfsiz.

create table if not exists public.payment_receipts (
  payment_id uuid not null references public.payments (id) on delete cascade,
  type text not null check (type in ('PERFORM', 'CANCEL')),
  -- OFD javobi: 0 — ro'yxatdan o'tdi; boshqasi — xato (message da sababi)
  status_code integer,
  message text check (message is null or length(message) <= 500),
  terminal_id text check (terminal_id is null or length(terminal_id) <= 100),
  receipt_id text check (receipt_id is null or length(receipt_id) <= 100),
  fiscal_sign text check (fiscal_sign is null or length(fiscal_sign) <= 100),
  -- faqat soliq.uz dagi https havola (server tekshiradi; bu yerda — oxirgi himoya)
  qr_code_url text check (qr_code_url is null or (qr_code_url ~ '^https://([a-z0-9-]+\.)*soliq\.uz/' and length(qr_code_url) <= 1000)),
  -- OFD sanasi Payme yuborgan ko'rinishda (masalan 20231122153012)
  receipt_date text check (receipt_date is null or length(receipt_date) <= 40),
  received_at timestamptz not null default now(),
  primary key (payment_id, type)
);

alter table public.payment_receipts enable row level security;

drop policy if exists payment_receipts_read on public.payment_receipts;
create policy payment_receipts_read on public.payment_receipts for select to authenticated
  using (
    exists (select 1 from public.payments p where p.id = payment_id and p.profile_id = (select auth.uid()))
    or (select public.has_admin_permission('settings.manage'))
  );

revoke all on public.payment_receipts from public, anon, authenticated;
grant select on public.payment_receipts to authenticated;
grant all on public.payment_receipts to service_role;
