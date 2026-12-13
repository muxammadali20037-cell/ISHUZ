import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { USERS, asGuest, asMode, loginAs, sql } from "../support";

/**
 * Qisqartirilgan brauzer lug'ati (tezlik, 2026-12-12): brauzerga faqat client kodidagi kalitlar ketadi (client-keys.json).
 * 1) Build'dagi client fayllarida uchragan har bir kalit satri ro'yxatda bor (manba skaneri biror importni o'tkazib yubormagan).
 * 2) Asosiy sahifalarda lug'atda yo'q kalit so'ralmaydi (to'liq lug'atga murojaat — "[i18n]" ogohlantirishi yo'q) va ekranda
 *    kalit nomi ("easy.guided.…") ko'rinmaydi.
 */

const ROOT = path.resolve(__dirname, "../..");
const keys = JSON.parse(fs.readFileSync(path.join(ROOT, "src/lib/i18n/client-keys.json"), "utf8")) as { literals: string[] };
const NS = fs
  .readdirSync(path.join(ROOT, "messages/uz"))
  .map((f) => f.replace(/\.json$/, ""))
  .filter((n) => !["admin", "legal", "bot", "cv"].includes(n));

function flatKeys(): string[] {
  const out: string[] = [];
  const walk = (o: unknown, p: string) => (o && typeof o === "object" ? Object.entries(o).forEach(([k, v]) => walk(v, `${p}.${k}`)) : out.push(p));
  for (const ns of NS) walk(JSON.parse(fs.readFileSync(path.join(ROOT, "messages/uz", `${ns}.json`), "utf8")), ns);
  return out;
}

test("build'dagi client fayllaridagi kalitlar — hammasi brauzer lug'atida", () => {
  const dir = path.join(ROOT, ".next-e2e/static/chunks");
  test.skip(!fs.existsSync(dir), "build yo'q");
  const all = flatKeys();
  const covered = (k: string) => keys.literals.some((l) => k.startsWith(l));
  const re = new RegExp(`["'\`]((?:${NS.join("|")})\\.[A-Za-z0-9_.]*)`, "g");
  const missing = new Set<string>();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".js"))) {
    const s = fs.readFileSync(path.join(dir, f), "utf8");
    for (const m of s.matchAll(re)) {
      const lit = m[1]!;
      const hits = all.filter((k) => k.startsWith(lit));
      for (const k of hits) if (!covered(k)) missing.add(k);
    }
  }
  expect([...missing].slice(0, 30)).toEqual([]);
});

const RAW_KEY = new RegExp(`\\b(?:${NS.join("|")})\\.[a-z][a-z0-9_]*\\.[a-z0-9_.]+`);

async function sweep(page: Page, urls: string[]) {
  const warns: string[] = [];
  page.on("console", (m) => {
    if (m.text().includes("[i18n]")) warns.push(`${page.url()} — ${m.text()}`);
  });
  for (const u of urls) {
    await page.goto(u);
    await page.waitForLoadState("networkidle").catch(() => undefined);
    const text = await page.locator("body").innerText();
    expect(text.match(RAW_KEY)?.[0] ?? null, `${u}: ekranda kalit nomi`).toBeNull();
  }
  expect(warns).toEqual([]);
}

test("mehmon: asosiy sahifalar va chat oqimi — lug'atda yo'q kalit yo'q", async ({ page, context }) => {
  await asGuest(context);
  await asMode(context, "worker");
  const [v] = await sql<{ slug: string }>("select slug from public.vacancies where status = 'active' order by published_at desc nulls last limit 1");
  await sweep(page, ["/", "/chat", "/jobs", ...(v ? [`/jobs/${v.slug}`] : []), "/auth", "/about", "/help", "/pricing", "/xodim-kerak", "/kasblar", "/sohalar", "/search"]);
  // chat: kasb → viloyat → natija (yoki «topilmadi»)
  const warns: string[] = [];
  page.on("console", (m) => void (m.text().includes("[i18n]") && warns.push(m.text())));
  await page.goto("/chat?start=jobs&from=home");
  await page.locator("form[data-hydrated]").waitFor();
  await page.locator("#start-chat-text").fill("oshpaz");
  await page.locator("#start-chat-text").press("Enter");
  await page.locator("[data-guided-ai='ask-place'] [data-guided-place='all']").last().click();
  await expect(page.locator("[data-guided-ai='results'], [data-guided-ai='none']").last()).toBeVisible({ timeout: 20_000 });
  await page.goto("/chat?post=new");
  await expect(page.locator("[data-guided-ai^='post-']").last()).toBeVisible({ timeout: 20_000 });
  expect(warns).toEqual([]);
});

test("ish izlovchi va ish beruvchi (kirgan): kabinet sahifalari — lug'atda yo'q kalit yo'q", async ({ page, context }) => {
  await loginAs(context, USERS.workerA);
  await asMode(context, "worker");
  await sweep(page, ["/cabinet", "/cabinet/elonlar", "/notifications", "/messages", "/profile", "/settings", "/saved", "/applications"]);
  await context.clearCookies();
  await loginAs(context, USERS.employer);
  await asMode(context, "employer");
  await sweep(page, ["/cabinet", "/cabinet/elonlar", "/employer/applications", "/workers", "/post/vacancy", "/chat?start=workers&from=home"]);
});
