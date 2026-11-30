import { expect, test } from "@playwright/test";
import { loginAs, sql } from "../support";

/**
 * Telefonsiz kirgan ishchi (Google): telefon qadami SMS emas, Telegram orqali (ega, 2026-11-30 — SMS provayder yo'q,
 * "Kod yuborish" doim xato berib, shu qadamda qolib ketishardi). Raqam bot orqali kelgach — qadam o'zi yopiladi.
 */
const GOOGLE_WORKER = "7e2e0000-0000-4000-8000-0000000000a7";

test.beforeEach(async () => {
  await sql("delete from public.worker_profiles where profile_id = $1", [GOOGLE_WORKER]);
  await sql("delete from public.user_roles where profile_id = $1", [GOOGLE_WORKER]);
  await sql(
    `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, raw_app_meta_data)
     values ($1, 'google-worker@e2e.test', now(), jsonb_build_object('full_name', 'Aziz Karimov'), '{"provider":"google","providers":["google"]}'::jsonb)
     on conflict (id) do nothing`,
    [GOOGLE_WORKER],
  );
  await sql("update public.profile_contacts set phone = null, phone_verified_at = null where profile_id = $1", [GOOGLE_WORKER]);
  await sql("update public.profiles set active_role = 'worker', first_name = 'Aziz', last_name = 'Karimov' where id = $1", [GOOGLE_WORKER]);
});

test("Google orqali kirgan ishchi: telefon — Telegram orqali, SMS shakli yo'q; raqam kelgach tasdiqlangan", async ({ page, context }) => {
  await loginAs(context, GOOGLE_WORKER);
  await page.goto("/onboarding/worker");
  // ism va familiya allaqachon bor — "Keyingi" bilan telefon savoliga
  for (let i = 0; i < 3 && !(await page.locator("[data-phone-via-bot]").isVisible()); i++) {
    await page.getByRole("button", { name: "Keyingi" }).click();
  }
  const card = page.locator("[data-phone-via-bot]");
  await expect(card).toBeVisible();
  await expect(card.getByRole("button", { name: "Telegram orqali yuborish" })).toBeVisible();
  // ishlamaydigan SMS yo'li ko'rsatilmaydi
  await expect(page.getByRole("button", { name: "Kod yuborish" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Raqamni qo'lda kiritish" })).toHaveCount(0);
  await expect(page.locator("input[type=tel]")).toHaveCount(0);

  // bot raqamni profilga yozdi (webhook: message.contact) — sahifa yangilansa raqam tasdiqlangan holda
  await sql("update public.profile_contacts set phone = '+998901110099', phone_verified_at = now() where profile_id = $1", [GOOGLE_WORKER]);
  await page.reload();
  await expect(page.locator("[data-phone-via-bot]")).toHaveCount(0);
  await sql("update public.profile_contacts set phone = null, phone_verified_at = null where profile_id = $1", [GOOGLE_WORKER]);
});
