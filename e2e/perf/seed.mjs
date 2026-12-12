// Tezlik o'lchovi uchun LOKAL stendga sinov ma'lumoti (faqat e2e stendi — prod'ga ulanmaydi): ro'yxatlar bo'sh bo'lsa
// o'lchov haqiqiy sahifadan yengil chiqadi. Hamma yozuvlar aniq "namuna" belgili, sintetik.
// Ishga tushirish: node e2e/perf/seed.mjs up   (yoki: down — olib tashlash)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const dir = path.dirname(fileURLToPath(import.meta.url));
const stack = JSON.parse(fs.readFileSync(path.join(dir, "../.stack/env.json"), "utf8"));
if (!/127\.0\.0\.1|localhost/.test(stack.db)) throw new Error("faqat lokal stend");
const db = new pg.Client({ connectionString: stack.db });
await db.connect();
const EMPLOYER = "7e2e0000-0000-4000-8000-000000000003";
const TAG = "Perf namuna";
const mode = process.argv[2] ?? "up";

await db.query("delete from public.vacancies where title like $1", [`${TAG}%`]);
await db.query("delete from public.worker_profiles where profile_id in (select id from auth.users where raw_user_meta_data->>'first_name' like $1)", [`${TAG}%`]);
await db.query("delete from auth.users where raw_user_meta_data->>'first_name' like $1", [`${TAG}%`]);

if (mode === "up") {
  await db.query(`insert into public.employer_profiles (profile_id, employer_type, display_name, onboarding_completed_at) values ($1, 'person', 'Namuna korxona', now()) on conflict (profile_id) do nothing`, [EMPLOYER]);
  const { rows: regions } = await db.query("select id from public.regions order by sort_order nulls last, slug limit 6");
  const { rows: profs } = await db.query("select id, name_uz from public.profession_nodes where selectable and is_active order by is_popular desc, sort_order limit 12");
  for (let i = 0; i < 40; i++) {
    const p = profs[i % profs.length];
    await db.query(
      `insert into public.vacancies (owner_profile_id, title, region_id, description, status, profession_node_id, salary_from, salary_type, published_at, expires_at)
       values ($1, $2, $3, $4, 'active', $5, $6, 'monthly', now() - ($7 || ' hours')::interval, now() + interval '20 days')`,
      [EMPLOYER, `${TAG}: ${p.name_uz} kerak ${i + 1}`, regions[i % regions.length].id, `${p.name_uz} kerak. Ish vaqti 9:00–18:00. Namuna tavsif (sinov).`, p.id, 2_000_000 + (i % 8) * 500_000, String(i)],
    );
  }
  for (let i = 0; i < 40; i++) {
    const id = `7e2e0000-0000-4000-8000-0000000a${String(1000 + i).padStart(4, "0")}`;
    const p = profs[i % profs.length];
    await db.query(`insert into auth.users (id, phone, phone_confirmed_at, raw_user_meta_data) values ($1, $2, now(), $3)`, [id, `+99890555${String(1000 + i)}`, JSON.stringify({ first_name: `${TAG} ${i}`, last_name: "Sinov" })]);
    await db.query(
      `insert into public.worker_profiles (profile_id, headline, about, region_id, is_public, onboarding_completed_at, profession_node_id, experience_level)
       values ($1, $2, 'Namuna ishchi (sinov).', $3, true, now(), $4, '1_2y')`,
      [id, p.name_uz, regions[i % regions.length].id, p.id],
    );
  }
}
const { rows: c } = await db.query("select (select count(*) from public.vacancies where status='active') v, (select count(*) from public.worker_profiles where is_public) w");
console.log(mode, c[0]);
await db.end();
