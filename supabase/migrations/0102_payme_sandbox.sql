-- 0102: Payme sandbox (test.paycom.uz) talablariga moslash.
--
-- 1) CreateTransaction: buyurtmada boshqa faol (state=1) tranzaksiya bo'lsa endi -31008 («Невозможно выполнить операцию»).
--    Sandbox «В ожидании оплаты» holatidagi buyurtmaga yangi tranzaksiya uchun aynan -31008 ni kutadi (oldin -31099 edi).
-- 2) CancelTransaction state=2: sandbox bajarilgan tranzaksiyani bekor qilish muvaffaqiyatli bo'lishini kutadi.
--    Hamyonni to'ldirish (wallet_topup) bekor qilinadi: shu to'lov bilan tushgan summa (to'ldirish + bonus) hamyondan
--    qaytarib olinadi (tarixda 'adjust', manfiy), holat -2. Hamyonda shuncha pul qolmagan bo'lsa (ishlatilgan) — -31007.
--    Boshqa xizmatlar (e'lon, TOP, raqam ochish) allaqachon berilgan — avvalgidek -31007 (Payme protokoliga mos).
-- Takror qo'llash xavfsiz (create or replace; imzo va huquqlar o'zgarmaydi).

create or replace function public.payme_create(p_txn text, p_time bigint, p_order text, p_amount bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  p public.payments;
  r jsonb;
  now_ms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  select * into p from public.payments where provider = 'payme' and provider_txn_id = p_txn for update;
  if p.id is not null then
    if p.provider_state <> 1 then return public.payme_error(-31008, 'Amalni bajarib bo''lmaydi', 'Невозможно выполнить операцию', 'Unable to perform operation'); end if;
    if now_ms - p.provider_create_time > 43200000 then
      update public.payments set provider_state = -1, status = 'cancelled', cancel_reason = 4, provider_cancel_time = now_ms, cancelled_at = now() where id = p.id;
      return public.payme_error(-31008, 'Tranzaksiya muddati o''tgan', 'Время транзакции истекло', 'Transaction timed out');
    end if;
    return jsonb_build_object('result', jsonb_build_object('create_time', p.provider_create_time, 'transaction', p.id::text, 'state', 1));
  end if;

  r := public.payme_validate_order(p_order, p_amount);
  if r ? 'error' then return r; end if;
  select * into p from public.payments where id = (r ->> 'payment_id')::uuid for update;
  -- Buyurtma boshqa tranzaksiyada to'lanmoqda («В ожидании оплаты») — sandbox talabi: -31008
  if p.provider_txn_id is not null and p.provider_state = 1 then
    return public.payme_error(-31008, 'Buyurtma boshqa tranzaksiyada to''lanmoqda', 'Заказ ожидает оплаты в другой транзакции', 'Order is awaiting payment in another transaction');
  end if;
  update public.payments
  set provider = 'payme', provider_txn_id = p_txn, provider_state = 1, provider_create_time = p_time,
      provider_perform_time = null, provider_cancel_time = null, cancel_reason = null
  where id = p.id;
  return jsonb_build_object('result', jsonb_build_object('create_time', p_time, 'transaction', p.id::text, 'state', 1));
end $$;

create or replace function public.payme_cancel(p_txn text, p_reason int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  p public.payments;
  now_ms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  credited bigint;
  bal bigint;
begin
  select * into p from public.payments where provider = 'payme' and provider_txn_id = p_txn for update;
  if p.id is null then return public.payme_error(-31003, 'Tranzaksiya topilmadi', 'Транзакция не найдена', 'Transaction not found'); end if;
  if p.provider_state = 1 then
    update public.payments set provider_state = -1, status = 'cancelled', cancel_reason = p_reason, provider_cancel_time = now_ms, cancelled_at = now() where id = p.id;
    return jsonb_build_object('result', jsonb_build_object('transaction', p.id::text, 'cancel_time', now_ms, 'state', -1));
  end if;
  if p.provider_state = 2 then
    if p.purpose::text <> 'wallet_topup' or p.profile_id is null then
      -- Xizmat allaqachon berilgan (vakansiya e'lon qilingan / TOP yoqilgan / raqam ochilgan) — bekor qilib bo'lmaydi
      return public.payme_error(-31007, 'Xizmat ko''rsatilgan, bekor qilib bo''lmaydi', 'Услуга оказана, отмена невозможна', 'Service delivered, cannot cancel');
    end if;
    -- Hamyonni to'ldirish: shu to'lov bilan tushgan summa (to'ldirish + bonus) qaytarib olinadi
    select coalesce(sum(delta), 0) into credited from public.wallet_ledger where payment_id = p.id and kind in ('topup', 'bonus');
    select balance into bal from public.wallets where profile_id = p.profile_id for update;
    if credited > 0 and coalesce(bal, 0) < credited then
      return public.payme_error(-31007, 'Hamyondagi mablag'' ishlatilgan, bekor qilib bo''lmaydi', 'Средства уже использованы, отмена невозможна', 'Funds already spent, cannot cancel');
    end if;
    if credited > 0 then
      update public.wallets set balance = balance - credited, updated_at = now() where profile_id = p.profile_id;
      insert into public.wallet_ledger (profile_id, delta, kind, payment_id) values (p.profile_id, -credited, 'adjust', p.id);
    end if;
    update public.payments set provider_state = -2, status = 'cancelled', cancel_reason = p_reason, provider_cancel_time = now_ms, cancelled_at = now() where id = p.id;
    return jsonb_build_object('result', jsonb_build_object('transaction', p.id::text, 'cancel_time', now_ms, 'state', -2));
  end if;
  return jsonb_build_object('result', jsonb_build_object('transaction', p.id::text, 'cancel_time', p.provider_cancel_time, 'state', p.provider_state));
end $$;

revoke execute on function public.payme_create(text, bigint, text, bigint) from public, anon, authenticated;
grant execute on function public.payme_create(text, bigint, text, bigint) to service_role;
revoke execute on function public.payme_cancel(text, int) from public, anon, authenticated;
grant execute on function public.payme_cancel(text, int) to service_role;
