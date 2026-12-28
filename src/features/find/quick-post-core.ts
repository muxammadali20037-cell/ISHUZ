import "server-only";

import { cookies } from "next/headers";
import { getT } from "@/lib/i18n/server";
import { formatNotes, stripNotes, withNotes } from "@/features/post/notes";
import { workerExtraLines, workerPersonLine } from "@/features/post/requirements";
import { withWorkerExtraKeys, workerExtraKeysById } from "./worker-extras";
import { getDistricts, getRegions } from "@/lib/reference";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type { SessionContext } from "@/features/auth/session";
import { getPostViewer } from "@/features/post/queries";
import { professionBranches, professionFrom } from "@/features/post/understand-listing";
import { isProhibitedProfession } from "@/features/moderation/policy";
import { resolveFindQuery } from "./queries";
import { aiParseSearch } from "./ai-search";
import { fixEngineerTypos, fixManagerTypos } from "./manager-family";
import { PLACE_COOKIE, parsePlace } from "./place";
import { normalizeText } from "@/features/search/understand";
import { hasJobIntent, offTopic, professionMentioned } from "./post-intent";
import type { QuickOption } from "./quick-types";
import { shortName, type PostAnswers, type PostChoice, type PostChoiceGroup, type PostForm, type PostPreview, type PostUnderstood } from "./quick-post-types";

/**
 * Yordamchi orqali e'lon (ega, 2026-11-17: "«+ E'lon joylash» bosilsa yordamchiga kirsin; «o'qituvchiman», «uqituvchi»,
 * «oqtvchi» deb yozsa ham to'g'ri tushunsin; kerak bo'lsa «aynan qanday o'qituvchisiz?» deb variantlar bersin").
 * Matn → aniq kasb (tanlanadigan) yoki variantlar (guruh ichidagi kasblar yoki teng mos kelganlar); hudud — matndan yoki shu
 * qurilmada eslab qolingan joydan; ism va telefon — hisobdan. Hech narsa o'ylab topilmaydi: faqat kasblar daraxti.
 */

/** Guruh ichidagi variantlar soni chegarasi (Shifokorlar — ~96 ta, O'qituvchi — ~32 ta; hammasi ko'rinadi, qidiruv bilan) */
const MAX_OPTIONS = 150;

type NodeRow = { id: string; parent_id: string | null; name_uz: string; name_ru: string; name_en: string | null; selectable: boolean; sort_order: number };
type NodeFull = NodeRow & { aliases: string[] };

const namesOf = (n: { name_uz: string; name_ru: string; name_en: string | null; aliases?: string[] }) => [n.name_uz, n.name_ru, n.name_en ?? "", ...(n.aliases ?? [])].filter(Boolean);

/**
 * Guruh ("O'qituvchi", "Shifokorlar") ichidagi tanlanadigan kasblar — kichik guruhlar bo'yicha ("Chet tillari" → Ingliz tili
 * o'qituvchisi, …). Aniq kasbning ichidagi ixtisosliklar ("IELTS o'qituvchisi") ro'yxatga kirmaydi — ular keyingi savol
 * (`more`). Daraxtdagi tartibda.
 */
async function groupOptions(groupId: string): Promise<PostChoiceGroup[]> {
  const { name } = await getT();
  const branches = await professionBranches(groupId, MAX_OPTIONS);
  return branches.map((b) => ({ title: b.title ? name(b.title) : null, items: b.items.map((it) => ({ id: it.id, name: name(it) })) }));
}

/** "Aynan qanday o'qituvchisiz?" — bitta so'zli guruh nomi bilan; ko'p so'zli bo'lsa — "… : aynan qaysi biri?" */
function whichQuestion(t: (k: string, p?: Record<string, string | number>) => string, group: string | null, uzName?: string): string {
  if (!group) return t("easy.post_ai.which_one");
  const g = group.trim();
  // ko'plikdagi guruh nomi ("Shifokorlar"): o'zbekchada — birlikda ("Aynan qanday shifokorsiz?"), boshqa tillarda — "Врачи: какой
  // именно?" ("Какой именно вы врачи?" emas)
  const plural = !!uzName && /^\S+(lar|ler)$/i.test(uzName.trim());
  const single = plural && /^\S+(lar|ler)$/i.test(g) ? g.replace(/(lar|ler)$/i, "") : g;
  if (/^\S+$/.test(single) && (!plural || single !== g)) return t("easy.post_ai.which", { name: single.charAt(0).toLocaleLowerCase("uz") + single.slice(1) });
  return t("easy.post_ai.which_named", { name: g });
}

/** E'lon oynasining umumiy qismi: hudud (matndan yoki eslab qolingan), ro'yxatlar, hisobdagi ism va telefon */
async function baseForm(text: string, viewerP: ReturnType<typeof getPostViewer>, said: { regionSlug: string | null; districtId: string | null }): Promise<PostForm> {
  const { name } = await getT();
  const [regions, districts, viewer] = await Promise.all([getRegions(), getDistricts(), viewerP]);
  let regionSlug = said.regionSlug;
  let districtId = said.districtId;
  if (!regionSlug) {
    const remembered = parsePlace((await cookies()).get(PLACE_COOKIE)?.value);
    if (remembered) {
      regionSlug = remembered.region;
      districtId = remembered.district !== "all" ? remembered.district : null;
    }
  }
  const region = regionSlug ? regions.find((x) => x.slug === regionSlug) : undefined;
  const district = region && districtId ? districts.find((d) => d.id === districtId && d.region_id === region.id) : undefined;
  const byRegion: Record<string, QuickOption[]> = {};
  for (const d of districts) (byRegion[d.region_id] ??= []).push({ value: d.id, label: name(d) });
  return {
    text,
    profession: null,
    regionId: region?.id ?? null,
    districtId: district?.id ?? null,
    regions: regions.map((x) => ({ value: x.id, label: name(x) })),
    districts: byRegion,
    loggedIn: viewer.loggedIn,
    firstName: viewer.firstName,
    lastName: viewer.lastName,
  };
}

async function selectableNode(id: string): Promise<NodeFull | null> {
  const { data } = await createPublicClient()
    .from("profession_nodes")
    .select("id, parent_id, name_uz, name_ru, name_en, selectable, sort_order, aliases")
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();
  return data && !isProhibitedProfession(data) ? data : null;
}

type NameFn = Awaited<ReturnType<typeof getT>>["name"];

/**
 * Lug'at va imlo tuzatish topmagan kasb (ega, 2026-12-28: "injinerman dedim, enginerman dedim — tushunmadi; aniq tushunadigan
 * nimadir qilish kerak"): AI so'zni oddiy kasb nomiga keltiradi («muhandis»), u katalog bo'yicha qayta qidiriladi. O'zi
 * tanlanmaydi — eng yaqinlari (6 tagacha) tugma bo'lib taklif qilinadi. AI ishlamasa, limit yoki byudjet tugasa — bo'sh
 * (avvalgidek «boshqacha yozing»). Qidiruvdagi AI tahlili bilan umumiy (kesh, soatlik limit, kunlik byudjet — ai-search.ts).
 */
async function aiProfessionChoices(text: string, session: SessionContext | null, name: NameFn): Promise<PostChoice[]> {
  const ai = await aiParseSearch(text, session?.userId ?? null).catch(() => null);
  const prof = ai?.profession?.trim();
  if (!prof) return [];
  const queries = [...new Set([ai?.specialization ? `${ai.specialization} ${prof}` : null, prof].filter((q): q is string => !!q))];
  const out: PostChoice[] = [];
  const seen = new Set<string>();
  for (const q of queries) {
    const res = await professionFrom(q, []);
    const one = res.one ? await selectableNode(res.one.id) : null;
    const nodes = [...(one?.selectable ? [one] : []), ...res.options];
    for (const n of nodes) {
      if (seen.has(n.id) || out.length >= 6 || isProhibitedProfession(n)) continue;
      seen.add(n.id);
      out.push({ id: n.id, name: name(n) });
    }
    if (out.length >= 6) break;
  }
  return out;
}

/** Yozilgan matn → boshqa mavzu (qisqa javob), variantlar yoki tayyor oyna */
export async function preparePost(input: { text: string; session: SessionContext | null; answering?: boolean }): Promise<PostUnderstood> {
  const { t, name } = await getT();
  const text = input.text.trim();
  // hisobdagi ism va telefon — tushunish bilan bir vaqtda (ketma-ket kutilmaydi)
  const viewerP = getPostViewer(input.session);
  // boshqa mavzu bo'lsa kutilmaydi — xatosi ishlanmagan bo'lib qolmasin
  viewerP.catch(() => null);
  if (!text) return { kind: "form", form: await baseForm("", viewerP, { regionSlug: null, districtId: null }) };

  // salomlashish, rahmat, "kimsan" — darhol qisqa javob (kasb qidirilmaydi)
  const pre = offTopic(text, false);
  if (pre && pre !== "other") return { kind: "reply", reply: t(`easy.post_ai.reply.${pre}`) };

  const r = await resolveFindQuery(text);
  let profession: PostChoice | null = null;
  let groups: PostChoiceGroup[] = [];
  let group: string | null = null;

  // kasb nomi gapda haqiqatan bo'lishi kerak ("bugun havo zo'r" → "Havo … elektromontyori" emas)
  const hit = r.nodeId ? await selectableNode(r.nodeId) : null;
  // "savdo meneger" — "Savdo menejeri" nomi gapda bor deb hisoblanadi (imlo shakli tuzatilgan matn bilan solishtiriladi)
  const spelled = fixEngineerTypos(fixManagerTypos(text));
  const node = hit && professionMentioned(spelled, namesOf(hit), normalizeText) ? hit : null;
  if (node?.selectable) profession = { id: node.id, name: name(node) };
  else if (node) {
    // guruh ("O'qituvchi") — aynan qaysi biri, so'raladi
    groups = await groupOptions(node.id);
    group = name(node);
    const all = groups.flatMap((g) => g.items);
    if (all.length === 1) {
      profession = all[0]!;
      groups = [];
    }
  }
  let near: Awaited<ReturnType<typeof professionFrom>>["options"] = [];
  if (!profession && !groups.length) {
    const regions = await getRegions();
    const said = r.regionSlug ? regions.find((x) => x.slug === r.regionSlug) : undefined;
    const res = await professionFrom(text, said ? [said.name_uz, said.name_ru] : []);
    near = res.options;
    const one = res.one ? await selectableNode(res.one.id) : null;
    // "menejerman" — barcha menejerlar (ko'p so'raladiganlari birinchi), nomi gapda bo'lmasa ham: "Aynan qanday menejersiz?"
    const options = res.family ? res.options : res.options.filter((o) => professionMentioned(spelled, namesOf(o), normalizeText));
    if (one && professionMentioned(spelled, namesOf(one), normalizeText)) profession = { id: one.id, name: name(one) };
    else if (options.length) {
      groups = [{ title: null, items: options.map((o) => ({ id: o.id, name: name(o) })) }];
      if (res.family) group = t(`easy.family.${res.family}`);
    }
  }

  // kasb topildi, lekin nomi gapda yo'q («biznes avtomatlashtiraman» → «Biznes analitik»; ega, 2026-12-25: «tushunmayapti,
  // yana so'rayapti»): o'zi tanlanmaydi — eng yaqinlari tugma bo'lib taklif qilinadi; to'g'ri kelmasa — boshqacha yozadi.
  // Faqat kasb savoliga javobda yoki gap ish haqida bo'lsa («bugun havo zo'r» — taklif yo'q)
  let suggested = false;
  if (!profession && !groups.length && (input.answering || hasJobIntent(text))) {
    const seen = new Set<string>();
    const items: PostChoice[] = [];
    const add = (c: PostChoice) => {
      if (seen.has(c.id) || items.length >= 6) return;
      seen.add(c.id);
      items.push(c);
    };
    if (hit?.selectable) add({ id: hit.id, name: name(hit) });
    else if (hit) for (const g of await groupOptions(hit.id)) for (const c of g.items.slice(0, 4)) add(c);
    for (const o of near) add({ id: o.id, name: name(o) });
    if (items.length) {
      groups = [{ title: null, items }];
      suggested = true;
    }
  }
  // lug'at ham, imlo tuzatish ham topmadi — AI bilan (xato yozilgan yoki boshqa tildagi kasb nomi)
  if (!profession && !groups.length && (input.answering || hasJobIntent(text))) {
    const items = await aiProfessionChoices(text, input.session, name);
    if (items.length) {
      groups = [{ title: null, items }];
      suggested = true;
    }
  }

  const found = !!profession || groups.length > 0;
  const off = pre && offTopic(text, found);
  if (off) return { kind: "reply", reply: t(`easy.post_ai.reply.${off}`) };
  // kasb tushunilmadi va gap ish haqida emas ("bugun havo zo'r") — oyna emas, kasbni qaytadan so'rash;
  // "ish kerak", "e'lon joylamoqchiman" — oyna ochiladi, kasb unda yoziladi
  if (!found && !hasJobIntent(text)) return { kind: "reply", reply: t("easy.post_ai.reply.unclear") };

  // kasbga xos savollar (haydovchi, kuryer, usta — ega, 2026-11-24): soha serverda ma'lum, tanlovlarga qo'shiladi
  if (profession) profession = (await withWorkerExtraKeys([profession]))[0]!;
  if (groups.length) {
    const all = await withWorkerExtraKeys(groups.flatMap((g) => g.items));
    const byId = new Map(all.map((c) => [c.id, c]));
    groups = groups.map((g) => ({ ...g, items: g.items.map((c) => byId.get(c.id) ?? c) }));
  }
  // aniq kasb ("Oshpaz") — qo'shimcha savolsiz (ega, 2026-11-23: "faqat guruhlarda so'rasin": shifokor, o'qituvchi)
  const form = { ...(await baseForm(text, viewerP, { regionSlug: r.regionSlug, districtId: r.districtId })), profession };
  if (groups.length) return { kind: "options", question: suggested ? t("easy.post_ai.suggest_question") : whichQuestion(t, group, node?.name_uz), groups, form };
  return { kind: "form", form };
}

/**
 * Avvalgi e'londagi o'z so'zlari bilan yozilgan "O'zim haqimda" — kasb o'zgarmagan bo'lsa saqlanadi (qisqa oyna uni
 * avtomatik matn bilan jim almashtirib yubormasin)
 */
async function keptAbout(session: SessionContext | null, professionId: string): Promise<string | null> {
  if (!session?.workerId) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("worker_profiles").select("profession_node_id, about").eq("id", session.workerId).maybeSingle();
  const about = data?.about?.trim() ?? "";
  return data?.profession_node_id === professionId && about.length >= 10 ? about : null;
}

/**
 * "Sizning e'loningiz shunday ko'rinadi": javoblar tekshiriladi va joylanadigan matn yig'iladi. "O'zim haqimda" — faqat
 * foydalanuvchi aytgan narsalardan (kasb, tajriba, hudud) yoki avvalgi e'londagi o'z matni; hech narsa qo'shilmaydi.
 * null — kasb, hudud yoki tuman noto'g'ri (ro'yxatda yo'q).
 */
export async function buildPreview(session: SessionContext | null, answers: PostAnswers): Promise<PostPreview | null> {
  const { t, name } = await getT();
  const [node, regions, districts, viewer] = await Promise.all([selectableNode(answers.professionId), getRegions(), getDistricts(), getPostViewer(session)]);
  const region = regions.find((x) => x.id === answers.regionId);
  if (!node?.selectable || !region) return null;
  const district = answers.districtId ? districts.find((d) => d.id === answers.districtId && d.region_id === region.id) : undefined;
  if (answers.districtId && !district) return null;
  const profession = name(node);
  const place = [name(region), district ? name(district) : null].filter(Boolean).join(", ");
  const kept = await keptAbout(session, node.id);
  // tajriba aytilmagan bo'lsa — matnda u haqida gap yo'q (o'ylab topilmaydi)
  const own =
    kept ??
    (answers.experience
      ? t("easy.post_ai.about", { profession, experience: t(`easy.post_ai.about_exp.${answers.experience}`), place })
      : t("easy.post_ai.about_noexp", { profession, place }));
  // "Izoh" (ega, 2026-11-22: "obed, yo'lkira tekin…" — chiroyli taxlab) — matn oxirida ✅ bilan; yangisi eskisining o'rniga.
  // Kasbga xos javoblar (ega, 2026-11-24: "C toifa", "shaxsiy mashinam bor") — izohdan oldin; faqat shu kasb savollari
  const keys = (await workerExtraKeysById([node.id]).catch(() => new Map())).get(node.id) ?? [];
  // birinchi band — jinsi va yoshi ("Erkak, 28 yosh"; ega, 2026-11-24: "kanalga jinsi, yoshi kelmayapti")
  const person = workerPersonLine(answers.gender, answers.age, t);
  const items = [...(person ? [person] : []), ...workerExtraLines(answers.extras, keys, t), ...formatNotes("", answers.notes ?? [])];
  // izoh savoliga javob berilgan bo'lsa (bo'sh — "Izohsiz") avvalgi e'londagi eski ✅ qatorlar olib tashlanadi
  const about = answers.notes || items.length ? withNotes(stripNotes(own), items) : own;
  return {
    answers,
    profession,
    name: shortName(answers.firstName, answers.lastName),
    place,
    about,
    loggedIn: viewer.loggedIn,
  };
}
