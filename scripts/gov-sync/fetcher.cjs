/**
 * ish.mehnat.uz (Milliy vakansiyalar bazasi) → ISH TOPDIM bazasi (0116_gov_vacancies).
 *
 * Nega alohida skript: ish.mehnat.uz chet el IP'larini bloklaydi (Vercel serveridan ulanib bo'lmaydi). Shu fayl O'zbekiston
 * ichida ishga tushiriladi — brauzerda (sahifa konsoli / Claude brauzeri) yoki Node 18+ da (UZ server):
 *
 *   node scripts/gov-sync/fetcher.cjs            # env: SUPABASE_URL, SUPABASE_ANON_KEY, GOV_IMPORT_TOKEN
 *
 * Brauzerda: `node scripts/gov-sync/browser-bundle.mjs` tayyor kodni chiqaradi (ish.mehnat.uz sahifasida bajariladi,
 * holati `window.__gov` da) — har kungi yangilash shu bilan (docs: scripts/gov-sync/README.md).
 *
 * Nima qiladi (muloyim: ketma-ket so'rovlar, oraliq pauza):
 *   1) oxirgi `days` kundagi vakansiyalar ro'yxati (500 tadan, eng yangisidan) → gov_import_batch (bir xillari bazada birlashadi);
 *   2) gov_import_finish — oyna to'liq o'tilgan bo'lsa, ko'rinmay qolganlar yopiladi; kasb moslash;
 *   3) batafsil matn va aloqa raqami kerak bo'lganlari (`details` tagacha, 1000 tadan o'tishlar) → gov_import_details.
 * Email, rahbar ismi, tashkilot reyestridagi raqam YUBORILMAYDI; vakansiyaga yozilgan aloqa raqami — ha (0117).
 */

const API = "https://ishapi.mehnat.uz/api/v1";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 3) {
  let last = null;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { accept: "application/json" } });
      if (r.ok) return await r.json();
      last = new Error(`${r.status} ${url}`);
    } catch (e) {
      last = e;
    }
    await sleep(1500 * (i + 1));
  }
  throw last;
}

/**
 * Ro'yxatdagi vakansiya → import qatori (faqat ruxsat etilgan maydonlar). Yakka tartibdagi tadbirkor (STIR o'rnida 14 raqamli
 * JShShIR) — shaxs: ismi ham, JShShIR ham yuborilmaydi (`p: 1`).
 */
function listItem(v) {
  const tin = String(v.company_tin || "").replace(/\D/g, "");
  const person = /^\d{14}$/.test(tin);
  return {
    id: v.id,
    t: v.position_name,
    tr: v.position_name_ru,
    c: person ? "" : v.company_name,
    tin: person ? "" : tin,
    p: person ? 1 : 0,
    s7: v.company_soato_code7,
    sal: v.position_salary,
    rate: v.position_rate,
    d: v.date_start,
  };
}

/**
 * Batafsil → import qatori. Telefon — faqat ish beruvchi vakansiyaga yozgan aloqa raqami (`phones`, ko'pi bilan 3); tashkilot
 * reyestridagi raqam, email va rahbar ismi yuborilmaydi.
 */
function detailItem(id, d) {
  const ai = (d && d.additional_info) || {};
  const langs = Array.isArray(ai.forigen_languages) ? ai.forigen_languages.filter((x) => typeof x === "string").join(", ") : "";
  return {
    id,
    duties: d.position_duties || "",
    requirements: d.position_requirements || "",
    conditions: d.position_conditions || "",
    specialties: ai.eligible_specialties || "",
    benefits: ai.add_benefits_for_employees || "",
    education: ai.min_education || "",
    experience: Number.isInteger(ai.work_exparence) ? String(ai.work_exparence) : "",
    languages: langs,
    work_type: ai.work_type || "",
    district: (d.district && d.district.name_uz_ln) || "",
    immediately: typeof d.vacancy_immediately === "boolean" ? String(d.vacancy_immediately) : "",
    hide_salary: typeof d.hide_salary === "boolean" ? String(d.hide_salary) : "",
    date_stop: typeof d.date_stop === "string" ? d.date_stop.slice(0, 10) : "",
    active: typeof d.active === "boolean" ? String(d.active) : "",
    phones: Array.isArray(d.phones) ? d.phones.filter((x) => typeof x === "string").slice(0, 3) : [],
  };
}

async function govSync({ supabaseUrl, anonKey, token, days = 90, perPage = 500, maxPages = 80, details = 300, dry = false, log = console.log, onProgress = () => {} } = {}) {
  // dry: faqat ish.mehnat.uz'dan o'qiydi va sanaydi (bazaga hech narsa yuborilmaydi)
  if (!dry && (!supabaseUrl || !anonKey || !token)) throw new Error("supabaseUrl, anonKey, token kerak");
  const rpc = async (fn, body) => {
    const r = await fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { apikey: anonKey, authorization: `Bearer ${anonKey}`, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error(`${fn} ${r.status} ${JSON.stringify(j)}`);
    return j;
  };

  const run = `r${new Date().toISOString().replace(/\D/g, "").slice(0, 12)}${Math.random().toString(36).slice(2, 6)}`;
  const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  let complete = false;
  let items = 0;
  let pages = 0;

  for (let page = 1; page <= maxPages; page++) {
    const q = `per_page=${perPage}&kodp_keys=[]&pagination_type=simplePaginate&sort_key=created_at&is_reserved=0&for_students=0&page=${page}`;
    const j = await getJson(`${API}/vacancies?${q}`);
    const list = (j && j.data && Array.isArray(j.data.data) && j.data.data) || [];
    pages = page;
    const fresh = list.filter((v) => typeof v.date_start === "string" && v.date_start >= cutoff);
    if (dry) items += fresh.length;
    else
      for (let i = 0; i < fresh.length; i += 1000) {
        const res = await rpc("gov_import_batch", { p_token: token, p_run: run, p_items: fresh.slice(i, i + 1000).map(listItem) });
        items += res.items || 0;
      }
    onProgress({ phase: "list", page, items });
    const oldest = list.length ? list[list.length - 1].date_start || "" : "";
    if (!list.length || !j.data.next_page_url || (oldest && oldest < cutoff)) {
      complete = true;
      break;
    }
    await sleep(400);
  }
  if (dry) return { run, pages, items, complete, dry: true };
  const fin = await rpc("gov_import_finish", { p_token: token, p_run: run, p_complete: complete });
  log(`ro'yxat: ${pages} sahifa, ${items} vakansiya, to'liq: ${complete}`, fin);

  // batafsil matn — yangi guruhlar (eng yangilari birinchi). PostgREST bir chaqiruvda 1000 qatordan ko'p qaytarmaydi —
  // shuning uchun bir necha o'tish; o'tishda hech narsa saqlanmasa (manba javob bermayapti) — to'xtaydi.
  let detailed = 0;
  let failed = 0;
  for (let pass = 1; detailed < details && pass <= 20; pass++) {
    const need = await rpc("gov_import_need_details", { p_token: token, p_limit: Math.min(1000, details - detailed) });
    const ids = (need || []).map((x) => x.external_id).filter((x) => Number.isInteger(x));
    if (!ids.length) break;
    let saved = 0;
    let batch = [];
    for (let i = 0; i < ids.length; i += 3) {
      const part = await Promise.all(
        ids.slice(i, i + 3).map(async (id) => {
          try {
            const j = await getJson(`${API}/vacancies/${id}`, 2);
            return j && j.data ? detailItem(id, j.data) : null;
          } catch {
            return null;
          }
        }),
      );
      for (const x of part) {
        if (x) batch.push(x);
        else failed += 1;
      }
      if (batch.length >= 100) {
        saved += await rpc("gov_import_details", { p_token: token, p_rows: batch });
        batch = [];
      }
      onProgress({ phase: "details", pass, done: Math.min(i + 3, ids.length), of: ids.length, saved: detailed + saved, failed });
      await sleep(250);
    }
    if (batch.length) saved += await rpc("gov_import_details", { p_token: token, p_rows: batch });
    detailed += saved;
    log(`batafsil (${pass}): ${saved} / ${ids.length}`);
    if (saved === 0) break;
  }
  return { run, pages, items, complete, finish: fin, detailed, failed };
}

if (typeof module !== "undefined" && typeof require !== "undefined" && require.main === module) {
  govSync({
    supabaseUrl: process.env.SUPABASE_URL,
    anonKey: process.env.SUPABASE_ANON_KEY,
    token: process.env.GOV_IMPORT_TOKEN,
    details: Number(process.env.GOV_DETAILS || 300),
  })
    .then((r) => console.log(JSON.stringify(r)))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}

if (typeof module !== "undefined") module.exports = { govSync, listItem, detailItem };
