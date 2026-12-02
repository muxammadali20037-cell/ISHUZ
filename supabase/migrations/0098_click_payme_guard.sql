-- 0098: Click Prepare Payme'da ochiq tranzaksiyasi bor buyurtmani egallab olmasin.
--
-- Muammo: payme_create Click'da tayyorlangan buyurtmaga -31099 qaytaradi (himoya bor), lekin click_prepare teskari
-- holatni tekshirmasdi: Payme'da state=1 tranzaksiya turgan buyurtmada provider/provider_txn_id ni Click'nikiga
-- almashtirib yuborardi. Natijada Payme o'zi yaratgan tranzaksiya uchun CheckTransaction / PerformTransaction'da
-- -31003 (topilmadi) olardi: mijoz puli Payme'da ushlanib qoladi, keyin qaytariladi, kassa hisobi buziladi.
-- Endi bunday buyurtmaga Click Prepare -9 qaytaradi (pul yechilmaydi). Qolgan mantiq 0019 dagi bilan bir xil.
-- Takror qo'llash xavfsiz (create or replace; imzo va huquqlar o'zgarmaydi).

create or replace function public.click_prepare(p_click_trans_id bigint, p_order text, p_amount numeric, p_error int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  if p_order is null or p_order !~ '^\d{1,18}$' then return jsonb_build_object('error', -5, 'error_note', 'Order not found'); end if;
  select * into p from public.payments where order_no = p_order::bigint for update;
  if p.id is null then return jsonb_build_object('error', -5, 'error_note', 'Order not found'); end if;
  if p.status = 'paid' then return jsonb_build_object('error', -4, 'error_note', 'Already paid'); end if;
  if p.status <> 'pending' then return jsonb_build_object('error', -9, 'error_note', 'Transaction cancelled'); end if;
  -- buyurtma Payme'da to'lanmoqda (tranzaksiya yaratilgan, hali bajarilmagan) — Click'ga bermaymiz
  if p.provider = 'payme' and p.provider_state = 1 then
    return jsonb_build_object('error', -9, 'error_note', 'Order is being paid via another provider');
  end if;
  if p.amount::numeric <> p_amount then return jsonb_build_object('error', -2, 'error_note', 'Incorrect amount'); end if;
  if p_error < 0 then
    update public.payments set status = 'cancelled', cancelled_at = now() where id = p.id;
    return jsonb_build_object('error', -9, 'error_note', 'Transaction cancelled');
  end if;
  update public.payments set provider = 'click', provider_txn_id = p_click_trans_id::text, provider_state = 1 where id = p.id;
  return jsonb_build_object('error', 0, 'error_note', 'Success', 'merchant_prepare_id', p.order_no);
end $$;

revoke execute on function public.click_prepare(bigint, text, numeric, int) from public, anon, authenticated;
grant execute on function public.click_prepare(bigint, text, numeric, int) to service_role;
