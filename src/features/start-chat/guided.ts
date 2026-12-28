"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { MESSAGE_MAX_CHARS } from "@/features/assistant/types";
import { quickPrepare, quickSearch } from "@/features/find/quick-actions";
import { rememberPlace } from "@/features/find/place-actions";
import { detectIntent, detectPostIntent, postTopic } from "@/features/find/intent";
import { claimGuestPost, quickPostBotLink, quickPostPrepare, quickPostPreview, quickPostPublish, quickPostPublishGuest, stashGuestPost } from "@/features/find/quick-post-actions";
import type { PostAnswers, PostChoice, PostExperience, PostForm, PostPreview } from "@/features/find/quick-post-types";
import { chooseMode } from "@/features/mode/actions";
import type { AppMode } from "@/features/mode/mode";
import { NO_FILTERS, type QuickForm, type QuickOption } from "@/features/find/quick-types";
import { answerPlace, chatStepName, draftFromForm, openPostPart, postBackFor, postBackTarget, isAnyProfession, nextAsk, withPlace, placeChoices, readyStep, regionSlugOf, roleOfMode, shownWord, unknownWord, type AiPart, type Ask, type Draft, type Msg, type Role } from "./guided-logic";
import type { ChatProfession } from "./actions";
import { isPostAsk, isSkipAnswer, matchRegion, nextPostAsk, parseExperience, parseName, parsePhone, parseSalaryAnswer, postAnswers, postDraftFromForm, postExtraKey, withProfession, type PostAsk, type PostDraft } from "./post-logic";
import type { DraftImage } from "@/features/listing-image/components/listing-image-draft";
import { WORKER_EXTRA_OPTIONS, parseWorkerAge, parseWorkerExtra, parseWorkerGender, type WorkerExtraKey, type WorkerGender } from "@/features/post/requirements";
import { formatNotes } from "@/features/post/notes";
import { CHANNEL_MOMENT_EVENT } from "./channel-moment";
import { track } from "@/features/analytics/client";

export type { AiPart, Ask, Draft, Msg, Role } from "./guided-logic";

/**
 * Asosiy ekrandagi chat (ega, 2026-11-21, master prompt; 2026-11-22 — ketma-ketlik: "Ish qidiryapman / Ishchi
 * qidiryapman" → kasb → viloyat → "Mavjud e'lonlar / O'zim haqimda e'lon"): foydalanuvchi oddiy so'z bilan yozadi, AI maqsadini o'zi
 * aniqlaydi (ish qidiryaptimi yoki ishchi kerakmi), yetishmagan narsani BITTADAN, muloyim va aniq so'raydi (rol — ikki
 * tugma, kasb — yoziladi, hudud — tugmalardan tanlanadi, yozilmaydi), keyin bazadagi HAQIQIY e'lonlarni shu chatda kartalar
 * bilan ko'rsatadi. Bir marta aytilgani qayta so'ralmaydi: rol — rejimdan yoki shu suhbatdan, hudud — matndan yoki shu
 * qurilmada eslab qolinganidan. Suhbat shu tabda (30 daqiqa) saqlanadi — e'lonni ochib qaytganda joyida turadi.
 */

const STORE = "ib_guided_chat";
/**
 * mehmon "Joylash"ni bosib kirishga ketdi: javoblar serverda (0106, 1 soat, kalit havolada — /chat?post=1&h=…) va shu
 * qurilmada (30 daqiqa, zaxira). Kirgach e'lon O'ZI joylanadi — "Joylash" allaqachon bosilgan (ega, 2026-12-10: "odamlar
 * e'lonini joylasin"; statistika: kirishga ketganlarning ko'pi qaytib "Joylash"ni qayta bosmagan, boshqa brauzerda esa
 * javoblar umuman yo'qolardi).
 */
export const POST_HANDOFF = "ib_chat_post";

const TTL = 30 * 60 * 1000;
const KEEP = 40;

interface Stored {
  at: number;
  /** kimning suhbati (foydalanuvchi id yoki "guest"): hisob almashsa — boshqa odamning suhbati ko'rinmaydi */
  owner: string;
  /** saqlangan paytdagi ilova rejimi (ish izlovchi / ish beruvchi): Profilda rol almashsa — suhbat tiklanmaydi */
  mode?: AppMode | null;
  role: Role | null;
  msgs: Msg[];
  draft: Draft | null;
  awaiting: Ask | PostAsk | null;
  /** chatda yig'ilayotgan e'lon (3-bosqich) */
  post: PostDraft | null;
}

function load(owner: string): Stored | null {
  try {
    const raw = sessionStorage.getItem(STORE);
    if (!raw) return null;
    const s = JSON.parse(raw) as Stored;
    if (!s || typeof s.at !== "number" || Date.now() - s.at > TTL || !Array.isArray(s.msgs)) return null;
    if (s.owner !== owner) {
      sessionStorage.removeItem(STORE);
      return null;
    }
    // tugamagan (kutilayotgan) javoblar tiklanmaydi
    return { ...s, msgs: s.msgs.filter((m) => m.ai?.kind !== "thinking" && m.ai?.kind !== "searching").slice(-KEEP) };
  } catch {
    return null;
  }
}

function save(s: Omit<Stored, "at">) {
  try {
    if (!s.msgs.length) sessionStorage.removeItem(STORE);
    else sessionStorage.setItem(STORE, JSON.stringify({ ...s, msgs: s.msgs.slice(-KEEP), at: Date.now() }));
  } catch {
    // maxfiy rejim yoki to'lgan xotira — suhbat faqat shu ekranda qoladi
  }
}

/** `owner` — kirgan foydalanuvchi id'si yoki "guest" (suhbat faqat o'sha odamga tiklanadi) */
/** izoh savoliga "yo'q" deb yozilsa — izohsiz */
const NO_NOTE = /^(?:yo['‘’`ʻ]?q|izohsiz|izoh\s*yo['‘’`ʻ]?q|kerak\s*emas|kerakmas|йўқ|йук|нет|не\s*надо|no|none|-)[.!]?$/i;

export function useGuidedChat(appMode: AppMode | null, owner: string) {
  const { t } = useT();
  const known = roleOfMode(appMode);
  const [role, setRole] = useState<Role | null>(known);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [awaiting, setAwaiting] = useState<Ask | PostAsk | null>(null);
  /** "Izoh" savolida belgilangan tayyor variantlar (matni) */
  const [notePicks, setNotePicks] = useState<string[]>([]);
  const [post, setPost] = useState<PostDraft | null>(null);
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const seq = useRef(0);
  /** har so'rov raqami: "To'xtatish" yoki yangi so'rovdan keyin kelgan eski javob e'tiborga olinmaydi */
  const runRef = useRef(0);
  /** rejim faqat bir marta yoziladi (mehmon rolni tanlaganda yoki AI aniqlaganda) */
  const modeSaved = useRef(appMode !== null);
  /**
   * shu suhbatda rol tugma bilan tanlandimi: tanlanmagan bo'lsa, "e'lon bermoqchiman" (kimligi aytilmagan) — ikkala variant
   * chiqadi, rejimdan taxmin qilinmaydi (ega, 2026-11-22: "so'ramasin — 2 ta variant chiqsin ekranga")
   */
  const roleChosen = useRef(false);
  const pending = msgs.some((m) => m.ai?.kind === "thinking" || m.ai?.kind === "searching");

  useEffect(() => {
    let s = load(owner);
    // rol almashtirilgan (Profil → "Ish beruvchiga o'tish"): oldingi rolning suhbati (masalan, yarim qolgan ishchi e'loni)
    // tiklanmaydi — aks holda ish beruvchi ekranida "Kasbingiz qanday?" (ishchi savoli) kutib turardi (2026-11-22, CI)
    if (s && appMode && s.mode && s.mode !== appMode) {
      try {
        sessionStorage.removeItem(STORE);
      } catch {
        // xotira yopiq — baribir tiklanmaydi
      }
      s = null;
    }
    if (s) {
      seq.current = Math.max(Date.now(), ...s.msgs.map((m) => m.id));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- tashqi xotiradan bir martalik tiklash
      setMsgs(s.msgs);
      setDraft(s.draft);
      setAwaiting(s.awaiting);
      setPost(s.post ?? null);
      if (s.role) setRole(s.role);
    } else seq.current = Date.now();
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rol faqat ochilganda solishtiriladi (keyin rol suhbat ichida o'zgaradi)
  }, [owner]);

  useEffect(() => {
    if (ready && !pending) save({ owner, mode: appMode, role, msgs, draft, awaiting, post });
  }, [ready, pending, owner, appMode, role, msgs, draft, awaiting, post]);

  useEffect(() => () => void (runRef.current += 1), []);

  /** har yangi qadam (savol, natija, karta, joylash holati) — statistika uchun bir marta; tiklangan suhbat qayta yozilmaydi */
  const stepped = useRef<Set<number> | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (!stepped.current) {
      stepped.current = new Set(msgs.map((m) => m.id));
      return;
    }
    for (const m of msgs) {
      if (!m.ai || stepped.current.has(m.id)) continue;
      const step = chatStepName(m.ai);
      if (!step) continue;
      stepped.current.add(m.id);
      track("chat_step", { step, role: role ?? "none" });
    }
  }, [ready, msgs, role]);

  const errorText = (code: string) => {
    for (const key of [`easy.finder.errors.${code}`, `common.errors.${code}`]) {
      const v = t(key);
      if (v !== key) return v;
    }
    return t("common.errors.generic");
  };

  const id = () => ++seq.current;
  const THINKING: AiPart = { kind: "thinking" };
  /** foydalanuvchi bubble'i (bo'lsa) va yordamchining "o'ylayapman" javobi */
  const push = (you: string | null, mid: number, still = false) =>
    setMsgs((cur) =>
      [...cur, ...(you !== null ? [{ id: id(), you, at: Date.now(), ...(still ? { still } : {}) }] : []), { id: mid, ai: THINKING, at: Date.now(), ...(still ? { still } : {}) }].slice(-KEEP),
    );
  const replace = (mid: number, ai: AiPart) => setMsgs((cur) => cur.map((m) => (m.id === mid ? { ...m, ai } : m)));
  const markAnswered = () =>
    setMsgs((cur) => cur.map((m) => ((m.ai?.kind === "ask" || m.ai?.kind === "post-ask" || m.ai?.kind === "post-preview" || m.ai?.kind === "post") && !m.answered ? { ...m, answered: true } : m)));

  /** mehmon (rejimi yo'q) — aniqlangan rol rejim sifatida yoziladi (e'lon berish, "E'lonlarim" shunga qarab) */
  const persistRole = (r: Role) => {
    if (modeSaved.current) return;
    modeSaved.current = true;
    void chooseMode(r === "workers" ? "employer" : "worker").catch(() => null);
  };

  const search = (d: Draft, r: Role, mid: number) => {
    const run = ++runRef.current;
    replace(mid, { kind: "searching", mode: r });
    const filters = d.formMode === r ? d.filters : NO_FILTERS;
    const category = r === "jobs" && !d.anyProfession ? (d.category ?? null) : null;
    const answers = { profession: d.anyProfession ? "" : d.profession.replace(/\s+/g, " ").trim().slice(0, 120), nodeId: d.nodeId, place: d.place, salary: null, filters, category, query: d.text.slice(0, 500) };
    quickSearch({ mode: r, answers }).then(
      (res) => {
        if (runRef.current !== run) return;
        if (!res.ok) return replace(mid, { kind: "error", message: errorText(res.error) });
        replace(mid, { kind: "results", mode: r, result: res.data, query: d.text, draft: d });
        setDraft(null);
        setAwaiting(null);
      },
      () => runRef.current === run && replace(mid, { kind: "error", message: errorText("network") }),
    );
  };

  /** Yetishmagan narsani so'raydi yoki qidiradi. `mid` — yordamchining shu javob o'rni */
  const proceed = (d: Draft, r: Role | null, mid: number) => {
    const a = nextAsk(d, r);
    if (!a) {
      if (readyStep(d) === "search") return search(d, r!, mid);
      // savol-javob bilan kelindi — "Endi nima qilamiz?" (mavjud e'lonlar yoki e'lon berish)
      setDraft(d);
      setAwaiting(null);
      return replace(mid, { kind: "next", mode: r!, draft: d, label: placeLabel(d) });
    }
    let next: Draft = { ...d, guided: true };
    if (a === "profession") next = { ...next, askedProfession: true };
    setDraft(next);
    setAwaiting(a);
    replace(mid, {
      kind: "ask",
      ask: a,
      mode: r,
      word: a === "profession" ? unknownWord(d) : undefined,
      profession: a === "role" ? d.profession.trim() || undefined : undefined,
      options: a === "place" && r ? placeChoices(d.places, r) : undefined,
    });
  };

  const prepare = (text: string, mode: Role) => quickPrepare({ text, mode });

  /**
   * Yangi so'rov. `place` — bosh sahifadagi qidiruv qatorida tanlangan hudud: matnda hudud aytilmagan bo'lsa — shu hudud
   * (hudud qayta so'ralmaydi; natijalar sarlavhasida ko'rinadi)
   */
  const newQuery = (q: string, place?: QuickOption, fallback?: Role) => {
    const mid = id();
    markAnswered();
    setAwaiting(null);
    setDraft(null);
    setPost(null);
    push(q, mid);
    const run = ++runRef.current;
    prepare(q, role ?? "jobs").then(
      (res) => {
        if (runRef.current !== run) return;
        if (!res.ok) return replace(mid, { kind: "error", message: errorText(res.error) });
        const form = res.data;
        if (form.reply) return replace(mid, { kind: "reply", text: form.reply });
        if (form.post) {
          // kimligi gapda aytilmagan — faqat shu suhbatda tugma bilan tanlangan rol hisobga olinadi; aks holda ikkala variant
          const who = form.post.who ?? (!roleChosen.current ? null : role === "workers" ? "employer" : role === "jobs" ? "worker" : null);
          // ishchi e'loni — shu chatning o'zida, bittadan savol bilan (3-bosqich); mazmun (kasb, joy) darhol hisobga olinadi
          if (who === "worker") return startPost(postTopic(q), mid, run);
          // vakansiya — yordamchi bilan alohida ekran; kimligi noma'lum — bitta savol (tugmalar)
          return replace(mid, { kind: "post", who, query: postTopic(q) });
        }
        // qidiruv qatoridan: maqsad gapda aytilmagan bo'lsa — qator qaysi qidiruvniki bo'lsa, o'sha (rol so'ralmaydi)
        const r = form.intent ?? role ?? fallback ?? null;
        if (form.intent) {
          setRole(form.intent);
          persistRole(form.intent);
        }
        proceed(withPlace(draftFromForm(form), r, place), r, mid);
      },
      () => runRef.current === run && replace(mid, { kind: "error", message: errorText("network") }),
    );
  };

  /** "Qanday ish?" savoliga yozilgan javob: kasb qayta tushuniladi, avvalgi hudud saqlanadi */
  const answerProfession = (q: string, d: Draft) => {
    const mid = id();
    markAnswered();
    setAwaiting(null);
    push(q, mid);
    // "farqi yo'q", "hammasi", "любая" — kasbsiz ("Hamma ishlar" tugmasi bilan bir xil)
    if (isAnyProfession(q)) return proceed({ ...d, profession: "", nodeId: null, category: null, anyProfession: true, askedProfession: true, guided: true }, role, mid);
    const r = role ?? "jobs";
    const run = ++runRef.current;
    prepare(q, r).then(
      (res) => {
        if (runRef.current !== run) return;
        if (!res.ok) return replace(mid, { kind: "error", message: errorText(res.error) });
        const f = res.data;
        // "salom", "rahmat" — qisqa javob, kasb savoli o'z joyida kutadi
        if (f.reply) {
          replace(mid, { kind: "reply", text: f.reply });
          setAwaiting("profession");
          return;
        }
        const merged: Draft = {
          ...d,
          // e'lon berishga o'tilsa — shu javob (kasb) bilan
          text: q,
          profession: f.profession || q,
          nodeId: f.nodeId,
          category: f.category ?? null,
          anyProfession: false,
          ...answerPlace(d, f),
          places: f.places.length ? f.places : d.places,
        };
        // javobda maqsad ham aytilgan bo'lsa ("menga haydovchi kerak") — shunga o'tiladi
        const r2 = f.intent ?? role;
        if (f.intent && f.intent !== role) setRole(f.intent);
        proceed(merged, r2, mid);
      },
      () => runRef.current === run && replace(mid, { kind: "error", message: errorText("network") }),
    );
  };

  // ---------------------------------------------------------------------------------------------------------------
  // Chatda ishchi e'loni: kasb → viloyat → (ism, hisobda bo'lmasa) → telefon → karta va "Joylash"; qolgani — kartada ixtiyoriy
  // ---------------------------------------------------------------------------------------------------------------

  /** Keyingi savol (bittadan) yoki tayyor karta */
  const postNext = (d: PostDraft, mid: number, extra: Partial<Extract<AiPart, { kind: "post-ask" }>> = {}) => {
    setPost(d);
    const a = nextPostAsk(d);
    // yangi e'lonning birinchi qadami (extra.back: undefined) — oldingi suhbatga qaytmaydi
    const prev = "back" in extra ? null : openPostPart(msgs);
    if (!a) return postPreview(d, mid, postBackFor(prev, "preview"));
    setAwaiting(a);
    replace(mid, { kind: "post-ask", ask: a, ...(a === "post_region" ? { options: d.regions } : {}), draft: d, back: postBackFor(prev, a), ...extra });
  };

  /** Shu savol qayta (javob tushunilmadi) */
  const postRetry = (a: PostAsk, mid: number, extra: Partial<Extract<AiPart, { kind: "post-ask" }>> = {}) => {
    setAwaiting(a);
    replace(mid, { kind: "post-ask", ask: a, retry: true, ...(a === "post_region" ? { options: post?.regions ?? [] } : {}), ...(post ? { draft: post } : {}), back: postBackFor(openPostPart(msgs), a), ...extra });
  };

  const postPreview = (d: PostDraft, mid: number, back?: AiPart) => {
    const answers = postAnswers(d);
    setAwaiting(null);
    if (!answers) return replace(mid, { kind: "error", message: errorText("generic") });
    const run = ++runRef.current;
    quickPostPreview(answers).then(
      (res) => {
        if (runRef.current !== run) return;
        if (!res.ok || !res.data) return replace(mid, { kind: "error", message: errorText(res.ok ? "generic" : res.error) });
        replace(mid, { kind: "post-preview", preview: res.data, back });
      },
      () => runRef.current === run && replace(mid, { kind: "error", message: errorText("network") }),
    );
  };

  /** "O'zim haqimda e'lon bermoqchiman": aytilgan mazmun bilan boshlanadi ("men oshpazman" — kasb so'ralmaydi) */
  const startPost = (topic: string, mid: number, run = ++runRef.current) => {
    setDraft(null);
    const fail = () => runRef.current === run && replace(mid, { kind: "error", message: errorText("network") });
    quickPostPrepare({ text: topic }).then(async (res) => {
      if (runRef.current !== run) return;
      if (!res.ok) return replace(mid, { kind: "error", message: errorText(res.error) });
      const u = res.data;
      if (u.kind === "reply") {
        // mazmun tushunilmadi ("…qwerty…") — bo'sh e'lon bilan, kasb so'raladi
        const base = await quickPostPrepare({ text: "" }).catch(() => null);
        if (runRef.current !== run) return;
        if (!base?.ok || base.data.kind === "reply") return fail();
        return postNext(postDraftFromForm(base.data.form), mid, { intro: true, back: undefined, ...(topic ? { word: shownWord(topic, topic) } : {}) });
      }
      const d = postDraftFromForm(u.form);
      if (u.kind === "options") {
        setPost(d);
        setAwaiting("post_which");
        return replace(mid, { kind: "post-ask", ask: "post_which", intro: true, question: u.question, groups: u.groups, draft: d });
      }
      postNext(d, mid, { intro: true, back: undefined });
    }, fail);
  };

  /** Kim uchun noma'lum edi — "O'zim haqimda" tugmasi */
  /** `preset` — server sahifa bilan birga tayyorlagan bo'sh e'lon formasi (/chat?post=new): birinchi savol serverga borilmasdan */
  const beginPost = (topic: string, label: string, preset?: PostForm) => {
    if (pending) return;
    markAnswered();
    const mid = id();
    push(label, mid, !!preset && !topic);
    if (preset && !topic) {
      setDraft(null);
      runRef.current += 1;
      return postNext(postDraftFromForm(preset), mid, { intro: true, back: undefined });
    }
    startPost(topic, mid);
  };

  /** "Qanday ish qilasiz?" — yozilgan kasb tushuniladi (guruh bo'lsa — "aynan qaysi biri?" tugmalari) */
  const answerPostProfession = (q: string, d: PostDraft, mid: number) => {
    const run = ++runRef.current;
    quickPostPrepare({ text: q, answering: true }).then(
      (res) => {
        if (runRef.current !== run) return;
        if (!res.ok) return replace(mid, { kind: "error", message: errorText(res.error) });
        const u = res.data;
        if (u.kind === "options") {
          setPost(d);
          setAwaiting("post_which");
          return replace(mid, { kind: "post-ask", ask: "post_which", question: u.question, groups: u.groups, draft: d, back: postBackFor(openPostPart(msgs), "post_which") });
        }
        if (u.kind === "reply" || !u.form.profession) return postRetry("post_profession", mid, { word: shownWord(q, q) });
        // gapda viloyat ham aytilgan bo'lsa ("Samarqandda oshpazman") — u ham olinadi; "mashinam bor" — kasb savoliga javob
        const place = d.regionId ? {} : { regionId: u.form.regionId, districtId: u.form.districtId };
        postNext({ ...withProfession(d, u.form.profession, q), ...place }, mid);
      },
      () => runRef.current === run && replace(mid, { kind: "error", message: errorText("network") }),
    );
  };

  /** Yozish maydonidan kelgan javob — kutilayotgan savolga */
  const answerPost = (q: string, a: PostAsk, d: PostDraft) => {
    // yangi e'lon niyati ("vakansiya joylamoqchiman") yoki kasbdan keyingi savollarda yangi maqsad ("menga haydovchi kerak") —
    // bu e'lon to'xtaydi, oddiy so'rov. Izoh savolida erkin matn ("tungi smenada ham ishlayman") — izohning o'zi
    const free = a === "post_profession" || a === "post_which" || a === "post_note";
    if (detectPostIntent(q) || (!free && detectIntent(q) && q.split(" ").length >= 3)) return newQuery(q);
    const mid = id();
    markAnswered();
    setAwaiting(null);
    // izoh: belgilangan tayyor variantlar + yozilgani, tartibga keltirilib (ega, 2026-11-22: "chiroyli taxlab");
    // "Siz:" qatorida — e'longa tushadigan bandlarning o'zi. "yo'q", "izohsiz" — izoh emas, o'tkazib yuborish
    if (a === "post_note") {
      const notes = formatNotes(NO_NOTE.test(q) ? "" : q, notePicks);
      setNotePicks([]);
      push(notes.length ? notes.join(", ") : q, mid);
      return postNext({ ...d, notes }, mid);
    }
    push(q, mid);
    if (a === "post_profession" || a === "post_which") return answerPostProfession(q, d, mid);
    if (a === "post_region") {
      const hit = matchRegion(q, d.regions);
      return hit ? postNext({ ...d, regionId: hit.value, districtId: null }, mid) : postRetry("post_region", mid);
    }
    if (a === "post_name") {
      const n = parseName(q);
      return n ? postNext({ ...d, firstName: n.first, lastName: n.last }, mid) : postRetry("post_name", mid);
    }
    if (a === "post_experience") {
      const x = parseExperience(q);
      return x ? postNext({ ...d, experience: x }, mid) : postRetry("post_experience", mid);
    }
    // jinsi, yoshi, maosh — «yo'q», «kerak emas» yozilsa o'tkazib yuboriladi (2026-12-25)
    if ((a === "post_gender" || a === "post_age" || a === "post_salary") && isSkipAnswer(q)) {
      return postNext({ ...d, skipped: [...(d.skipped ?? []), a] }, mid);
    }
    // kutilayotgan maosh: «3 mln», «4 000 000», «kelishiladi»
    if (a === "post_salary") {
      const sal = parseSalaryAnswer(q);
      if (!sal) return postRetry("post_salary", mid);
      return postNext("salary" in sal ? { ...d, salary: sal.salary } : { ...d, salary: null, skipped: [...(d.skipped ?? []), a] }, mid);
    }
    // jinsi ("erkak", "ayolman") va yoshi ("28", "1998") — e'londa birinchi band (ega, 2026-11-24)
    if (a === "post_gender") {
      const g = parseWorkerGender(q);
      return g ? postNext({ ...d, gender: g }, mid) : postRetry("post_gender", mid);
    }
    if (a === "post_age") {
      const n = parseWorkerAge(q);
      return n ? postNext({ ...d, age: n }, mid) : postRetry("post_age", mid);
    }
    // kasbga xos savol ("C", "ha, bor", "velosipedda") — tushunilmasa tugmalar bilan qayta
    const xk = postExtraKey(a);
    if (xk) {
      // tugmalardagi matnlar (joriy tilda) — "maktabda", "o'quv markazi" kabi yozilgan javob ham tanilsin
      const labels = Object.fromEntries(WORKER_EXTRA_OPTIONS[xk].map((o) => [o, xk === "license" ? o : t(`easy.guided.wx.${xk}.${o}`)]));
      const v = parseWorkerExtra(xk, q, labels);
      return v ? postNext({ ...d, extras: { ...d.extras, [xk]: v } }, mid) : postRetry(a, mid);
    }
    const phone = parsePhone(q);
    return phone ? postNext({ ...d, phone }, mid) : postRetry("post_phone", mid);
  };

  /** Tugma bilan javob: "aynan qaysi biri", viloyat, tajriba */
  const pickPost = (patch: Partial<PostDraft>, label: string) => {
    if (pending || !post) return;
    markAnswered();
    const mid = id();
    push(label, mid);
    postNext({ ...post, ...patch }, mid);
  };
  const pickPostChoice = (choice: PostChoice) => {
    if (pending || !post) return;
    markAnswered();
    const mid = id();
    push(choice.name, mid);
    // kasb o'zgardi — shu kasbga xos savollar (birinchi gapda aytilgani olinadi)
    postNext(withProfession(post, choice), mid);
  };
  const pickPostExtra = (key: WorkerExtraKey, value: string, label: string) => pickPost({ extras: { ...post?.extras, [key]: value } }, label);
  const pickPostGender = (g: WorkerGender, label: string) => pickPost({ gender: g }, label);
  /** kutilayotgan maosh tugmasi; null — «Kelishiladi» */
  const pickPostSalary = (salary: number | null, label: string) =>
    pickPost(salary === null ? { salary: null, skipped: [...(post?.skipped ?? []), "post_salary"] } : { salary }, label);
  /** «O'tkazib yuborish» (jinsi, yoshi, maosh) — qayta so'ralmaydi, kartadagi «Qo'shimcha»da qoladi */
  const skipPostAsk = (a: PostAsk, label: string) => pickPost({ skipped: [...(post?.skipped ?? []), a] }, label);
  const pickPostRegion = (opt: QuickOption) => pickPost({ regionId: opt.value, districtId: null }, opt.label);
  const pickPostExperience = (x: PostExperience, label: string) => pickPost({ experience: x }, label);
  /** izoh savolida tayyor variantni belgilash / olib tashlash */
  const toggleNotePick = (label: string) => setNotePicks((p) => (p.includes(label) ? p.filter((x) => x !== label) : [...p, label]));
  /** kartadagi «Qo'shimcha» (ixtiyoriy): shu savol chatda ochiladi, javobdan keyin yana tayyor karta (2026-12-16) */
  const askPostMore = (a: PostAsk, label: string) => {
    if (pending || !post) return;
    markAnswered();
    const mid = id();
    push(label, mid);
    setNotePicks([]);
    setAwaiting(a);
    replace(mid, { kind: "post-ask", ask: a, draft: post, back: postBackFor(openPostPart(msgs), a) });
  };
  /** e'lon rasmi — yig'ilayotgan e'lonning o'zida (kartalar orasida saqlanadi) */
  const setPostImage = (image: DraftImage | null) => setPost((p) => (p ? { ...p, image, imageTouched: true } : p));
  const markPostImageAuto = () => setPost((p) => (p ? { ...p, imageTouched: true } : p));
  /** "Davom etish" — belgilanganlar bilan */
  const pickPostNotes = () => {
    const notes = formatNotes("", notePicks);
    if (!notes.length) return;
    setNotePicks([]);
    pickPost({ notes }, notes.join(", "));
  };
  /** "Izohsiz" */
  const skipPostNotes = (label: string) => {
    setNotePicks([]);
    pickPost({ notes: [] }, label);
  };

  /** «Orqaga» (ega, 2026-12-28): oldingi savol o'sha paytdagi e'lon bilan qayta ochiladi (keyingi javoblar bekor) yoki karta */
  const postBack = postBackTarget(msgs);
  const backPost = (label: string) => {
    if (pending || !postBack) return;
    markAnswered();
    setNotePicks([]);
    const mid = id();
    push(label, mid);
    runRef.current += 1;
    if (postBack.kind === "post-preview") {
      if (post) postPreview(post, mid, postBack.back);
      return;
    }
    setPost(postBack.draft!);
    setAwaiting(postBack.ask);
    replace(mid, { ...postBack, intro: false, retry: false, word: undefined });
  };

  /** mehmon kirishga ketyapti (javoblar saqlanmoqda) — ikkinchi bosish e'tiborga olinmaydi */
  const leaving = useRef(false);

  /** mehmon: javoblar serverda va shu qurilmada saqlanadi → kirish sahifasi → kirgach shu yerga qaytib, e'lon o'zi joylanadi */
  const guestToLogin = (answers: PostAnswers) => {
    if (leaving.current) return;
    leaving.current = true;
    try {
      localStorage.setItem(POST_HANDOFF, JSON.stringify({ at: Date.now(), answers }));
    } catch {
      // xotira yopiq — server nusxasi yetarli
    }
    const go = (token: string | null) => {
      const next = token ? `/chat?post=1&h=${token}` : "/chat?post=1";
      router.push(`/auth?${new URLSearchParams({ next, phone: answers.phone }).toString()}`);
      window.setTimeout(() => void (leaving.current = false), 3000);
    };
    stashGuestPost(answers).then(
      (r) => go(r.ok ? r.data.token : null),
      () => go(null),
    );
  };

  /**
   * Joylash (kirgan): "Joylanmoqda…" → haqiqiy natija. `card` — kirib qaytgan mehmon: xato bo'lsa karta yana ochiladi
   * ("Joylash"ni o'zi bosadi). Joylangach — kanal oynasi uchun signal.
   */
  const runPublish = (answers: PostAnswers, card?: PostPreview, guest = false) => {
    const mid = id();
    const publishing: AiPart = { kind: "thinking", text: t("easy.guided.post_publishing") };
    setMsgs((cur) => [...cur, { id: mid, ai: publishing, at: Date.now() }].slice(-KEEP));
    const run = ++runRef.current;
    const fail = (message: string) => {
      if (!card) return replace(mid, { kind: "error", message });
      setMsgs((cur) => [...cur.map((m) => (m.id === mid ? { ...m, ai: { kind: "error", message } as AiPart } : m)), { id: id(), ai: { kind: "post-preview", preview: card } as AiPart, at: Date.now() }].slice(-KEEP));
    };
    (guest ? quickPostPublishGuest : quickPostPublish)(answers).then(
      (res) => {
        if (runRef.current !== run) return;
        // mehmon deb o'ylagandik, lekin shu orada kirgan (boshqa oynada) — odatdagi joylash
        if (guest && !res.ok && res.error === "already_authenticated") {
          setMsgs((cur) => cur.filter((m) => m.id !== mid));
          return runPublish(answers, card);
        }
        if (!res.ok || !res.data) {
          // e'londagi raqam tekshiruvdan o'tmadi — raqam qayta so'raladi
          if (!res.ok && res.error === "phone_required" && post) return postRetry("post_phone", mid);
          return fail(errorText(res.ok ? "generic" : res.error));
        }
        setPost(null);
        replace(mid, { kind: "post-done", outcome: res.data });
        router.refresh();
        if (res.data.info.state === "listed") window.setTimeout(() => window.dispatchEvent(new Event(CHANNEL_MOMENT_EVENT)), 2500);
      },
      () => runRef.current === run && fail(errorText("network")),
    );
  };

  /** "Joylash": mehmon — bir marta kirib qaytadi (javoblar saqlanadi, kirgach o'zi joylanadi); kirgan — joylanadi va tekshiriladi */
  const publishPost = (answers: PostAnswers, loggedIn: boolean) => {
    if (pending) return;
    markAnswered();
    // ega (2026-12-25): «kirmasdan joylay versin» — mehmon e'loni mehmon hisobi nomidan joylanadi (kirsa — o'z hisobiga o'tadi)
    if (!loggedIn) track("post_guest", { entity: "chat", to: "guest" });
    runPublish(answers, undefined, !loggedIn);
  };

  /** «Hisobingiz bormi? Kirib joylang» — avvalgidek: javoblar saqlanadi, kirgach e'lon o'zi joylanadi */
  const loginPost = (answers: PostAnswers) => {
    if (pending) return;
    track("post_guest", { entity: "chat", to: "login" });
    guestToLogin(answers);
  };

  /** «Telegram bot orqali joylash» — e'lon botga havola bilan o'tadi (xato bo'lsa — matni) */
  const botPost = async (answers: PostAnswers): Promise<{ url: string } | { error: string }> => {
    const res = await quickPostBotLink(answers).catch(() => null);
    if (res?.ok && res.data) return res.data;
    return { error: errorText(res && !res.ok ? res.error : "network") };
  };

  /**
   * Mehmon kirib qaytdi (/chat?post=1&h=…): javoblar serverdan (boshqa brauzerda ochilgan bo'lsa ham), bo'lmasa shu
   * qurilmadan. Karta ko'rsatiladi va e'lon darhol joylanadi — "Joylash"ni kirishdan oldin bosgan.
   */
  const resumePost = (token: string | null = null) => {
    const local = (): PostAnswers | null => {
      try {
        const raw = localStorage.getItem(POST_HANDOFF);
        localStorage.removeItem(POST_HANDOFF);
        const v = raw ? (JSON.parse(raw) as { at?: number; answers?: PostAnswers }) : null;
        return v?.answers && typeof v.at === "number" && Date.now() - v.at < TTL ? v.answers : null;
      } catch {
        return null;
      }
    };
    const mid = id();
    setMsgs((cur) => [...cur, { id: mid, ai: THINKING, at: Date.now() }].slice(-KEEP));
    const run = ++runRef.current;
    const answersP: Promise<PostAnswers | null> = token
      ? claimGuestPost(token).then(
          (r) => {
            const saved = local();
            return r.ok ? r.data : saved;
          },
          () => local(),
        )
      : Promise.resolve(local());
    void answersP.then((answers) => {
      if (runRef.current !== run) return;
      if (!answers) return setMsgs((cur) => cur.filter((m) => m.id !== mid));
      quickPostPreview(answers).then(
        (res) => {
          if (runRef.current !== run) return;
          if (!res.ok || !res.data) return replace(mid, { kind: "error", message: errorText(res.ok ? "generic" : res.error) });
          const preview = res.data;
          if (!preview.loggedIn) return replace(mid, { kind: "post-preview", preview });
          setMsgs((cur) => cur.map((m) => (m.id === mid ? { ...m, ai: { kind: "post-preview", preview } as AiPart, answered: true } : m)));
          runPublish(preview.answers, preview);
        },
        () => runRef.current === run && replace(mid, { kind: "error", message: errorText("network") }),
      );
    });
  };

  /** Yozish maydonidan */
  const ask = (text: string) => {
    const q = text.replace(/\s+/g, " ").trim().slice(0, MESSAGE_MAX_CHARS);
    if (!q || pending) return false;
    // «Qaysi viloyatda?» — viloyat nomi yozildi ("Samarqand", "samar"): tugmadagidek tanlanadi. Ro'yxat ostidagi alohida
    // qidiruv maydoni olib tashlandi (ega, 2026-12-13: "2 ta qidiruv — tepadagini olib tashla"). Tanilmasa — yangi so'rov
    // ("Toshkentda oshpaz" kabi to'liq gap ham shunday tushuniladi)
    const placeHit = awaiting === "place" && draft && role ? matchRegion(q, draft.places) : null;
    if (awaiting === "profession" && draft) answerProfession(q, draft);
    else if (placeHit) pickPlace(placeHit);
    else if (isPostAsk(awaiting) && post) answerPost(q, awaiting, post);
    else newQuery(q);
    return true;
  };

  /**
   * Bosh sahifadagi qidiruv qatori (ega, 2026-11-23 — C varianti): kasb matni + ro'yxatdan hudud. Matn AI/lug'at bilan
   * tushuniladi (yozish maydoni bilan bir xil); matnda hudud aytilgan bo'lsa ("Samarqandda oshpaz") — o'shanisi. Matn bo'sh —
   * ketma-ketlik shu hudud bilan boshlanadi (kasb so'raladi). Tanlangan viloyat shu qurilmada eslab qolinadi.
   */
  const find = (text: string, place: QuickOption) => {
    const q = text.replace(/\s+/g, " ").trim().slice(0, MESSAGE_MAX_CHARS);
    if (pending) return false;
    if (place.value !== "all" && place.value !== "remote") void rememberPlace({ region: place.value, district: "all" }).catch(() => null);
    const r = role ?? "jobs";
    if (!q) start(r, t(r === "jobs" ? "easy.guided.start_jobs" : "easy.guided.start_workers"), place);
    else newQuery(q, place, r);
    return true;
  };

  /**
   * Bosh sahifadagi "E'lon berish". Rol tanlangan bo'lsa (ega, 2026-11-25: "qaysi rolni tanlagan bo'lsa shunaqa oyna
   * chiqsin") — so'ralmaydi: ish izlovchi — "O'zim haqimda" shu chatda, ish beruvchi — vakansiya yordamchisi (alohida ekran).
   * Rol tanlanmagan (mehmon) — ikkala variant.
   */
  const offerPost = (label: string) => {
    if (pending) return;
    if (appMode === "worker") return beginPost("", label);
    if (appMode === "employer") return router.push("/post/vacancy?ai=1");
    markAnswered();
    setAwaiting(null);
    setDraft(null);
    setPost(null);
    const offer: Msg[] = [
      { id: id(), you: label, at: Date.now() },
      { id: id(), ai: { kind: "post", who: null, query: "" }, at: Date.now() },
    ];
    setMsgs((cur) => [...cur, ...offer].slice(-KEEP));
  };

  /** hudud nomi (qisqa yozuv uchun): tanlangan viloyat yoki "Butun O'zbekiston" */
  const placeLabel = (d: Draft) => d.places.find((p) => p.value === d.place)?.label ?? t("easy.location.whole_country");

  /** rol tugma bilan tanlandi: rejim ham shunga o'tadi (rang, "E'lonlarim" va boshqalar shunga qarab) */
  const commitRole = (r: Role) => {
    roleChosen.current = true;
    setRole(r);
    const m = r === "workers" ? "employer" : "worker";
    if (appMode === m) return;
    modeSaved.current = true;
    // cookie o'zgargani uchun server amali sahifani o'zi qayta chizadi (Next: cookie → revalidate) — alohida router.refresh()
    // ikkinchi marta butun sahifani serverdan so'rardi (2026-12-01: "har bosishda sekin")
    void chooseMode(m).catch(() => null);
  };

  /** "Men ish qidiryapman" / "Menga ishchi kerak" (savolga javob) */
  const pickRole = (r: Role, label: string) => {
    if (pending || !draft) return;
    markAnswered();
    commitRole(r);
    const mid = id();
    push(label, mid);
    proceed(draft, r, mid);
  };

  /**
   * Bo'sh ekrandagi ikki katta tugma — "Ish qidiryapman" / "Ishchi qidiryapman": ketma-ketlik boshlanadi (kasb → viloyat →
   * "Endi nima qilamiz?")
   */
  /**
   * `preset` — server sahifa bilan birga tayyorlagan bo'sh forma (/chat?start=…): serverga qayta borilmaydi, birinchi savol
   * darhol (va server oldindan chizgan ko'rinish animatsiyasiz almashadi). Tezlik, 2026-12-12: avval tugma bosilgach yoki sahifa
   * ochilgach 2 ta ketma-ket so'rov (tushunish + kasblar) kutilardi.
   */
  const start = (r: Role, label: string, place?: QuickOption, preset?: QuickForm) => {
    if (pending) return;
    markAnswered();
    commitRole(r);
    setPost(null);
    const mid = id();
    push(label, mid, !!preset);
    if (preset) return proceed(withPlace({ ...draftFromForm(preset), guided: true }, r, place), r, mid);
    const run = ++runRef.current;
    prepare("", r).then(
      (res) => {
        if (runRef.current !== run) return;
        if (!res.ok) return replace(mid, { kind: "error", message: errorText(res.error) });
        proceed(withPlace({ ...draftFromForm(res.data), guided: true }, r, place), r, mid);
      },
      () => runRef.current === run && replace(mid, { kind: "error", message: errorText("network") }),
    );
  };

  /** Kasb tugmadan yoki qidiruvdan tanlandi (yozilmadi) */
  const pickProfession = (p: ChatProfession) => {
    if (pending || !draft) return;
    markAnswered();
    setAwaiting(null);
    const mid = id();
    push(p.name, mid);
    proceed({ ...draft, profession: p.name, nodeId: p.id, category: null, anyProfession: false, askedProfession: true, guided: true }, role, mid);
  };

  /** "Hamma ishlar" / "Hamma ishchilar" — kasbsiz qidiruv (ega, 2026-11-22: "«ish kerak», «работа» deb yozsa ham natija") */
  const pickAnyProfession = (label: string) => {
    if (pending || !draft) return;
    markAnswered();
    setAwaiting(null);
    const mid = id();
    push(label, mid);
    proceed({ ...draft, profession: "", nodeId: null, category: null, anyProfession: true, askedProfession: true, guided: true }, role, mid);
  };

  /**
   * Hech narsa topilmadi → "Hozir e'lonlari bor kasblar" tugmasi: shu kasb butun O'zbekiston bo'yicha (sanalgan e'lonlar —
   * butun mamlakat bo'yicha, shuning uchun natija albatta chiqadi)
   */
  const searchSuggested = (p: { id: string; name: string }, d: Draft, r: Role) => {
    if (pending) return;
    markAnswered();
    const mid = id();
    push(p.name, mid);
    search({ ...d, text: p.name, profession: p.name, nodeId: p.id, category: null, anyProfession: false, place: "all", placeKnown: true, see: true }, r, mid);
  };

  /** "Endi nima qilamiz?": mavjud e'lonlar (qidiruv) yoki o'zi haqida e'lon (shu chatda, kasb va viloyat bilan boshlanadi) */
  const chooseNext = (choice: "see" | "post", d: Draft, r: Role, label: string) => {
    if (pending) return;
    markAnswered();
    const mid = id();
    push(label, mid);
    if (choice === "see") return search({ ...d, see: true }, r, mid);
    const region = regionSlugOf(d.place) ? placeLabel(d) : "";
    startPost([d.profession.trim(), region].filter(Boolean).join(", "), mid);
  };

  /** Hudud tugmasi: tanlov shu qurilmada eslab qolinadi (keyingi safar so'ralmaydi) */
  const pickPlace = (opt: QuickOption) => {
    if (pending || !draft || !role) return;
    markAnswered();
    const d = { ...draft, place: opt.value, placeKnown: true };
    if (opt.value !== "all" && opt.value !== "remote") void rememberPlace({ region: opt.value, district: "all" }).catch(() => null);
    const mid = id();
    push(opt.label, mid);
    proceed(d, role, mid);
  };

  /** Topilmadi → "Boshqa viloyatda qidirish": o'sha so'rov, hudud qayta so'raladi */
  const otherPlace = (d: Draft, r: Role) => {
    if (pending) return;
    markAnswered();
    const mid = id();
    push(null, mid);
    proceed({ ...d, placeKnown: false }, r, mid);
  };

  const stop = () => {
    runRef.current += 1;
    setMsgs((cur) => cur.map((m) => (m.ai?.kind === "thinking" || m.ai?.kind === "searching" ? { ...m, ai: { kind: "reply", text: t("easy.finder.stopped") } } : m)));
  };

  const clear = () => {
    if (pending) return;
    setMsgs([]);
    setDraft(null);
    setAwaiting(null);
    setPost(null);
  };

  return {
    msgs,
    pending,
    ready,
    role,
    awaiting,
    ask,
    find,
    offerPost,
    stop,
    clear,
    pickRole,
    start,
    pickProfession,
    pickAnyProfession,
    searchSuggested,
    chooseNext,
    pickPlace,
    otherPlace,
    beginPost,
    pickPostChoice,
    notePicks,
    toggleNotePick,
    pickPostNotes,
    skipPostNotes,
    pickPostRegion,
    pickPostExperience,
    pickPostExtra,
    pickPostGender,
    pickPostSalary,
    skipPostAsk,
    askPostMore,
    backPost,
    canBackPost: !!postBack && !pending,
    setPostImage,
    markPostImageAuto,
    publishPost,
    loginPost,
    botPost,
    resumePost,
    /** yig'ilayotgan ishchi e'loni (kartadagi «Qo'shimcha» uchun) */
    postDraft: post,
    mode: role ?? "jobs",
  };
}

export type GuidedChat = ReturnType<typeof useGuidedChat>;
