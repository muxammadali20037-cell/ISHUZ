import { expect, test } from "@playwright/test";
import { USERS, loginAs, sql } from "../support";

/**
 * Payme fiskal cheki (0095): Payme chekni soliq tizimida ro'yxatdan o'tkazgach SetFiscalData yuboradi — biz saqlaymiz.
 * Foydalanuvchi «To'lovlarim»da chek havolasini (ofd.soliq.uz) ko'radi; admin «To'lovlar»da — havola yoki xato belgisi.
 * Payme serveri stend kaliti bilan taqlid qilinadi (tashqariga chiqilmaydi).
 */

const PAYME_KEY = "e2e-payme-key-not-secret";
const PEOPLE = Object.values(USERS);
const QR = "https://ofd.soliq.uz/check?t=EZ000000000030&r=2421&c=20261128153012&s=514343190161";

async function cleanup() {
  await sql("delete from public.payments where profile_id = any($1)", [PEOPLE]);
}

test.beforeEach(async () => {
  await cleanup();
  await sql(
    `insert into public.admin_users (profile_id, role, permissions, is_active) values ($1, 'super_admin', '{}', true)
     on conflict (profile_id) do update set is_active = true, role = 'super_admin'`,
    [USERS.workerB],
  );
});
test.afterEach(async () => {
  await cleanup();
  await sql("delete from public.admin_users where profile_id = $1", [USERS.workerB]);
});

test("SetFiscalData → chek saqlanadi; «To'lovlarim»da va admin «To'lovlar»da havola; xato chek — belgi", async ({ page, context, request }) => {
  await sql(
    `insert into public.payments (profile_id, purpose, amount, status, provider, provider_txn_id, paid_at, cancelled_at) values
       ($1, 'wallet_topup', 50000, 'paid', 'payme', 'e2e-rcpt-ok', now() - interval '2 minutes', null),
       ($1, 'wallet_topup', 20000, 'cancelled', 'payme', 'e2e-rcpt-bad', now() - interval '1 day', now() - interval '1 minute')`,
    [USERS.employer],
  );
  const rpc = async (params: object, key = PAYME_KEY) =>
    (
      await request.post("/api/payments/payme", {
        headers: { Authorization: `Basic ${Buffer.from(`Paycom:${key}`).toString("base64")}` },
        data: { jsonrpc: "2.0", id: 7, method: "SetFiscalData", params },
      })
    ).json();
  const fiscal = { receipt_id: 2421, status_code: 0, message: "", terminal_id: "EZ000000000030", fiscal_sign: "514343190161", qr_code_url: QR, date: "20261128153012" };

  // kalitsiz — rad; noma'lum tranzaksiya — -32001
  expect((await rpc({ id: "e2e-rcpt-ok", type: "PERFORM", fiscal_data: fiscal }, "wrong")).error.code).toBe(-32504);
  expect((await rpc({ id: "e2e-nope", type: "PERFORM", fiscal_data: fiscal })).error.code).toBe(-32001);
  // to'lov cheki — saqlanadi; qayta yuborilsa ham bitta qator
  expect((await rpc({ id: "e2e-rcpt-ok", type: "PERFORM", fiscal_data: fiscal })).result).toEqual({ success: true });
  expect((await rpc({ id: "e2e-rcpt-ok", type: "PERFORM", fiscal_data: fiscal })).result).toEqual({ success: true });
  // qaytarish cheki OFD'da ro'yxatdan o'tmagan (status_code ≠ 0)
  expect((await rpc({ id: "e2e-rcpt-bad", type: "CANCEL", fiscal_data: { ...fiscal, status_code: 1, message: "OFD vaqtincha ishlamayapti", qr_code_url: "" } })).result).toEqual({ success: true });
  const stored = await sql<{ type: string; qr_code_url: string | null; receipt_id: string }>(
    "select r.type, r.qr_code_url, r.receipt_id from public.payment_receipts r join public.payments p on p.id = r.payment_id where p.profile_id = $1 order by r.type desc",
    [USERS.employer],
  );
  expect(stored).toEqual([
    { type: "PERFORM", qr_code_url: QR, receipt_id: "2421" },
    { type: "CANCEL", qr_code_url: null, receipt_id: "2421" },
  ]);

  // foydalanuvchi: «To'lovlarim» — to'langan to'lovda «Chekni ko'rish» (soliq.uz, yangi oynada)
  await loginAs(context, USERS.employer);
  await page.goto("/billing");
  const link = page.getByRole("link", { name: "Chekni ko'rish" });
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute("href", QR);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(page.getByRole("link", { name: "Qaytarish cheki" })).toHaveCount(0);

  // admin: «To'lovlar» — havola va xato belgisi (sababi — sarlavhada)
  await context.clearCookies();
  await loginAs(context, USERS.workerB, "aal2");
  await page.goto("/admin/payments");
  await expect(page.locator('[data-receipt="PERFORM"]')).toHaveAttribute("href", QR);
  const failed = page.locator("[data-receipt-cell]").getByText("Chek xatosi");
  await expect(failed).toBeVisible();
  await expect(failed).toHaveAttribute("title", "OFD vaqtincha ishlamayapti");
});
