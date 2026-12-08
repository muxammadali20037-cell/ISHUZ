-- 0104: «Hali ish qidiryapsizmi?» (ega, 2026-12-08: "ishchilar o'zini e'lonini joyladimi — ish topmaguncha tursin
-- e'lonlari"; tanlagani — eslatma).
--
-- Ishchi e'loni muddatsiz (0094): ishchi «Ishga joylashdim» demaguncha ro'yxatda turadi. Ro'yxat eskirmasligi uchun
-- e'lon egasidan har 14 kunda bir marta so'raladi (ilovada xabar, Telegram'da tugmalar bilan):
--   · «Ha, qidiryapman»  — e'lonlar turaveradi, keyingi savol 14 kundan keyin;
--   · «Ishga joylashdim» — egasining barcha ochiq ishchi e'lonlari yopiladi (status not_looking, qidiruvdan chiqadi);
--     kerak bo'lsa «E'lonlarim»dan qayta yoqadi;
--   · javob bo'lmasa — e'lon O'CHIRILMAYDI, savol 14 kundan keyin takrorlanadi.
-- Bir odamda bir nechta e'lon bo'lsa ham — bitta savol. Usta e'lonlari va vakansiyalarga tegmaydi.
-- Mavjud ma'lumot o'zgarmaydi; qayta ishga tushirsa xavfsiz.

insert into public.app_settings (key, value, is_public)
values ('still_looking_days', '14'::jsonb, false)
on conflict (key) do nothing;

-- Har bir ishchi (profil) uchun oxirgi savol va javob. Faqat server funksiyalari yozadi; egasi o'zinikini o'qiydi.
create table if not exists public.worker_looking_checks (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  asked_at timestamptz,
  answered_at timestamptz,
  answer text check (answer in ('looking', 'found')),
  asked_count int not null default 0
);
alter table public.worker_looking_checks enable row level security;
drop policy if exists worker_looking_checks_own on public.worker_looking_checks;
create policy worker_looking_checks_own on public.worker_looking_checks
  for select to authenticated using (profile_id = (select auth.uid()));
revoke all on public.worker_looking_checks from anon, authenticated;
grant select on public.worker_looking_checks to authenticated;
grant all on public.worker_looking_checks to service_role;

-- Kunlik: kimdan so'rash kerak. Profilning ochiq e'lonlari (qidiruvda ko'rinadigan) bor va eng yangisi ham, oxirgi
-- savol/javob ham 14 kundan eski bo'lsa — bitta xabar. Avvalgi o'qilmagan savol o'qilgan bo'ladi (qo'ng'iroqchada
-- ikkita bir xil xabar turmasin).
create or replace function public.ask_still_looking()
returns int language plpgsql security definer set search_path = public as $$
declare
  d interval := make_interval(days => greatest(public.setting_int('still_looking_days', 14), 3));
  r record;
  n int := 0;
begin
  for r in
    select w.profile_id, count(*)::int as listings
    from public.worker_profiles w
    left join public.worker_looking_checks c on c.profile_id = w.profile_id
    where w.is_public and w.status <> 'not_looking' and not public.is_blocked(w.profile_id)
    group by w.profile_id, c.asked_at, c.answered_at
    having max(greatest(w.created_at, w.moderated_at)) < now() - d
       and coalesce(greatest(c.asked_at, c.answered_at), '-infinity'::timestamptz) < now() - d
    limit 2000
  loop
    update public.notifications set read_at = now()
     where profile_id = r.profile_id and type = 'system' and payload ->> 'kind' = 'still_looking' and read_at is null;
    perform public.notify(r.profile_id, 'system', jsonb_build_object('kind', 'still_looking', 'count', r.listings), '/cabinet/elonlar');
    insert into public.worker_looking_checks as c (profile_id, asked_at, asked_count)
    values (r.profile_id, now(), 1)
    on conflict (profile_id) do update set asked_at = now(), asked_count = c.asked_count + 1;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Javob (server: Telegram tugmasi — service_role). «found» — barcha ochiq ishchi e'lonlari yopiladi.
-- Natija: {answer, closed — yopilgan e'lonlar soni, open — ochiq qolgan e'lonlar soni}
create or replace function public.answer_still_looking_for(p_profile_id uuid, p_answer text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  closed int := 0;
  open_left int := 0;
begin
  if p_profile_id is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p_answer is null or p_answer not in ('looking', 'found') then raise exception 'invalid_answer' using errcode = '22023'; end if;
  if public.is_blocked(p_profile_id) then raise exception 'blocked' using errcode = '42501'; end if;

  if p_answer = 'found' then
    update public.worker_profiles set status = 'not_looking', is_public = false
     where profile_id = p_profile_id and status <> 'not_looking';
    get diagnostics closed = row_count;
  end if;
  select count(*)::int into open_left from public.worker_profiles
   where profile_id = p_profile_id and is_public and status <> 'not_looking';

  insert into public.worker_looking_checks as c (profile_id, answered_at, answer)
  values (p_profile_id, now(), p_answer)
  on conflict (profile_id) do update set answered_at = now(), answer = excluded.answer;
  update public.notifications set read_at = now()
   where profile_id = p_profile_id and type = 'system' and payload ->> 'kind' = 'still_looking' and read_at is null;

  return jsonb_build_object('answer', p_answer, 'closed', closed, 'open', open_left);
end $$;

-- Javob (ilova: «E'lonlarim»dagi karta) — faqat o'zi uchun
create or replace function public.answer_still_looking(p_answer text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  return public.answer_still_looking_for(auth.uid(), p_answer);
end $$;

revoke execute on function public.ask_still_looking(), public.answer_still_looking_for(uuid, text) from public, anon, authenticated;
grant execute on function public.ask_still_looking(), public.answer_still_looking_for(uuid, text) to service_role;
revoke execute on function public.answer_still_looking(text) from public, anon;
grant execute on function public.answer_still_looking(text) to authenticated, service_role;

-- Har kuni 10:15 (Toshkent, UTC+5) — kechasi xabar bormasin. Telegram yuboruvchi (har daqiqa) bir daqiqada yetkazadi.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('ishuz-still-looking', '15 5 * * *', $job$select public.ask_still_looking();$job$);
  end if;
end $$;
