-- Payme sandbox (test.paycom.uz) uchun sinov buyurtmalari — Supabase → SQL Editor'da (prod, ISHUZ-EU) bir marta Run.
--
-- Nima qiladi: egasi (yagona faol super_admin) hisobiga 3 ta kutilayotgan buyurtma — hamyonni to'ldirish, 5 000 so'm.
-- Natija jadvalidagi order_id larni sandbox'da "order_id" maydoniga yozasiz, summa — 500000 (tiyin).
--   · 1-stsenariy (yaratish → bekor) — 1-buyurtma; 2-stsenariy (yaratish → bajarish → bekor) — 2-buyurtma; 3-si — zaxira.
--   · Sinovda pul hamyonga tushadi, bekor qilinganda qaytariladi (0102) — yakunda balans o'zgarmaydi.
-- Talab: 0102 qo'llangan bo'lsin (supabase/prod/pending.sql).

insert into public.payments (profile_id, purpose, amount)
select a.profile_id, 'wallet_topup', 5000
from public.admin_users a, generate_series(1, 3)
where a.role = 'super_admin' and a.is_active
returning order_no as order_id, amount * 100 as summa_tiyinda;

-- Sinovdan keyin ishlatilmay qolgan sinov buyurtmalarini yopish (ixtiyoriy, alohida Run):
-- update public.payments set status = 'cancelled', cancelled_at = now()
-- where purpose = 'wallet_topup' and status = 'pending' and provider is null and amount = 5000
--   and profile_id in (select profile_id from public.admin_users where role = 'super_admin' and is_active);
