import { expect, test, type Page } from "@playwright/test";
import { asGuest, gatewayUrl, sql } from "../support";

/**
 * Telefon raqam orqali kirish — SMS bilan (ega, 2026-12-23: «telefonga SMS kelsin»; Eskiz.uz). Stendda bot yo'q, Eskiz —
 * soxta (shlyuzda, e2e/stack/gateway.mjs): yuborilgan SMS matnini test o'zi o'qiydi. Telegram'ga ulangan raqamga kod
 * avvalgidek bot orqali keladi (bepul) — bu yerda faqat Telegram'siz raqamlar.
 */
const PHONE = "+998935551234";

async function lastSms(
  phone: string,
): Promise<{ message: string; from: string } | null> {
  const r = await fetch(
    `${gatewayUrl}/eskiz/__e2e/sms?phone=${phone.replace(/^\+/, "")}`,
  );
  return (
    (await r.json()) as { last: { message: string; from: string } | null }
  ).last;
}

async function sendCode(page: Page, national: string) {
  await page.goto("/auth/telefon?next=%2Fcabinet");
  await expect(
    page.getByText(
      "Tasdiqlash kodini SMS yoki Telegram orqali yuboramiz. Parol kerak emas.",
    ),
  ).toBeVisible();
  await page.locator("#phone").fill(national);
  await page.getByRole("button", { name: "Kod yuborish" }).click();
}

test.beforeEach(async () => {
  await fetch(`${gatewayUrl}/eskiz/__e2e/reject`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: null }),
  });
  await sql(
    "delete from public.rate_limits where key like 'otp:%' or key like 'sms:%'",
  );
  await sql(
    "delete from public.security_restrictions where reason_code like 'otp%' or scope in ('phone', 'ip')",
  );
  await sql("delete from public.login_codes where phone = $1", [PHONE]);
  await sql(
    "delete from auth.users where id in (select profile_id from public.profile_contacts where phone = $1)",
    [PHONE],
  );
});

test("Telegram'siz raqam: kod SMS bilan keladi → kiritadi → yangi hisob (raqam tasdiqlangan); qayta kirish — o'sha hisob", async ({
  page,
  context,
}) => {
  await asGuest(context);
  await sendCode(page, "93 555 12 34");
  await expect(
    page.getByText("Kod +998 93 555 12 34 raqamiga SMS orqali yuborildi"),
  ).toBeVisible();
  // SMS'da bot havolasi kerak emas
  await expect(page.getByRole("link", { name: "Botni ochish" })).toHaveCount(0);

  const sms = await lastSms(PHONE);
  expect(sms?.from).toBe("4546");
  const code = /kirish kodi: (\d{6})\./.exec(sms?.message ?? "")?.[1];
  expect(sms?.message).toBe(
    `ishtopdim.uz saytiga kirish kodi: ${code}. Kodni hech kimga bermang.`,
  );

  await page.getByLabel("6 xonali kod").fill(code!);
  await expect(page).not.toHaveURL(/\/auth\//, { timeout: 20_000 });

  const rows = await sql<{ id: string; email: string; verified: boolean }>(
    "select u.id, u.email, c.phone_verified_at is not null as verified from public.profile_contacts c join auth.users u on u.id = c.profile_id where c.phone = $1",
    [PHONE],
  );
  expect(rows).toHaveLength(1);
  expect(rows[0]!.email).toMatch(/^phone_[0-9a-f]{18}@phone\.ishuz\.local$/);
  expect(rows[0]!.verified).toBe(true);
  expect(
    await sql(
      "select 1 from public.security_events where event_type = 'auth.sms_signup' and actor_id = $1",
      [rows[0]!.id],
    ),
  ).toHaveLength(1);

  // ikkinchi kirish — yangi hisob ochilmaydi
  await context.clearCookies();
  await asGuest(context);
  await sql("delete from public.login_codes where phone = $1", [PHONE]);
  await sendCode(page, "93 555 12 34");
  await expect(
    page.getByText("Kod +998 93 555 12 34 raqamiga SMS orqali yuborildi"),
  ).toBeVisible();
  const again = /kirish kodi: (\d{6})\./.exec(
    (await lastSms(PHONE))?.message ?? "",
  )?.[1];
  expect(again).not.toBe(code);
  await page.getByLabel("6 xonali kod").fill(again!);
  await expect(page).not.toHaveURL(/\/auth\//, { timeout: 20_000 });
  expect(
    await sql("select 1 from public.profile_contacts where phone = $1", [
      PHONE,
    ]),
  ).toHaveLength(1);
});

test("Eskiz SMS'ni rad etsa (shablon hali tasdiqlanmagan) — tushunarli xato, kod qolmaydi; bloklangan hisobga SMS yuborilmaydi", async ({
  page,
  context,
}) => {
  await asGuest(context);
  await fetch(`${gatewayUrl}/eskiz/__e2e/reject`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "Этот смс текст еще не прошел модерацию" }),
  });
  const before = (
    await (
      await fetch(`${gatewayUrl}/eskiz/__e2e/sms?phone=998935551234`)
    ).json()
  ).count as number;
  await sendCode(page, "93 555 12 34");
  await expect(
    page.getByText("Kod yuborilmadi. Qayta urinib ko'ring."),
  ).toBeVisible();
  expect(
    await sql("select 1 from public.login_codes where phone = $1", [PHONE]),
  ).toHaveLength(0);
  expect(
    (
      await (
        await fetch(`${gatewayUrl}/eskiz/__e2e/sms?phone=998935551234`)
      ).json()
    ).count,
  ).toBe(before);

  // bloklangan (SMS bilan ochilgan) hisob — pullik SMS ketmaydi
  await fetch(`${gatewayUrl}/eskiz/__e2e/reject`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: null }),
  });
  const [user] = await sql<{ id: string }>(
    "insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values (gen_random_uuid(), 'phone_e2eblocked@phone.ishuz.local', '{\"phone_login\":true}', '{}') returning id",
  );
  await sql(
    "update public.profile_contacts set phone = $1, phone_verified_at = now() where profile_id = $2",
    [PHONE, user!.id],
  );
  await sql("update public.profiles set is_blocked = true where id = $1", [
    user!.id,
  ]);
  await page.goto("/auth/telefon?next=%2Fcabinet");
  await page.locator("#phone").fill("93 555 12 34");
  await page.getByRole("button", { name: "Kod yuborish" }).click();
  await expect(
    page.getByText(
      "Hisobingiz bloklangan. Qo'llab-quvvatlash xizmatiga murojaat qiling.",
    ),
  ).toBeVisible();
  expect(
    (
      await (
        await fetch(`${gatewayUrl}/eskiz/__e2e/sms?phone=998935551234`)
      ).json()
    ).count,
  ).toBe(before);
});
