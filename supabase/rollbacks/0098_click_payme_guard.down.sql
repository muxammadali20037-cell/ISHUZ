-- 0098 qaytarish: click_prepare 0019 dagi holatiga qaytadi (Payme'dagi ochiq tranzaksiya tekshiruvisiz).
begin;
create or replace function public.click_prepare(p_click_trans_id bigint, p_order text, p_amount numeric, p_error int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  if p_order is null or p_order !~ '^\d{1,18}$' then return jsonb_build_object('error', -5, 'error_note', 'Order not found'); end if;
  select * into p from public.payments where order_no = p_order::bigint for update;
  if p.id is null then return jsonb_build_object('error', -5, 'error_note', 'Order not found'); end if;
  if p.status = 'paid' then return jsonb_build_object('error', -4, 'error_note', 'Already paid'); end if;
  if p.status <> 'pending' then return jsonb_build_object('error', -9, 'error_note', 'Transaction cancelled'); end if;
  if p.amount::numeric <> p_amount then return jsonb_build_object('error', -2, 'error_note', 'Incorrect amount'); end if;
  if p_error < 0 then
    update public.payments set status = 'cancelled', cancelled_at = now() where id = p.id;
    return jsonb_build_object('error', -9, 'error_note', 'Transaction cancelled');
  end if;
  update public.payments set provider = 'click', provider_txn_id = p_click_trans_id::text, provider_state = 1 where id = p.id;
  return jsonb_build_object('error', 0, 'error_note', 'Success', 'merchant_prepare_id', p.order_no);
end $$;
commit;
