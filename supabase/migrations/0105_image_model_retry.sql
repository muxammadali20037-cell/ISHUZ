-- 0105: rasm modeli yopilgani sababli to'xtagan rasmlar — qayta navbatga (2026-12-10).
--
-- Ega: "Nimaga e'lonlar rasmsiz joylanyapti". OpenAI gpt-image-1.5 ni 2026-12-01 da yopdi; shundan beri har so'rov
-- "400 invalid_value" (param: model) qaytardi va urinish sifatida sanaldi — 3 urinishdan keyin kasb rasmi qulflanib
-- qoldi (claim_profession_image → 'too_many'). Natija: 66 ta ochiq ishchi e'lonidan 28 tasi rasmsiz.
-- Kod endi gpt-image-2.6-flare ishlatadi va model xatosini urinish deb sanamaydi. Bu yerda faqat o'sha xato bilan
-- to'xtagan yozuvlarning urinishlar soni 0 ga qaytariladi — soatlik cron (ishuz-profession-images) va "Rasm yaratish"
-- tugmasi ularni qayta yaratadi. Hech narsa o'chirilmaydi; tayyor rasmlarga tegilmaydi; qayta ishga tushirsa xavfsiz.

update public.profession_images
set attempts = 0, updated_at = now() - interval '1 hour'
where status = 'failed' and attempts > 0 and last_error = 'provider_http_400_invalid_value';

update public.listing_images
set attempts = 0, updated_at = now() - interval '1 hour'
where status = 'failed' and attempts > 0 and last_error = 'provider_http_400_invalid_value';
