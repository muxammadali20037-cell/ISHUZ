-- ISH.UZ · 0114 · Telegram bot: «O'zim haqimda e'lon» (ishchi e'loni) suhbati.
-- Ega (2026-12-24): «ko'pchilik CV nimaligini bilmaydi… ilovadagi kabi bo'lsin, xohlagancha e'lon bersin» — botdagi CV so'rovnomasi
-- o'rniga ilovadagi ishchi e'loni (save_simple_worker_listing, 0086) beriladi. bot_sessions.flow ga 'worker' qo'shiladi.
-- Faqat cheklov kengayadi: mavjud qatorlar o'zgarmaydi, takror ishga tushirish xavfsiz.

alter table public.bot_sessions drop constraint if exists bot_sessions_flow_check;
alter table public.bot_sessions add constraint bot_sessions_flow_check check (flow in ('cv', 'vacancy', 'master', 'find', 'worker'));
