-- 0102 qaytarish: payme_create (band buyurtma -31099) va payme_cancel (bajarilgan — doim -31007) 0019 dagi holatiga qaytadi.
-- Eslatma: 0102 dan keyin bekor qilingan (-2) to'ldirishlar shu holicha qoladi; hamyon yozuvlari ('adjust') o'chirilmaydi.
begin;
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
  if p.provider_txn_id is not null and p.provider_state = 1 then
    return public.payme_error(-31099, 'Buyurtma boshqa tranzaksiyada', 'Заказ ожидает оплаты в другой транзакции', 'Order is busy', 'order_id');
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
begin
  select * into p from public.payments where provider = 'payme' and provider_txn_id = p_txn for update;
  if p.id is null then return public.payme_error(-31003, 'Tranzaksiya topilmadi', 'Транзакция не найдена', 'Transaction not found'); end if;
  if p.provider_state = 1 then
    update public.payments set provider_state = -1, status = 'cancelled', cancel_reason = p_reason, provider_cancel_time = now_ms, cancelled_at = now() where id = p.id;
    return jsonb_build_object('result', jsonb_build_object('transaction', p.id::text, 'cancel_time', now_ms, 'state', -1));
  end if;
  if p.provider_state = 2 then
    return public.payme_error(-31007, 'Xizmat ko''rsatilgan, bekor qilib bo''lmaydi', 'Услуга оказана, отмена невозможна', 'Service delivered, cannot cancel');
  end if;
  return jsonb_build_object('result', jsonb_build_object('transaction', p.id::text, 'cancel_time', p.provider_cancel_time, 'state', p.provider_state));
end $$;
commit;
