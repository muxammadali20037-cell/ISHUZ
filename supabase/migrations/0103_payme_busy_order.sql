-- 0103: Band buyurtmaga ikkinchi CreateTransaction — yana -31099 (0102 dagi -31008 xato edi).
--
-- Payme sandbox (test.paycom.uz) 2026-12-07 da haqiqiy sinovda shu holat uchun -31099…-31050 oralig'idagi xatoni
-- talab qildi («Метод должен вернуть ошибку с кодом в диапазоне от -31099 и -31050»); 0102 hujjatning qisqa
-- mazmuniga tayanib -31008 qo'ygan edi — sandbox'da yiqildi. 0019 dagi asl javob (-31099, data 'order_id') qaytarildi.
-- 0102 ning ikkinchi qismi (bajarilgan hamyon to'ldirishni bekor qilish, -2) sandbox'da o'tdi — o'zgarmaydi.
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
  -- Buyurtma boshqa tranzaksiyada to'lanmoqda — sandbox (test.paycom.uz, 2026-12-07) -31099…-31050 oralig'ini kutadi
  if p.provider_txn_id is not null and p.provider_state = 1 then
    return public.payme_error(-31099, 'Buyurtma boshqa tranzaksiyada to''lanmoqda', 'Заказ ожидает оплаты в другой транзакции', 'Order is awaiting payment in another transaction', 'order_id');
  end if;
  update public.payments
  set provider = 'payme', provider_txn_id = p_txn, provider_state = 1, provider_create_time = p_time,
      provider_perform_time = null, provider_cancel_time = null, cancel_reason = null
  where id = p.id;
  return jsonb_build_object('result', jsonb_build_object('create_time', p_time, 'transaction', p.id::text, 'state', 1));
end $$;

revoke execute on function public.payme_create(text, bigint, text, bigint) from public, anon, authenticated;
grant execute on function public.payme_create(text, bigint, text, bigint) to service_role;
