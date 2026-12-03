-- 0101: Manzillar (slug) faqat lotincha (ega, 2026-12-03: "qilishing kerak bo'lgan hammasini qil").
-- Kirill sarlavhali e'lon, kompaniya va usta e'lonlarining manzili kirillcha edi (/jobs/ҳамшира-мухаммадали-…): Google'da
-- foiz-kodlangan uzun havola bo'lib ko'rinadi, Telegram'da sindiriladi, kompaniya sahifasi esa 404 berardi.
--
--  · public.slug_translit — kirill (o'zbek va rus) → lotin, tutuq belgilari (o', g', ʻ) olib tashlanadi;
--  · public.slugify — endi faqat [a-z0-9-] beradi (yangi e'lonlar va kompaniyalar lotin manzil oladi);
--  · eski manzillar *_slug_history jadvallarida saqlanadi (trigger — har qanday manzil o'zgarishida), sahifalar eski
--    manzilni yangisiga doimiy yo'naltiradi (308): kanal postlari, ulashilgan havolalar va Google indeksi buzilmaydi;
--  · mavjud kirill manzillar lotinga o'tkaziladi (faqat slug; moderatsiya, holat, muddatlar o'zgarmaydi).
-- Qayta ishga tushirsa xavfsiz.

-- kirill → lotin (manzil uchun): ш/щ→sh, ч→ch, ё→yo, ю→yu, я→ya, ц→ts, ж→j, х→x, ў→o, ғ→g, қ→q, ҳ→h, ъ/ь — tushib qoladi
create or replace function public.slug_translit(input text)
returns text language sql immutable parallel safe set search_path = public as $$
  select translate(
    replace(replace(replace(replace(replace(replace(replace(replace(
      regexp_replace(lower(coalesce(input, '')), '[''‘’ʻʼ`´]', '', 'g'),
      'щ', 'sh'), 'ш', 'sh'), 'ч', 'ch'), 'ё', 'yo'), 'ю', 'yu'), 'я', 'ya'), 'ц', 'ts'), 'ж', 'j'),
    'абвгдезийклмнопрстуфхыэўқғҳъь',
    'abvgdeziyklmnoprstufxieoqgh');
$$;

-- "Kassir-konsultant INDEX" → "kassir-konsultant-index"; "Ҳамшира" → "hamshira"; "O'qituvchi" → "oqituvchi"
create or replace function public.slugify(input text)
returns text language sql immutable parallel safe set search_path = public, extensions as $$
  select trim(both '-' from regexp_replace(lower(extensions.unaccent(public.slug_translit(input))), '[^a-z0-9]+', '-', 'g'));
$$;

grant execute on function public.slug_translit(text) to anon, authenticated, service_role;

-- ---------- eski manzillar ----------
create table if not exists public.vacancy_slug_history (
  old_slug   text primary key,
  vacancy_id uuid not null references public.vacancies(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists vacancy_slug_history_vacancy_idx on public.vacancy_slug_history (vacancy_id);

create table if not exists public.company_slug_history (
  old_slug   text primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists company_slug_history_company_idx on public.company_slug_history (company_id);

create table if not exists public.master_slug_history (
  old_slug   text primary key,
  listing_id uuid not null references public.master_listings(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists master_slug_history_listing_idx on public.master_slug_history (listing_id);

-- faqat server va quyidagi funksiyalar orqali (to'g'ridan-to'g'ri o'qish/yozish yo'q)
alter table public.vacancy_slug_history enable row level security;
alter table public.company_slug_history enable row level security;
alter table public.master_slug_history enable row level security;
revoke all on public.vacancy_slug_history, public.company_slug_history, public.master_slug_history from anon, authenticated;
grant all on public.vacancy_slug_history, public.company_slug_history, public.master_slug_history to service_role;

-- manzil o'zgarsa — eskisi yoziladi; yangi manzil avval kimningdir eski manzili bo'lgan bo'lsa — o'sha yozuv o'chadi
create or replace function public.trg_vacancy_slug_history()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.vacancy_slug_history where old_slug = new.slug;
  insert into public.vacancy_slug_history (old_slug, vacancy_id) values (old.slug, new.id)
  on conflict (old_slug) do update set vacancy_id = excluded.vacancy_id, created_at = now();
  return null;
end $$;
drop trigger if exists trg_vacancy_slug_history on public.vacancies;
create trigger trg_vacancy_slug_history after update on public.vacancies
  for each row when (old.slug is distinct from new.slug) execute function public.trg_vacancy_slug_history();

create or replace function public.trg_company_slug_history()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.company_slug_history where old_slug = new.slug;
  insert into public.company_slug_history (old_slug, company_id) values (old.slug, new.id)
  on conflict (old_slug) do update set company_id = excluded.company_id, created_at = now();
  return null;
end $$;
drop trigger if exists trg_company_slug_history on public.companies;
create trigger trg_company_slug_history after update on public.companies
  for each row when (old.slug is distinct from new.slug) execute function public.trg_company_slug_history();

create or replace function public.trg_master_slug_history()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.master_slug_history where old_slug = new.slug;
  insert into public.master_slug_history (old_slug, listing_id) values (old.slug, new.id)
  on conflict (old_slug) do update set listing_id = excluded.listing_id, created_at = now();
  return null;
end $$;
drop trigger if exists trg_master_slug_history on public.master_listings;
create trigger trg_master_slug_history after update on public.master_listings
  for each row when (old.slug is distinct from new.slug) execute function public.trg_master_slug_history();

-- eski manzil → hozirgi manzil (faqat ommaga chiqqan narsa; aks holda null — sahifa 404 beradi)
create or replace function public.vacancy_slug_redirect(p_slug text)
returns text language sql stable security definer set search_path = public as $$
  select v.slug from public.vacancy_slug_history h join public.vacancies v on v.id = h.vacancy_id
  where h.old_slug = p_slug and v.published_at is not null;
$$;
create or replace function public.company_slug_redirect(p_slug text)
returns text language sql stable security definer set search_path = public as $$
  select c.slug from public.company_slug_history h join public.companies c on c.id = h.company_id
  where h.old_slug = p_slug and not c.is_blocked;
$$;
create or replace function public.master_slug_redirect(p_slug text)
returns text language sql stable security definer set search_path = public as $$
  select l.slug from public.master_slug_history h join public.master_listings l on l.id = h.listing_id
  where h.old_slug = p_slug and l.status = 'active';
$$;
revoke all on function public.vacancy_slug_redirect(text), public.company_slug_redirect(text), public.master_slug_redirect(text) from public;
grant execute on function public.vacancy_slug_redirect(text), public.company_slug_redirect(text), public.master_slug_redirect(text) to anon, authenticated, service_role;

-- ---------- mavjud kirill manzillarni lotinga ----------
-- kompaniya: slug bo'shatiladi — trg_company_slug nomdan qayta yasaydi (band bo'lsa -2, -3 …)
update public.companies set slug = null where slug ~ '[а-яёўқғҳ]';
-- e'lon: slug bo'shatiladi — trg_vacancy_before_write sarlavha + kompaniya + hududdan qayta yasaydi (oxirida id bo'lagi)
update public.vacancies set slug = null where slug ~ '[а-яёўқғҳ]';
-- usta e'loni: ilovadagi masterSlug bilan bir xil — sarlavha (60 belgigacha) + id'ning 8 belgisi
update public.master_listings
   set slug = coalesce(nullif(rtrim(left(public.slugify(title), 60), '-'), ''), 'usta') || '-' || left(id::text, 8)
 where slug ~ '[а-яёўқғҳ]';
