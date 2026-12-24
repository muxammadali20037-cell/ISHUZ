-- 0113: Telegram bot orqali e'lon berish (ega, 2026-12-24: «e'lon joylashda har qanday sohaga — ish beruvchi bo'ladimi, ishchi
-- bo'ladimi — Telegram bot orqali e'lon berishni qo'shishimiz kerak; /start bosilishi bilan: ishchi qidiryapman, ish
-- qidiryapman, xizmatimni reklama qilmoqchiman, xizmat qidiryapman»).
--
-- bot_sessions faqat CV oqimini bilardi (flow in ('cv')). Yangi oqimlar: vacancy (vakansiya joylash), master (xizmat e'loni),
-- find (xizmat qidirish). Jadval, huquqlar va tozalash vazifasi o'zgarmaydi — faqat ruxsat etilgan qiymatlar kengayadi.
-- Qayta ishga tushirilsa ham xavfsiz (idempotent).

alter table public.bot_sessions drop constraint if exists bot_sessions_flow_check;
alter table public.bot_sessions
  add constraint bot_sessions_flow_check check (flow in ('cv', 'vacancy', 'master', 'find'));
