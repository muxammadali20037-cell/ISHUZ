/**
 * Davlat bazalari → ISH TOPDIM bazasi (0116_gov_vacancies, 0119 — bir nechta manba):
 *   * mehnat    — ish.mehnat.uz (Milliy vakansiyalar bazasi);
 *   * osonish   — osonish.uz (Bandlik vazirligi platformasi; ro'yxatning o'zida matn va aloqa raqami bor);
 *   * davxizmat — vacancy.gov.uz (Davlat fuqarolik xizmati vakant lavozimlari portali; tanlovlar, raqam yo'q).
 *
 * Nega alohida skript: bu saytlar chet el IP'larini bloklaydi (Vercel serveridan ulanib bo'lmaydi). Shu fayl O'zbekiston
 * ichida ishga tushiriladi — brauzerda, manba saytining o'z sahifasida (Claude brauzeri) yoki Node 18+ da (UZ server):
 *
 *   node scripts/gov-sync/fetcher.cjs            # env: SUPABASE_URL, SUPABASE_ANON_KEY, GOV_IMPORT_TOKEN, GOV_SOURCE
 *
 * Brauzerda: `node scripts/gov-sync/browser-bundle.mjs` tayyor kodni chiqaradi (holati `window.__gov` da) — har kungi
 * yangilash shu bilan (docs: scripts/gov-sync/README.md).
 *
 * Nima qiladi (muloyim: ketma-ket so'rovlar, oraliq pauza):
 *   1) vakansiyalar ro'yxati → gov_import_batch (bir xillari bazada birlashadi; boshqa manbada bori qo'shilmaydi);
 *   2) gov_import_finish — ro'yxat to'liq o'tilgan bo'lsa, shu manbadan ko'rinmay qolganlar yopiladi; kasb moslash;
 *   3) batafsil matn va aloqa raqami: ish.mehnat.uz — alohida so'rovlar (`details` tagacha); osonish.uz va vacancy.gov.uz —
 *      ro'yxatning o'zidan.
 * Email, rahbar va HR xodimi ismi, tashkilot reyestridagi raqam YUBORILMAYDI; vakansiyaga yozilgan aloqa raqami — ha (0117).
 * Jismoniy shaxs (JShShIR yoki 4–7 bilan boshlanadigan 9 raqamli STIR) — ismi ham, STIR ham yuborilmaydi (`p: 1`).
 */

const API = "https://ishapi.mehnat.uz/api/v1";
const OSONISH_API = "https://osonish.uz/api/v1";
const DAVXIZMAT_API = "https://vacancy.gov.uz/api/Vacancy/HRMVacancy/GetHRMVacancyList";
const SOURCES = ["mehnat", "osonish", "davxizmat"];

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

/** Jismoniy shaxs: 14 raqamli JShShIR yoki 4–7 bilan boshlanadigan 9 raqamli shaxsiy STIR (yuridik shaxslarniki 2 yoki 3 bilan) */
function isPersonTin(tin) {
  return /^(\d{14}|[4-7]\d{8})$/.test(String(tin || "").replace(/\D/g, ""));
}

/** HTML (osonish.uz tavsifi) → oddiy matn */
function htmlText(html) {
  return String(html || "")
    .replace(/<\s*(br|\/p|\/li|\/div|\/h\d)\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

/**
 * ish.mehnat.uz ro'yxatidagi vakansiya → import qatori (faqat ruxsat etilgan maydonlar). Jismoniy shaxs — ismi ham, STIR ham
 * yuborilmaydi (`p: 1`).
 */
function listItem(v) {
  const tin = String(v.company_tin || "").replace(/\D/g, "");
  const person = isPersonTin(tin);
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

/**
 * osonish.uz vakansiyasi → import qatori va batafsil qatori. Aloqa raqami — HR raqami va qo'shimcha raqam (saytning o'zida
 * ochiq); HR xodimining ismi, yaratuvchi ma'lumotlari yuborilmaydi.
 */
function osonishItem(v) {
  const c = v.company || {};
  const tin = String(v.company_tin || c.tin || "").replace(/\D/g, "");
  const person = isPersonTin(tin);
  const sal = Number(v.min_salary) > 0 ? v.min_salary : Number(v.max_salary) > 0 ? v.max_salary : null;
  const phones = [v.hr && v.hr.phone, v.additional_phone].filter((x) => typeof x === "string" && x.replace(/\D/g, "").length >= 9);
  return {
    item: {
      id: v.id,
      t: v.title,
      tr: (v.mmk_position && v.mmk_position.position_name) || null,
      c: person ? "" : c.name || "",
      tin: person ? "" : tin,
      p: person ? 1 : 0,
      s7: v.soato_district || (v.filial && v.filial.soato_district) || "",
      sal,
      rate: null,
      d: typeof v.created_at === "string" ? v.created_at.slice(0, 10) : null,
    },
    detail: {
      id: v.id,
      duties: htmlText(v.info).slice(0, 3000),
      experience: Number.isInteger(v.work_experiance) ? String(v.work_experiance) : "",
      date_stop: typeof v.to_date === "string" ? v.to_date.slice(0, 10) : "",
      phones: phones.slice(0, 3),
    },
  };
}

/** vacancy.gov.uz (davlat xizmati tanlovi) → import qatori va batafsil qatori. Hudud — matn («Viloyat , Tuman»), bazada moslanadi. */
function davxizmatItem(v) {
  const tin = String(v.tin || "").replace(/\D/g, "");
  const person = isPersonTin(tin);
  return {
    item: {
      id: v.id,
      t: v.position_name,
      tr: null,
      c: person ? "" : v.organization || "",
      tin: person ? "" : tin,
      p: person ? 1 : 0,
      reg: v.region || "",
      sal: Number(v.position_salary) > 0 ? v.position_salary : null,
      rate: v.position_rate,
      d: typeof v.date_start === "string" ? v.date_start.slice(0, 10) : null,
    },
    detail: {
      id: v.id,
      experience: Number.isInteger(v.experience) ? String(v.experience) : "",
      date_stop: typeof v.date_stop === "string" ? v.date_stop.slice(0, 10) : "",
    },
  };
}

async function postJson(url, body, tries = 3) {
  let last = null;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { method: "POST", headers: { accept: "application/json", "content-type": "application/json" }, body: JSON.stringify(body) });
      if (r.ok) return await r.json();
      last = new Error(`${r.status} ${url}`);
    } catch (e) {
      last = e;
    }
    await sleep(1500 * (i + 1));
  }
  throw last;
}

/** Manba ro'yxatining bitta sahifasi: { list, last } (last — oxirgi sahifa raqami) */
async function sourcePage(source, page) {
  if (source === "osonish") {
    const j = await getJson(`${OSONISH_API}/vacancies?per_page=200&page=${page}`);
    const d = (j && j.data) || {};
    return { list: Array.isArray(d.data) ? d.data : [], last: Number(d.last_page) || page };
  }
  const j = await postJson(DAVXIZMAT_API, { page, pageSize: 40 });
  const count = Number(j && j.count) || 0;
  return { list: Array.isArray(j && j.results) ? j.results : [], last: Math.max(1, Math.ceil(count / 40)) };
}

async function govSync({ source = "mehnat", supabaseUrl, anonKey, token, days = 90, perPage = 500, maxPages, details = 300, dry = false, log = console.log, onProgress = () => {} } = {}) {
  // dry: faqat manbadan o'qiydi va sanaydi (bazaga hech narsa yuborilmaydi)
  if (!SOURCES.includes(source)) throw new Error(`noma'lum manba: ${source}`);
  if (!dry && (!supabaseUrl || !anonKey || !token)) throw new Error("supabaseUrl, anonKey, token kerak");
  const rpc1 = async (fn, body) => {
    const r = await fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { apikey: anonKey, authorization: `Bearer ${anonKey}`, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => null);
    if (!r.ok) {
      const e = new Error(`${fn} ${r.status} ${JSON.stringify(j)}`);
      e.code = j && j.code;
      throw e;
    }
    return j;
  };
  // anon so'rov vaqt chegarasi (57014) — baza band bo'lsa; biroz kutib qayta (ko'pi bilan 3 marta)
  const rpc = async (fn, body) => {
    for (let i = 0; ; i++) {
      try {
        return await rpc1(fn, body);
      } catch (e) {
        if (e.code !== "57014" || i >= 3) throw e;
        log(`${fn}: vaqt tugadi, qayta (${i + 1})`);
        await sleep(3000 * (i + 1));
      }
    }
  };

  const run = `r${new Date().toISOString().replace(/\D/g, "").slice(0, 12)}${Math.random().toString(36).slice(2, 6)}`;
  // ish.mehnat.uz — p_source yuborilmaydi (bazadagi standart qiymat; 0119 gacha bo'lgan bazada ham ishlaydi)
  const src = source === "mehnat" ? {} : { p_source: source };

  if (source !== "mehnat") {
    // osonish.uz / vacancy.gov.uz: ro'yxatning o'zida batafsil matn (va osonish'da aloqa raqami) — alohida so'rov yo'q
    let complete = false;
    let items = 0;
    let pages = 0;
    let detailed = 0;
    const limit = maxPages || 400;
    for (let page = 1; page <= limit; page++) {
      const { list, last } = await sourcePage(source, page);
      pages = page;
      const rows = list.map(source === "osonish" ? osonishItem : davxizmatItem).filter((x) => x.item.id && x.item.t);
      if (dry) items += rows.length;
      else
        // 100 tadan: bir chaqiruv anon so'rov vaqt chegarasiga (~3 s) sig'sin
        for (let i = 0; i < rows.length; i += 100) {
          const part = rows.slice(i, i + 100);
          const res = await rpc("gov_import_batch", { p_token: token, p_run: run, p_items: part.map((x) => x.item), ...src });
          items += res.items || 0;
          detailed += await rpc("gov_import_details", { p_token: token, p_rows: part.map((x) => x.detail), ...src });
        }
      onProgress({ phase: "list", page, of: last, items });
      if (!list.length || page >= last) {
        complete = true;
        break;
      }
      await sleep(400);
    }
    if (dry) return { source, run, pages, items, complete, dry: true };
    const fin = await rpc("gov_import_finish", { p_token: token, p_run: run, p_complete: complete, ...src });
    log(`${source}: ${pages} sahifa, ${items} vakansiya, to'liq: ${complete}`, fin);
    return { source, run, pages, items, complete, finish: fin, detailed, failed: 0 };
  }

  const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  let complete = false;
  let items = 0;
  let pages = 0;

  for (let page = 1; page <= (maxPages || 80); page++) {
    const q = `per_page=${perPage}&kodp_keys=[]&pagination_type=simplePaginate&sort_key=created_at&is_reserved=0&for_students=0&page=${page}`;
    const j = await getJson(`${API}/vacancies?${q}`);
    const list = (j && j.data && Array.isArray(j.data.data) && j.data.data) || [];
    pages = page;
    const fresh = list.filter((v) => typeof v.date_start === "string" && v.date_start >= cutoff);
    if (dry) items += fresh.length;
    else
      for (let i = 0; i < fresh.length; i += 250) {
        const res = await rpc("gov_import_batch", { p_token: token, p_run: run, p_items: fresh.slice(i, i + 250).map(listItem), ...src });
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
  if (dry) return { source, run, pages, items, complete, dry: true };
  const fin = await rpc("gov_import_finish", { p_token: token, p_run: run, p_complete: complete, ...src });
  log(`ro'yxat: ${pages} sahifa, ${items} vakansiya, to'liq: ${complete}`, fin);

  // batafsil matn — yangi guruhlar (eng yangilari birinchi). PostgREST bir chaqiruvda 1000 qatordan ko'p qaytarmaydi —
  // shuning uchun bir necha o'tish; o'tishda hech narsa saqlanmasa (manba javob bermayapti) — to'xtaydi.
  let detailed = 0;
  let failed = 0;
  for (let pass = 1; detailed < details && pass <= 20; pass++) {
    const need = await rpc("gov_import_need_details", { p_token: token, p_limit: Math.min(1000, details - detailed), ...src });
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
        saved += await rpc("gov_import_details", { p_token: token, p_rows: batch, ...src });
        batch = [];
      }
      onProgress({ phase: "details", pass, done: Math.min(i + 3, ids.length), of: ids.length, saved: detailed + saved, failed });
      await sleep(250);
    }
    if (batch.length) saved += await rpc("gov_import_details", { p_token: token, p_rows: batch, ...src });
    detailed += saved;
    log(`batafsil (${pass}): ${saved} / ${ids.length}`);
    if (saved === 0) break;
  }
  return { source, run, pages, items, complete, finish: fin, detailed, failed };
}

if (typeof module !== "undefined" && typeof require !== "undefined" && require.main === module) {
  govSync({
    source: process.env.GOV_SOURCE || "mehnat",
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

if (typeof module !== "undefined") module.exports = { govSync, listItem, detailItem, osonishItem, davxizmatItem, isPersonTin, htmlText };
