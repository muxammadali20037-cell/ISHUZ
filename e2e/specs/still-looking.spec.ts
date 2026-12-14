import { expect, test } from "@playwright/test";
import { asMode, loginAs, sql, streamed } from "../support";

/**
 * 0104 · «Hali ish qidiryapsizmi?» (ega, 2026-12-08: "ishchilar e'lonlari ish topmaguncha tursin"). Ishchi e'loni
 * muddatsiz; 14 kunda bir marta so'raladi. Ilovada — qo'ng'iroqchada xabar va «E'lonlarim» tepasida karta:
 * «Ha, qidiryapman» — e'lonlar turadi; «Ishga joylashdim» — tasdiqlab, barcha e'lonlari yopiladi.
 * (Kunlik savol va Telegram tugmalari — supabase/tests/still_looking.test.sql va webhook unit testlarida.)
 */
const W = "7e2e0000-0000-4000-8000-0000000001a4";

async function cleanup() {
  await sql("delete from auth.users where id = $1", [W]);
}

/** Ishchi: ikkita ochiq e'lon (raqami bilan) va kunlik vazifa bergan savol (xabar + worker_looking_checks) */
async function seed() {
  await cleanup();
  await sql(`insert into auth.users (id, phone, phone_confirmed_at, raw_user_meta_data) values ($1, '+998901110104', now(), '{"first_name":"Jasur","last_name":"T"}')`, [W]);
  const [r] = await sql<{ id: string }>("select id from public.regions where slug = 'tashkent_city'");
  const ids: string[] = [];
  for (const [i, headline] of ["Sotuvchi", "Kassir"].entries()) {
    const [w] = await sql<{ id: string }>(
      `insert into public.worker_profiles (profile_id, is_primary, headline, region_id, about, is_public, onboarding_completed_at)
       values ($1, $2, $3, $4, 'Do''konda 3 yil ishlaganman', true, now()) returning id`,
      [W, i === 0, headline, r!.id],
    );
    await sql("insert into public.worker_listing_phones (worker_id, phone) values ($1, $2)", [w!.id, `+99890111010${i}`]);
    ids.push(w!.id);
  }
  await ask();
  return ids;
}

async function ask() {
  await sql(`select public.notify($1, 'system', '{"kind":"still_looking","count":2}'::jsonb, '/cabinet/elonlar')`, [W]);
  await sql(
    `insert into public.worker_looking_checks (profile_id, asked_at, asked_count) values ($1, now(), 1)
     on conflict (profile_id) do update set asked_at = now(), answered_at = null, answer = null`,
    [W],
  );
}

test.afterEach(cleanup);

test("savol: qo'ng'iroqchada xabar, «E'lonlarim»da karta; «Ha, qidiryapman» — e'lonlar turadi, karta yo'qoladi", async ({ page, context }) => {
  test.setTimeout(90_000);
  await seed();
  await loginAs(context, W);
  await asMode(context, "worker");

  await page.goto("/notifications");
  await streamed(page);
  await expect(page.getByText("Hali ish qidiryapsizmi?").first()).toBeVisible();
  await expect(page.getByText("2 ta e'loningiz ishchilar ro'yxatida turibdi").first()).toBeVisible();

  await page.goto("/cabinet/elonlar");
  await streamed(page);
  const card = page.locator("[data-still-looking]");
  await expect(card).toBeVisible();
  await expect(card.getByRole("heading", { name: "Hali ish qidiryapsizmi?" })).toBeVisible();
  await card.locator("[data-still-looking-yes]").click();
  await expect(page.getByText("Rahmat! E'lonlaringiz ro'yxatda turibdi.")).toBeVisible();
  await expect(card).toHaveCount(0);

  const [row] = await sql<{ answer: string; answered: boolean }>("select answer, answered_at >= asked_at as answered from public.worker_looking_checks where profile_id = $1", [W]);
  expect(row).toEqual({ answer: "looking", answered: true });
  const [open] = await sql<{ n: string }>("select count(*) n from public.worker_profiles where profile_id = $1 and is_public and status <> 'not_looking'", [W]);
  expect(Number(open!.n)).toBe(2);
  const [unread] = await sql<{ n: string }>("select count(*) n from public.notifications where profile_id = $1 and payload->>'kind' = 'still_looking' and read_at is null", [W]);
  expect(Number(unread!.n)).toBe(0);
  await expect(page.locator('[data-my-listing="worker"]')).toHaveCount(2);
});

test("«Ishga joylashdim» — tasdiqlab, ikkala e'lon yopiladi va «Yakunlangan»ga o'tadi", async ({ page, context }) => {
  test.setTimeout(90_000);
  await seed();
  await loginAs(context, W);
  await asMode(context, "worker");

  await page.goto("/cabinet/elonlar");
  await streamed(page);
  const card = page.locator("[data-still-looking]");
  await card.locator("[data-still-looking-found]").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Ish topdingizmi?")).toBeVisible();
  await expect(dialog.getByText("Barcha e'lonlaringiz qidiruvdan olinadi.")).toBeVisible();
  await dialog.getByRole("button", { name: "Ha, topdim" }).click();
  await expect(page.getByText("Tabriklaymiz! E'loningiz qidiruvdan olindi.")).toBeVisible();
  await expect(card).toHaveCount(0);

  const rows = await sql<{ is_public: boolean; status: string }>("select is_public, status::text from public.worker_profiles where profile_id = $1", [W]);
  expect(rows).toEqual([
    { is_public: false, status: "not_looking" },
    { is_public: false, status: "not_looking" },
  ]);
  await expect(page.locator('[data-my-listing="worker"]')).toHaveCount(0);
  // eski havola (?holat=yopilgan, Telegram xabarlarida) ham arxivni ochadi
  await page.goto("/cabinet/elonlar?holat=yopilgan");
  await streamed(page);
  await expect(page.locator("[data-bucket-tab='finished']")).toHaveAttribute("aria-current", "page");
  await page.goto("/cabinet/elonlar?holat=yakunlangan");
  await streamed(page);
  await expect(page.locator('[data-my-listing="worker"]')).toHaveCount(2);
});

test("savol yo'q yoki javob berilgan — karta chiqmaydi", async ({ page, context }) => {
  test.setTimeout(60_000);
  await seed();
  await sql("update public.worker_looking_checks set answered_at = now(), answer = 'looking' where profile_id = $1", [W]);
  await loginAs(context, W);
  await asMode(context, "worker");
  await page.goto("/cabinet/elonlar");
  await streamed(page);
  await expect(page.locator('[data-my-listing="worker"]')).toHaveCount(2);
  await expect(page.locator("[data-still-looking]")).toHaveCount(0);
});
