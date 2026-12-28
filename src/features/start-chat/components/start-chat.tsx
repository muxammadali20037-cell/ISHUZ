"use client";

import { GovChatList, GovMoreBanner } from "@/features/gov-vacancies/components/gov-card";
import { GOV_SOURCE_HOSTS } from "@/features/gov-vacancies/format";
import { createContext, lazy, Suspense, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowRight, BellRing, BriefcaseBusiness, Check, ChevronDown, ClipboardList, List, Loader2, MapPin, Mic, PenLine, Phone, Plus, RotateCcw, UsersRound, Wrench } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { formatMoneyInput } from "@/features/post/money";
import { TelegramLinks } from "@/components/shared/telegram-links";
import { GuestPublishExtras } from "@/features/post/components/guest-publish-extras";
import { GuestManageHint } from "@/features/post/components/guest-manage-hint";
import { AiPromptBox } from "@/features/find/components/ai-prompt-box";
import { WORKER_NOTE_PRESETS } from "@/features/post/notes";
import { VacancyDescription } from "@/features/jobs/components/vacancy-description";
import { POST_EXPERIENCES } from "@/features/find/quick-post-types";
import { formatPhone } from "@/lib/format/core";
import type { AppMode } from "@/features/mode/mode";
import { vacancyHref } from "../links";
import { CardList } from "./card-list";
import { useGuidedChat, type AiPart, type GuidedChat, type Msg, type Role } from "../guided";
import { alertLoginHref, type Draft } from "../guided-logic";
import { track } from "@/features/analytics/client";
import { ChoicePicker, NextOption, PlaceIcon } from "./chat-pickers";
import { chatProfessionsWithListings, type ChatProfessionCount } from "../actions";
import type { QuickForm } from "@/features/find/quick-types";
import type { PostForm } from "@/features/find/quick-post-types";
import { nextPostAsk, postDraftFromForm } from "../post-logic";
import type { HomeActions } from "./home-start";
import type { HomeData } from "../home";
import { WORKER_EXTRA_OPTIONS } from "@/features/post/requirements";
import { optionalPostAsks, postExtraKey, type PostAsk as PostAskName } from "../post-logic";
import { MASTERS_ENABLED } from "@/features/masters/flags";
import { understandMasterQuery } from "@/features/masters/understand";

/** "Xizmat taklif qilish uchun" — yozganidan xizmat turi (printer → kompyuter va orgtexnika) topilsa, oldindan tanlangan */
function serviceHref(query: string | null | undefined): string {
  const k = query ? understandMasterQuery(query).category : null;
  return k ? `/ustalar/elon?k=${encodeURIComponent(k)}` : "/ustalar/elon";
}


/** Chatda birinchi ko'rinadigan kartalar soni (qolgani "Yana N tasini ko'rsatish" bilan) */
const FIRST = 3;
/** natijada avval nechta e'lon (ega, 2026-12-12: "4 tami 2 tami mavjud e'lonni chiqarib, tagiga «Barchasini ko'rish»"): 2 ta — kartalar baland, «Barchasini ko'rish» va «E'lon berish» ham bir ekranda ko'rinsin */
const PREVIEW = 2;

/*
 * Faqat e'lon joylash oxirida kerak bo'ladigan qismlar — kerak paytda yuklanadi (2026-12-04, ega: "Qidiruv bo'limini
 * yengillashtir"): AI rasm (Radix belgi katakchalari, shikoyat tugmasi) va to'lov paneli Qidiruvni har ochishda baholanardi.
 * Joylash savollari boshlanganda oldindan yuklanadi (preloadPostParts) — oxirgi qadamda kutish yo'q.
 */
const loadImageDraft = () => import("@/features/listing-image/components/listing-image-draft");
const loadCheckout = () => import("@/features/billing/components/checkout-panel");
const ListingImageDraft = lazy(() => loadImageDraft().then((m) => ({ default: m.ListingImageDraft })));
const CheckoutPanel = lazy(() => loadCheckout().then((m) => ({ default: m.CheckoutPanel })));
let postPartsPreloaded = false;
function preloadPostParts() {
  if (postPartsPreloaded) return;
  postPartsPreloaded = true;
  void loadImageDraft().catch(() => {});
  void loadCheckout().catch(() => {});
}

/**
 * Asosiy ekran — chat. Bo'sh holatda — bosh ekran (ega, 2026-11-23, C varianti; home-start.tsx): sarlavha, qidiruv qatori
 * (kasb + hudud), uchta tugma (Ish qidiryapman / Ishchi qidiryapman / sariq E'lon berish), tezkor bo'limlar va eng yangi
 * e'lonlar. Bosh ekran ma'lumoti bo'lmasa (xato) — avvalgi ekran (2026-11-22): tepada qisqa video-tushuntirish,
 * «Ish yoki ishchini oson toping» va ikki katta tugma — «Ish qidiryapman» / «Ishchi qidiryapman»; keyin
 * ketma-ket: kasb (3 ta + hammasi + qidiruv) → viloyat → «Endi nima qilamiz?». Yozish ham ishlaydi: yozilgach —
 * AI maqsadni o'zi aniqlaydi, yetishmaganini bittadan muloyim so'raydi (hudud — tugmalar), natijalar shu chatda kartalar
 * bilan. Mehmon ham, kirgan foydalanuvchi ham — bir xil ekran. Telegram kanal — kirgandan keyin chiqadigan oynada
 * (ChannelPrompt), bu yerda emas.
 */
export function StartChat({
  mode,
  owner,
  initialQuery = "",
  post = null,
  imageEnabled = false,
  home = null,
  initialRegion = null,
  initialStart = null,
  fromHome = false,
  handoff = null,
  startPreset = null,
  postPreset = null,
}: {
  mode: AppMode | null;
  /** foydalanuvchi id yoki "guest" — suhbat shu odamniki */
  owner: string;
  /** ?q=… — sekin telefonda skriptlar yuklanmasdan yuborilgan matn: yuklangach o'zi yuboriladi */
  initialQuery?: string;
  /**
   * ?post=1 — mehmon e'lonni joylash uchun kirib qaytdi: o'sha e'lon kartasi qaytadi va o'zi joylanadi;
   * ?post=new — "E'lonlarim"dagi "+ E'lon joylash": e'lon savollari darhol boshlanadi
   */
  post?: "resume" | "new" | "offer" | null;
  /** AI e'lon rasmi sozlangan (OpenAI kaliti) — e'lon kartasida joylashdan oldin "Rasm yaratish" */
  imageEnabled?: boolean;
  /** bosh ekran (qidiruv qatori, hududlar, eng yangi e'lonlar) — bo'lmasa avvalgi ikki tugmali ekran */
  home?: HomeData | null;
  /** ?region=… — qidiruv qatoridan (bosh sahifadan yoki skriptlarsiz) yuborilgan hudud */
  initialRegion?: string | null;
  /** ?start=jobs|workers — bosh sahifadagi "Ish qidiryapman" / "Ishchi qidiryapman" */
  initialStart?: "jobs" | "workers" | null;
  /** ?from=home — bosh sahifadan kelindi: suhbat yangidan boshlanadi (avvalgisi tozalanadi) */
  fromHome?: boolean;
  /** ?h=… (post=1 bilan) — mehmonning kirishdan oldingi e'loni serverda (0106): boshqa brauzerda ham qaytadi */
  handoff?: string | null;
  /**
   * ?start=… — server oldindan tayyorlagan birinchi qadam (bo'sh forma): sahifa ochilishi bilan savol ko'rinadi (skriptlar
   * yuklanguncha ham), keyin serverga so'rovsiz davom etadi (tezlik, 2026-12-12)
   */
  startPreset?: { form: QuickForm } | null;
  /** ?post=new — xuddi shunday: bo'sh e'lon formasi (birinchi savol — sahifa bilan birga) */
  postPreset?: { form: PostForm } | null;
}) {
  const { t } = useT();
  const chat = useGuidedChat(mode, owner);
  const sent = useRef(false);
  // manzildagi amal (?q=, ?start=, ?post=) ishga tushdi — shundan keyin bo'sh suhbat salom bilan ko'rinadi, yuklanish belgisi
  // emas: aks holda «Yangi suhbat» bosilsa (yoki qaytarilgan e'lon topilmasa) ekran aylanib qolardi (2026-12-13)
  const [launched, setLaunched] = useState(false);
  useEffect(() => {
    if (!chat.ready || sent.current || (!initialQuery && !initialStart && post !== "offer")) return;
    sent.current = true;
    setLaunched(true);
    // manzildan q olib tashlanadi — sahifa yangilansa savol qayta yuborilmaydi
    window.history.replaceState(null, "", window.location.pathname);
    // bosh sahifadan — yangi suhbat (avvalgi suhbat o'rniga)
    if (fromHome) chat.clear();
    const place = initialRegion ? home?.places.find((p) => p.value === initialRegion) : undefined;
    if (post === "offer") chat.offerPost(t("easy.guided.home.post"));
    else if (initialStart) chat.start(initialStart, t(initialStart === "jobs" ? "easy.guided.start_jobs" : "easy.guided.start_workers"), place, startPreset?.form);
    else if (place) chat.find(initialQuery, place);
    else chat.ask(initialQuery);
  }, [chat, initialQuery, initialRegion, initialStart, fromHome, post, home, t, startPreset]);
  const posted = useRef(false);
  useEffect(() => {
    if (!chat.ready || posted.current || (post !== "resume" && post !== "new")) return;
    posted.current = true;
    setLaunched(true);
    window.history.replaceState(null, "", window.location.pathname);
    if (post === "resume") chat.resumePost(handoff);
    else chat.beginPost("", t("easy.guided.post_new_you"), postPreset?.form);
  }, [chat, post, handoff, t, postPreset]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const who = mode === "employer" ? "employer" : mode === "worker" ? "worker" : "guest";
  // ko'rsatma — har savolga mos (ega, 2026-11-22: "telefon so'raganda «Masalan: men oshpazman» nima bu — har so'rovda o'zgarsin")
  const placeholder = chat.awaiting ? t(`easy.guided.placeholder_${chat.awaiting}`) : t(`easy.guided.placeholder_${who}`);
  // skriptlarsiz yuborilgan matn — chatga (/chat; "/" — bosh sahifa, suhbat u yerda emas)
  const action = "/chat";
  const empty = !chat.msgs.length;
  // manzil bilan kelgan amal (bosh sahifadan qidiruv/tugma, ?q=, ?post=) bajarilguncha — bosh ekran bir lahza ham ko'rinmasin
  const booting = !launched && empty && !!(initialQuery || initialStart || post);
  // ?start=… — skriptlar yuklanguncha ham birinchi qadam (siz: «Ish qidiryapman», savol va kasblar ro'yxati) serverda chiziladi;
  // tayyor bo'lgach xuddi shu ko'rinishdagi haqiqiy suhbat animatsiyasiz o'rnini egallaydi (LCP: 4.4 s → sahifa bilan birga)
  // oldindan chizilgan xabarlar vaqti: soat ham chiqsin — haqiqiy xabar bilan o'lchami bir xil (aks holda LCP keyin qayta yoziladi)
  const [bootAt] = useState(() => Date.now());
  const preview: Msg[] | null = (() => {
    if (!booting || initialQuery) return null;
    if (initialStart && startPreset && !post)
      return [
        { id: -2, you: t(initialStart === "jobs" ? "easy.guided.start_jobs" : "easy.guided.start_workers"), still: true, at: bootAt },
        { id: -1, ai: { kind: "ask", ask: "profession", mode: initialStart }, still: true, at: bootAt },
      ];
    // ?post=new — e'lonning birinchi savoli (odatda «Kasbingiz qanday?» va kasblar)
    if (post === "new" && postPreset) {
      const d = postDraftFromForm(postPreset.form);
      const a = nextPostAsk(d);
      if (!a) return null;
      return [
        { id: -2, you: t("easy.guided.post_new_you"), still: true, at: bootAt },
        { id: -1, ai: { kind: "post-ask", ask: a, intro: true, ...(a === "post_region" ? { options: d.regions } : {}) }, still: true, at: bootAt },
      ];
    }
    return null;
  })();
  const act: HomeActions = {
    pending: chat.pending,
    find: (q, place) => chat.find(q, place),
    start: (role) => chat.start(role, t(role === "jobs" ? "easy.guided.start_jobs" : "easy.guided.start_workers")),
    // rol tanlangan — kimligi so'ralmaydi (guided.ts offerPost): ish izlovchi — shu chatda, ish beruvchi — vakansiya yordamchisi
    post: () => chat.offerPost(t("easy.guided.home.post")),
  };

  return (
    <ImageEnabled.Provider value={imageEnabled}>
      {/* suhbat — o'qish uchun tor ustunda (bo'sh holatda ham: salom va tanlovlar, pastda yozish maydoni) */}
      <div
        className="container-narrow flex min-h-[calc(100dvh-var(--tabbar-height)-4rem)] flex-col"
        data-start-chat
        data-chat-mode={mode ?? "guest"}
      >
        {/*
          tepada doim (ega, 2026-12-19: «qidiruv tepasida barcha bo'sh ish o'rinlari va e'lon joylash tursin»): chapda — hamma
          e'lonlar ro'yxati (ish beruvchida — hamma ishchilar), o'ng burchakda — «E'lon joylash» (ikkala rolda)
        */}
        <ChatTopBar mode={mode} pending={chat.pending} onPost={() => chat.offerPost(t("easy.guided.home.post"))} />
        {preview || (!booting && !empty) ? (
          // suhbat; ?start=… / ?post=new da skriptlar yuklanguncha — server oldindan chizgan birinchi qadam (preview). Ikkalasi
          // bitta joyda va bir xil kalitlar bilan: tayyor bo'lgach DOM qayta yaratilmaydi (ekranda hech narsa sakramaydi)
          <div className="chat-soft-bg flex-1 py-6" data-chat-preview={preview ? "" : undefined}>
            {/* suhbat paytida sarlavha ko'rinmaydi (joy suhbatga), lekin sahifaning nomi sifatida qoladi */}
            <h1 className="sr-only">
              {t(home ? (mode === "employer" ? "easy.guided.home.need_title_workers" : "easy.guided.home.need_title_jobs") : "easy.guided.hello")}
            </h1>
            <Thread chat={preview ? { ...chat, msgs: preview, pending: false } : chat} />
          </div>
        ) : booting ? (
          <div className="flex flex-1 items-center justify-center py-16" role="status" aria-live="polite" data-chat-booting>
            <Loader2 className="size-7 animate-spin text-muted-foreground" aria-hidden />
            <span className="sr-only">{t("common.labels.loading")}</span>
          </div>
        ) : (
          <Welcome act={act} mode={mode} />
        )}

        {/* yozish maydoni pastda yopishgan; klaviatura ochilganda pastki menyu yashiriladi (globals.css: .chat-composer) */}
        {/* bo'sh suhbatda ham (ega, 2026-12-13: ChatGPT kabi — salom tepada, yozish joyi doim pastda) */}
        <div className="chat-composer sticky z-10 -mx-1 bg-background px-1 pb-2 pt-2" data-tour="composer">
          <AiPromptBox chat={chat} id="start-chat-text" inputRef={inputRef} note={false} placeholder={placeholder} action={action} ready={!booting} inputMode={chat.awaiting === "post_phone" ? "tel" : chat.awaiting === "post_age" ? "numeric" : undefined} />
        </div>
      </div>
    </ImageEnabled.Provider>
  );
}

/**
 * Kasb savoli ostidagi ko'rsatma (ega, 2026-12-19: ro'yxat o'rniga — «faqat yozib, golos bilan»): pastdagi maydonga
 * yozish yoki mikrofonni bosib aytish. Bosilsa — maydonga o'tadi (klaviatura ochiladi)
 */
function TypeOrSay() {
  const { t } = useT();
  return (
    <button
      type="button"
      onClick={() => {
        const el = document.getElementById("start-chat-text");
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
        (el as HTMLTextAreaElement | null)?.focus({ preventScroll: true });
      }}
      className="press mt-2 flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 border-dashed border-primary/40 bg-card px-4 py-2 text-left"
      data-guided-type-or-say
    >
      <span className="grid size-7 shrink-0 place-items-center text-primary-ink" aria-hidden>
        <Mic className="size-5" />
      </span>
      <span className="min-w-0 flex-1 text-base font-semibold leading-snug">{t("easy.guided.type_or_say")}</span>
      <ArrowDown className="size-5 shrink-0 text-primary-ink" aria-hidden />
    </button>
  );
}

/** e'lon berish tugmasi — sariq (bosh sahifadagi katta tugma bilan bir xil), ikkala rolda */
const POST_CLS = "bg-highlight font-extrabold text-highlight-foreground hover:bg-highlight-hover";

/**
 * «Qidiruv» tepasidagi qator: hamma e'lonlar ro'yxati va sariq «E'lon berish» (ish beruvchida — «Vakansiya joylash»; bosh
 * sahifadagi katta tugma bilan bir xil rang va nom). Ega (2026-12-19): «pastga tushsa ham tepada tursin» — yuqori panel ostida
 * yopishib turadi (--app-top), orqasi to'liq (suhbat ostidan o'tadi). Ikki teng ustun: uzun nom ikki qatorga o'tadi, kesilmaydi.
 */
function ChatTopBar({ mode, pending, onPost }: { mode: AppMode | null; pending: boolean; onPost: () => void }) {
  const { t } = useT();
  const workers = mode === "employer";
  return (
    <div className="sticky top-(--app-top) z-20 -mx-4 border-b border-border/70 bg-background px-4 py-2 sm:-mx-6 sm:px-6" data-chat-top>
      <div className="grid grid-cols-2 gap-2">
        <Link
          href={workers ? "/search?mode=workers&any=1&region=all" : "/search?mode=jobs&any=1&region=all"}
          prefetch={false}
          className="press flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-xl border border-border-strong bg-card px-3 py-1.5 text-center text-sm font-bold leading-tight text-foreground shadow-sm hover:bg-secondary"
          data-chat-top-all={workers ? "workers" : "jobs"}
        >
          <List className="size-5 shrink-0 text-primary-ink" aria-hidden />
          <span className="min-w-0">{t(workers ? "easy.guided.top.all_workers" : "easy.guided.top.all_jobs")}</span>
        </Link>
        <button
          type="button"
          onClick={onPost}
          disabled={pending}
          className="press flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl bg-highlight px-3 py-1.5 text-center text-sm font-extrabold leading-tight text-highlight-foreground shadow-sm hover:bg-highlight-hover disabled:opacity-60"
          data-chat-top-post
        >
          <Plus className="size-5 shrink-0" strokeWidth={3} aria-hidden />
          <span className="min-w-0">{t(workers ? "easy.guided.top.post_vacancy" : "easy.guided.top.post")}</span>
        </button>
      </div>
    </div>
  );
}

function Thread({ chat }: { chat: GuidedChat }) {
  const { t } = useT();
  const lastRef = useRef<HTMLLIElement>(null);
  const last = chat.msgs.at(-1);
  const lastKey = last ? `${last.id}:${last.ai?.kind ?? "you"}` : "";
  useEffect(() => {
    if (lastKey) lastRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [lastKey]);

  return (
    <div className="space-y-4" data-guided-thread>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={chat.clear}
          disabled={chat.pending}
          className="press -my-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50"
          data-guided-new
        >
          <RotateCcw className="size-4" aria-hidden /> {t("easy.finder.new_chat")}
        </button>
      </div>
      <ol className="space-y-4" aria-live="polite" aria-busy={chat.pending}>
        {chat.msgs.map((m, i) => (
          // oldindan chizilgan (still) xabarlar — tartib raqami bilan: haqiqiysi o'sha DOM'ni oladi, qayta chizilmaydi
          <li key={m.still ? `still-${i}` : m.id} ref={m.id === last?.id ? lastRef : undefined} className="scroll-mt-[calc(var(--app-top)+5rem)] scroll-mb-40">
            {m.you !== undefined ? (
              <div className={cn("flex justify-end", !m.still && "ai-bubble-in")}>
                {/* Telegram kabi: o'ngda, pastki o'ng burchakda dumcha (globals.css .bubble-out), ichida vaqt */}
                <div className="bubble-out flow-root max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-base text-primary-foreground shadow-sm [overflow-wrap:anywhere]">
                  {/* vaqt matndan tashqarida (data-ai-you — faqat yozilgani) */}
                  <span data-ai-you>
                    <span className="sr-only">{t("easy.finder.you")}: </span>
                    {m.you}
                  </span>
                  <Clock at={m.at} onPrimary />
                </div>
              </div>
            ) : m.ai ? (
              <MsgTime.Provider value={m.at}>
                <MsgStill.Provider value={!!m.still}>
                  <Answer msg={m} part={m.ai} chat={chat} latest={m.id === last?.id} />
                </MsgStill.Provider>
              </MsgTime.Provider>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Pufakchadagi vaqt (Telegram kabi): xabar qachon yaratilgani — Thread har xabar uchun beradi */
const MsgTime = createContext<number | undefined>(undefined);
/** xabar animatsiyasiz (Msg.still) */
const MsgStill = createContext(false);

function Clock({ at, onPrimary = false }: { at: number | undefined; onPrimary?: boolean }) {
  const { locale } = useT();
  if (!at) return null;
  // Toshkent vaqti: server oldindan chizgani va brauzerdagisi bir xil chiqadi
  const text = new Date(at).toLocaleTimeString(locale === "en" ? "en-GB" : locale === "ru" ? "ru-RU" : "uz-UZ", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Tashkent" });
  return (
    <span
      suppressHydrationWarning
      className={cn("float-right ml-2 mt-1.5 translate-y-1 text-2xs leading-none tabular-nums", onPrimary ? "text-primary-foreground/75" : "text-muted-foreground")}
      data-msg-time
    >
      {text}
    </span>
  );
}

/**
 * Yordamchi javobi. Ega (2026-12-12): "ilova ekrani o'rtasida qil, yozishmalar ikki tomonlama bo'lsin — xuddi Telegram
 * kabi": yordamchi pufakchalari chapda, foydalanuvchiniki o'ngda (belgilarsiz); kartalar, ro'yxat va tugmalar — ekran
 * o'rtasida, to'liq kenglikda (oldin chapdagi belgi ustuni sabab o'ngga surilib turardi).
 */
function Ai({ children, busy = false, kind }: { children: ReactNode; busy?: boolean; kind: string }) {
  const { t } = useT();
  const still = useContext(MsgStill);
  return (
    <div className={cn("space-y-3", !still && "ai-bubble-in")} data-guided-ai={kind} data-busy={busy || undefined}>
      <span className="sr-only">{t("easy.finder.assistant_title")}: </span>
      {children}
    </div>
  );
}

function Say({ children }: { children: ReactNode }) {
  const at = useContext(MsgTime);
  return (
    // Telegram kabi: chapda, pastki chap burchakda dumcha (globals.css .bubble-in), ichida vaqt
    // flow-root: oxirgi qator to'la bo'lsa vaqt keyingi qatorga tushadi — pufakcha uni ichida saqlaydi (aks holda chetidan chiqib qolardi)
    <p className="bubble-in flow-root w-fit max-w-[85%] rounded-2xl rounded-bl-sm bg-card px-3.5 py-2 text-base leading-relaxed shadow-sm [overflow-wrap:anywhere]">
      {children}
      <Clock at={at} />
    </p>
  );
}

function Answer({ msg, part, chat, latest }: { msg: Msg; part: AiPart; chat: GuidedChat; latest: boolean }) {
  const { t } = useT();
  const open = !msg.answered && latest && !chat.pending;

  switch (part.kind) {
    case "thinking":
    case "searching":
      return (
        <Ai kind={part.kind} busy>
          <p className="inline-flex items-center gap-3 px-1 py-2 text-muted-foreground" role="status">
            <span className="ai-dots text-primary-ink" aria-hidden>
              <span />
              <span />
              <span />
            </span>
            <span className="text-sm font-semibold">{part.kind === "thinking" ? (part.text ?? t("easy.guided.thinking")) : t(`easy.guided.searching_${part.mode}`)}</span>
          </p>
        </Ai>
      );

    case "reply":
      return (
        <Ai kind="reply">
          <Say>{part.text}</Say>
        </Ai>
      );

    case "error":
      return (
        <Ai kind="error">
          <p role="alert" className="rounded-2xl rounded-tl-md bg-destructive-soft px-4 py-3 text-base text-destructive">
            {part.message}
          </p>
        </Ai>
      );

    case "post": {
      // vakansiya — yordamchi bilan alohida ekran; kimligi noma'lum — "O'zim haqimda" shu chatda davom etadi
      const text = part.who === "employer" ? t("easy.guided.post_employer") : t("easy.guided.post_ask");
      return (
        <Ai kind="post">
          <Say>{text}</Say>
          {/* ega (2026-11-23): "E'lon berish"da — avval "Ishchi izlash uchun" (vakansiya), keyin "Ish izlash uchun" (o'zi haqida) */}
          <div className="flex flex-wrap gap-2" data-guided-post>
            {part.who !== "worker" ? (
              <Button asChild className="h-auto min-h-11 whitespace-normal py-2 text-base" data-guided-post-to="employer">
                <Link href={vacancyHref(part.query)}>
                  {part.who ? <Plus className="size-5" aria-hidden /> : <UsersRound className="size-5" aria-hidden />} {part.who ? t("easy.guided.post_employer_btn") : t("easy.guided.post_who_employer")}
                </Link>
              </Button>
            ) : null}
            {part.who !== "employer" && open ? (
              <Button type="button" className="h-auto min-h-11 whitespace-normal py-2 text-base" onClick={() => chat.beginPost(part.query, t("easy.guided.post_who_worker"))} data-guided-post-to="worker">
                <BriefcaseBusiness className="size-5" aria-hidden /> {t("easy.guided.post_who_worker")}
              </Button>
            ) : null}
            {/* bir martalik xizmat (usta, ketring…) — "Xizmatlar" bo'limida (ega, 2026-12-16); yozganidan xizmat turi topilsa — tanlangan holda */}
            {!part.who && MASTERS_ENABLED ? (
              <Button asChild variant="outline" className="h-auto min-h-11 whitespace-normal py-2 text-base" data-guided-post-to="service">
                <Link href={serviceHref(part.query)}>
                  <Wrench className="size-5" aria-hidden /> {t("easy.guided.post_who_service")}
                </Link>
              </Button>
            ) : null}
          </div>
        </Ai>
      );
    }

    case "post-ask":
      return <PostAsk part={part} chat={chat} open={open} />;

    case "post-preview":
      return <PostPreviewCard part={part} chat={chat} open={open} />;

    case "post-done":
      return <PostDone part={part} />;

    case "ask": {
      if (part.ask === "role") {
        // savol matnisiz — faqat ikki variant (ega, 2026-11-22: "so'ramasin, 2 ta variant chiqsin ekranga")
        // javob berilgach — hech narsa (tanlangan rol foydalanuvchi xabari sifatida ko'rinadi)
        return open ? (
          <Ai kind="ask-role">
            <RoleStart chat={chat} onPick={chat.pickRole} roles />
          </Ai>
        ) : null;
      }
      if (part.ask === "profession") {
        // 2026-12-19 (ega): tayyor kasblar ro'yxati yo'q («Hamma ishchilar, Sotuvchi, Haydovchi… — olib tashla; faqat yozib,
        // golos bilan») — pastdagi maydonga yozadi yoki mikrofonni bosib aytadi. Hamma e'lonlar — tepadagi «Barcha…» tugmasida
        const mode = part.mode ?? "jobs";
        return (
          <Ai kind="ask-profession">
            <Say>{part.word ? t("easy.guided.ask_prof_unknown", { word: part.word }) : t(`easy.guided.ask_prof_${mode}`)}</Say>
            {open ? <TypeOrSay /> : null}
          </Ai>
        );
      }
      const mode = part.mode ?? "jobs";
      return (
        <Ai kind="ask-place">
          <Say>{t(`easy.guided.ask_place_${mode}`)}</Say>
          {open && part.options?.length ? (
            <ChoicePicker
              attr="guided-place"
              icon={PlaceIcon}
              items={part.options.map((o) => ({ key: o.value, label: o.label, onClick: () => chat.pickPlace(o) }))}
              moreLabel={(n) => t("easy.guided.pick_all_places", { count: n })}
            />
          ) : null}
        </Ai>
      );
    }

    case "next": {
      // "Endi nima qilamiz?" — kasb va hudud tayyor (ega, 2026-11-22)
      const jobs = part.mode === "jobs";
      const prof = part.draft.profession.trim();
      return (
        <Ai kind="next">
          <div className="flex flex-wrap items-center gap-1.5" data-guided-summary>
            {prof ? <span className="inline-flex min-h-8 items-center rounded-lg border border-border bg-card px-3 text-sm font-semibold">{prof}</span> : null}
            <span className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 text-sm font-semibold">
              <MapPin className="size-3.5 text-primary-ink" aria-hidden /> {part.label}
            </span>
          </div>
          <Say>{t("easy.guided.next_ask")}</Say>
          {open ? (
            <div className="grid gap-2.5" data-guided-next>
              <NextOption
                primary
                icon={<ClipboardList />}
                title={t(jobs ? "easy.guided.next_see_jobs" : "easy.guided.next_see_workers")}
                sub={t(jobs ? "easy.guided.next_see_jobs_sub" : "easy.guided.next_see_workers_sub")}
                onClick={() => chat.chooseNext("see", part.draft, part.mode, t(jobs ? "easy.guided.next_see_jobs" : "easy.guided.next_see_workers"))}
                data-guided-next-to="see"
              />
              {jobs ? (
                <NextOption
                  icon={<PenLine />}
                  title={t("easy.guided.next_post_worker")}
                  sub={t("easy.guided.next_post_worker_sub")}
                  onClick={() => chat.chooseNext("post", part.draft, part.mode, t("easy.guided.next_post_worker"))}
                  data-guided-next-to="post"
                />
              ) : (
                <NextOption icon={<PenLine />} title={t("easy.guided.next_post_vacancy")} sub={t("easy.guided.next_post_vacancy_sub")} href={vacancyHref(prof)} data-guided-next-to="vacancy" />
              )}
            </div>
          ) : null}
        </Ai>
      );
    }

    case "results":
      return <Results part={part} chat={chat} latest={latest} />;
  }
}

/**
 * Bo'sh suhbat — pastki menyudagi «Qidiruv». Ega (2026-12-13): "Qidiruv oynasiga kelganda ChatGPT qidiruv suhbat oynasi bilan
 * bir xil bo'lsin": bosh sahifaning nusxasi (katta sarlavha, qidiruv formasi, tugmalar, eng yangi e'lonlar) o'rniga — suhbat
 * ko'rinishi: chapda yordamchining salomi (pufakcha, vaqti bilan) va uchta tanlov, pastda yozish maydoni. Tanlov yoki yozilgan
 * matn shu suhbatni davom ettiradi. Bosh sahifa ("/") o'zgarmagan. Ish beruvchida «Ishchi qidiryapman» birinchi va ko'k.
 */
function Welcome({ act, mode }: { act: HomeActions; mode: AppMode | null }) {
  const { t } = useT();
  // salom vaqti — sahifa ochilgan payt (server chizgani bilan bir daqiqa farq qilsa ham sakramaydi: Clock'da suppressHydrationWarning)
  const [at] = useState(() => Date.now());
  const employer = mode === "employer";
  const jobs = (
    <NextOption key="jobs" primary={!employer} icon={<BriefcaseBusiness />} title={t("easy.guided.start_jobs")} sub={t("easy.guided.start_jobs_sub")} disabled={act.pending} onClick={() => act.start("jobs")} data-guided-start="jobs" data-tour="start-jobs" />
  );
  const workers = (
    <NextOption key="workers" primary={employer} icon={<UsersRound />} title={t("easy.guided.start_workers")} sub={t("easy.guided.start_workers_sub")} disabled={act.pending} onClick={() => act.start("workers")} data-guided-start="workers" data-tour="start-workers" />
  );
  return (
    <div className="chat-soft-bg flex-1 py-6" data-guided-empty data-guided-welcome>
      <h1 className="sr-only">{t("easy.guided.hello")}</h1>
      {/* animatsiyasiz (still): sahifa bilan birga darhol ko'rinadi */}
      <MsgTime.Provider value={at}>
        <MsgStill.Provider value>
          <Ai kind="welcome">
            <Say>{t("easy.guided.welcome")}</Say>
            <div className="grid gap-2.5" data-guided-starts data-guided-starts-role={mode ?? undefined}>
              {employer ? [workers, jobs] : [jobs, workers]}
              <NextOption icon={<Plus />} title={t("easy.guided.home.post")} sub={t("easy.guided.post_sub")} disabled={act.pending} onClick={act.post} data-guided-start="post" data-tour="post" />
            </div>
          </Ai>
        </MsgStill.Provider>
      </MsgTime.Provider>
    </div>
  );
}

/**
 * Ikki katta tugma — "Ish qidiryapman" / "Ishchi qidiryapman": bo'sh ekranda (ketma-ketlik boshlanadi) va rol noma'lum
 * bo'lganda suhbat ichida (`roles` — data-guided-role belgisi bilan)
 */
function RoleStart({ chat, onPick, roles = false }: { chat: GuidedChat; onPick: (r: Role, label: string) => void; roles?: boolean }) {
  const { t } = useT();
  // bo'sh ekrandagi tugmalar — tanishuvda ham yoritiladi (data-tour)
  const tag = (r: Role) => (roles ? { "data-guided-role": r } : { "data-guided-start": r, "data-tour": r === "jobs" ? "start-jobs" : "start-workers" });
  return (
    <div className="grid gap-2.5" data-guided-roles={roles ? "" : undefined} data-guided-starts={roles ? undefined : ""}>
      <NextOption primary icon={<BriefcaseBusiness />} title={t("easy.guided.start_jobs")} sub={t("easy.guided.start_jobs_sub")} disabled={chat.pending} onClick={() => onPick("jobs", t("easy.guided.start_jobs"))} {...tag("jobs")} />
      <NextOption icon={<UsersRound />} title={t("easy.guided.start_workers")} sub={t("easy.guided.start_workers_sub")} disabled={chat.pending} onClick={() => onPick("workers", t("easy.guided.start_workers"))} {...tag("workers")} />
    </div>
  );
}


function Results({ part, chat, latest }: { part: Extract<AiPart, { kind: "results" }>; chat: GuidedChat; latest: boolean }) {
  const { t } = useT();
  const [expanded, setExpanded] = useState(false);
  const r = part.result;
  const jobs = part.mode === "jobs";
  const loaded = r.jobs.length + r.workers.length;
  const shown = expanded ? loaded : Math.min(loaded, PREVIEW);

  const summary = (
    <div className="flex flex-wrap items-center gap-1.5" data-guided-summary>
      {r.summary.map((s) => (
        <span key={s} className="inline-flex min-h-8 items-center rounded-full bg-secondary px-3 text-sm font-semibold text-foreground">
          {s}
        </span>
      ))}
    </div>
  );

  if (r.total > 0) {
    return (
      <Ai kind="results">
        <Say>{jobs ? t("easy.guided.found_jobs", { count: r.total }) : t("easy.guided.found_workers", { count: r.total })}</Say>
        {summary}
        {/* davlat bazasidagilar kartalar ostida — tepada ular borligi aytiladi */}
        {jobs && r.gov?.items.length ? <GovMoreBanner total={r.gov.total} href={r.gov.href} /> : null}
        <CardList list={r} saved={r.saved} limit={shown} />
        {loaded > shown ? (
          // «Barchasini ko'rish · N ta» — avval yuklanganlari shu yerda ochiladi; ko'p bo'lsa keyin ro'yxat sahifasiga havola
          <Button type="button" variant="soft" size="lg" fullWidth className="text-base font-bold" onClick={() => setExpanded(true)} data-guided-more>
            {t("easy.guided.see_all", { count: r.total })} <ChevronDown className="size-5" aria-hidden />
          </Button>
        ) : r.total > loaded ? (
          <Button asChild variant="outline" size="lg" fullWidth className="text-base" data-guided-all>
            <Link href={r.href}>
              {t("easy.guided.all", { count: r.total })} <ArrowRight className="size-5" aria-hidden />
            </Link>
          </Button>
        ) : null}
        {/* davlat bazasidan (ish.mehnat.uz) — bizdagilardan keyin, manba bilan */}
        {jobs && r.gov?.items.length ? <GovChatList gov={r.gov} intro={t("easy.gov.chat_found", { count: r.gov.total, host: GOV_SOURCE_HOSTS })} /> : null}
        {/* «E'lon berish» — e'lonlar ostida alohida ajralib (ega, 2026-12-12): ish izlovchi — o'zi haqida (shu chatda, kasb va
            viloyat bilan), ish beruvchi — vakansiya yordamchisi */}
        {latest ? (
          <div className="space-y-2.5 pt-2" data-guided-post>
            <p className="flex items-center gap-3 text-sm font-semibold text-muted-foreground" aria-hidden>
              <span className="h-px flex-1 bg-border" />
              {t("auth.or")}
              <span className="h-px flex-1 bg-border" />
            </p>
            {jobs ? (
              <NextOption
                icon={<PenLine />}
                title={t("easy.guided.next_post_worker")}
                sub={t("easy.guided.next_post_worker_sub")}
                disabled={chat.pending}
                onClick={() =>
                  part.draft.guided || knownProfession(part.draft)
                    ? chat.chooseNext("post", part.draft, part.mode, t("easy.guided.next_post_worker"))
                    : chat.beginPost(part.query, t("easy.finder.empty_post_worker"))
                }
                data-guided-post-link="worker"
              />
            ) : (
              <NextOption
                icon={<PenLine />}
                title={t("easy.guided.next_post_vacancy")}
                sub={t("easy.guided.next_post_vacancy_sub")}
                href={vacancyHref(part.draft.profession.trim() || part.query)}
                data-guided-post-link="vacancy"
              />
            )}
          </div>
        ) : null}
      </Ai>
    );
  }

  // mehmon (kirmagan): bo'sh qidiruv saqlanmaydi — "Xabar olish" kirish orqali shu qidiruvni saqlaydi (alertLoginHref).
  // Bu karta bor bo'lsa — u asosiy tugma, "o'zingiz haqingizda e'lon" ikkinchi darajali (ikkita bir xil ko'k tugma emas)
  const alertHref = latest && jobs && r.save === "login" ? alertLoginHref(part.draft, part.query) : null;
  return (
    <Ai kind="none">
      <Say>{jobs ? t("easy.guided.none_jobs") : t("easy.guided.none_workers")}</Say>
      {summary}
      {/* bizda yo'q, davlat bazasida bor (ish.mehnat.uz) — avval shular */}
      {jobs && r.gov?.items.length ? <GovChatList gov={r.gov} intro={t("easy.gov.chat_none_but_gov", { count: r.gov.total, host: GOV_SOURCE_HOSTS })} /> : null}
      {r.save === "saved" || r.save === "exists" ? (
        <p className="flex gap-2 rounded-2xl bg-primary-soft px-3 py-2.5 text-base text-primary-ink" role="status" data-guided-alert="saved">
          <BellRing className="mt-0.5 size-5 shrink-0" aria-hidden /> {t("easy.quick.saved")}
        </p>
      ) : null}
      {alertHref ? (
        <div className="space-y-2 rounded-2xl border border-primary/20 bg-primary-soft p-3" data-guided-alert="login">
          <p className="flex gap-2 text-base text-foreground">
            <BellRing className="mt-0.5 size-5 shrink-0 text-primary-ink" aria-hidden /> {t("easy.guided.alert_login_text", { what: r.summary.join(" · ") || part.query })}
          </p>
          <Button asChild className="h-auto min-h-11 w-full whitespace-normal py-2 text-base" data-guided-alert-login>
            <Link href={alertHref} onClick={() => track("alert_login", { mode: part.mode })}>
              <BellRing className="size-5" aria-hidden /> {t("easy.guided.alert_login_button")}
            </Link>
          </Button>
        </div>
      ) : null}
      {latest ? (
        <div className={cn("space-y-2 rounded-2xl border border-border bg-card p-3")} data-guided-none>
          <p className="text-base">{jobs ? t("easy.guided.none_post_worker") : t("easy.guided.none_post_employer")}</p>
          {jobs ? (
            // o'zi haqida e'lon — shu chatning o'zida, qidirilgan kasb bilan boshlanadi (3-bosqich)
            <Button
              type="button"
              variant={alertHref ? "outline" : "default"}
              // e'lon berish — hamma joyda sariq (bosh sahifa, «Qidiruv» tepasi); xabar olish asosiy bo'lsa — oq
              className={cn("h-auto min-h-11 w-full whitespace-normal py-2 text-base", !alertHref && POST_CLS)}
              disabled={chat.pending}
              // ega (2026-12-12): "mos ish chiqmasa — «…bo'sh ish o'rni yo'q ekan, o'zingiz haqingizda e'lon joylang, ish
              // beruvchilar siz bilan bog'lanadi» deb «E'lon joylash» tugmasini chiqar"
              // qidiruvda tushunilgan kasb va joy bilan (ega, 2026-12-25: «yozdimku qanday ish qidiryotganimni — yana so'rayapti»)
              onClick={() => (knownProfession(part.draft) ? chat.chooseNext("post", part.draft, part.mode, t("easy.guided.post_link")) : chat.beginPost(part.query, t("easy.guided.post_link")))}
              data-quick-post="worker"
            >
              <Plus className="size-5" aria-hidden /> {t("easy.guided.post_link")}
            </Button>
          ) : (
            <Button asChild className={cn("h-auto min-h-11 w-full whitespace-normal py-2 text-base", POST_CLS)} data-quick-post="vacancy">
              <Link href={vacancyHref(part.draft.profession.trim() || part.query)}>
                <Plus className="size-5" aria-hidden /> {t("easy.finder.empty_post_vacancy")}
              </Link>
            </Button>
          )}
          {part.draft.place !== "all" ? (
            <Button type="button" variant="outline" className="h-auto min-h-11 w-full whitespace-normal py-2 text-base" disabled={chat.pending} onClick={() => chat.otherPlace(part.draft, part.mode)} data-guided-other-place>
              <MapPin className="size-5" aria-hidden /> {t("easy.guided.other_place")}
            </Button>
          ) : null}
        </div>
      ) : null}
      {latest && !r.similar ? <Suggested part={part} chat={chat} /> : null}
      {latest && r.similar ? (
        <section className="space-y-2" data-guided-similar={r.similar.kind}>
          <h3 className="text-base font-bold">{jobs ? t("easy.quick.similar_near_jobs") : t("easy.quick.similar_near_workers")}</h3>
          <CardList list={r.similar} saved={r.similar.saved} limit={FIRST} />
        </section>
      ) : null}
    </Ai>
  );
}

/**
 * Hech narsa topilmadi va yaqini ham yo'q — "boshqa qidiruv" takliflari: hozir e'lonlari BOR kasblar (soni bilan, butun
 * O'zbekiston bo'yicha). Ma'lumot haqiqiy: sanalgan ochiq e'lonlar (ega, 2026-11-22: soxta natija yo'q).
 */
function Suggested({ part, chat }: { part: Extract<AiPart, { kind: "results" }>; chat: GuidedChat }) {
  const { t } = useT();
  const [list, setList] = useState<ChatProfessionCount[] | null>(null);
  const mode = part.mode;
  const exclude = part.draft.nodeId;
  useEffect(() => {
    let alive = true;
    chatProfessionsWithListings({ mode, exclude }).then(
      (r) => alive && setList(r),
      () => alive && setList([]),
    );
    return () => {
      alive = false;
    };
  }, [mode, exclude]);
  if (!list?.length) return null;
  return (
    <section className="space-y-2" data-guided-suggested>
      <h3 className="text-base font-bold">{t(mode === "jobs" ? "easy.guided.suggest_jobs" : "easy.guided.suggest_workers")}</h3>
      <ul className="flex flex-wrap gap-2">
        {list.map((p) => (
          <li key={p.id} className="flex max-w-full">
            <button
              type="button"
              disabled={chat.pending}
              onClick={() => chat.searchSuggested(p, part.draft, mode)}
              className="press flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-border-strong bg-card px-3.5 py-2 text-left text-sm font-semibold text-foreground shadow-sm hover:border-primary/50 hover:bg-primary-soft/40"
              data-guided-suggest={p.id}
            >
              <span className="min-w-0 [overflow-wrap:anywhere]">{p.name}</span>
              <span className="shrink-0 rounded-full bg-secondary px-2 text-xs font-bold text-muted-foreground">{p.count}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Pastdagi tugmalar (viloyat, "aynan qaysi biri", tajriba): o'z kengligida, qatorma-qator */
function Pills({ items, attr }: { items: { key: string; label: string; onClick: () => void }[]; attr: string }) {
  return (
    <ul className="flex flex-wrap gap-2" {...{ [`data-post-${attr}s`]: "" }}>
      {items.map((it) => (
        <li key={it.key} className="flex max-w-full">
          <button
            type="button"
            onClick={it.onClick}
            className="press flex min-h-11 max-w-full items-center rounded-lg border border-border-strong bg-card px-4 py-2 text-left text-sm font-semibold text-foreground shadow-sm hover:border-primary/50 hover:bg-primary-soft/40"
            {...{ [`data-post-${attr}`]: it.key }}
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">{it.label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** qidiruvda aniq kasb tushunilgan («Biznes analitik») — e'lon shu kasb bilan boshlanadi, qayta so'ralmaydi */
function knownProfession(d: Draft): boolean {
  return !!d.profession.trim() && !d.anyProfession && !!d.nodeId;
}

/** chatdagi kutilayotgan maosh tugmalari (oyiga, so'm) */
const CHAT_SALARY_PRESETS = [2_000_000, 3_000_000, 4_000_000, 5_000_000, 7_000_000, 10_000_000] as const;

/** jinsi, yoshi savolida «O'tkazib yuborish» (2026-12-25: so'raladi, lekin majburiy emas) */
/** «Orqaga» (ega, 2026-12-28): oldingi savolga yoki kartaga — xato tanlangan javobni tuzatish uchun; birinchi savolda yo'q */
function BackStep({ chat }: { chat: GuidedChat }) {
  const { t } = useT();
  if (!chat.canBackPost) return null;
  const label = t("common.actions.back");
  return (
    <button
      type="button"
      disabled={chat.pending}
      onClick={() => chat.backPost(label)}
      className="press inline-flex min-h-11 items-center gap-1.5 px-2 text-base font-semibold text-muted-foreground hover:text-foreground"
      data-post-back
    >
      <ArrowLeft className="size-4" aria-hidden />
      {label}
    </button>
  );
}

function SkipAsk({ chat, ask }: { chat: GuidedChat; ask: "post_gender" | "post_age" }) {
  const { t } = useT();
  const label = t("easy.guided.post_skip");
  return (
    <button
      type="button"
      disabled={chat.pending}
      onClick={() => chat.skipPostAsk(ask, label)}
      className="press inline-flex min-h-11 items-center px-2 text-base font-semibold text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
      data-post-skip={ask}
    >
      {label}
    </button>
  );
}

/**
 * Chatda ishchi e'loni — bittadan savol (ega, 2026-11-21: "kasb, viloyat, ism, tajriba — tajriba bormi degan joyiga
 * yozsin"): kasb, ism, tajriba, telefon — yoziladi; viloyat va "aynan qaysi biri" — tugmalar; tajriba — yozsa ham, bossa ham
 */
function PostAsk({ part, chat, open }: { part: Extract<AiPart, { kind: "post-ask" }>; chat: GuidedChat; open: boolean }) {
  const { t } = useT();
  // joylash boshlandi — oxirgi qadam qismlari (AI rasm, to'lov) fonda yuklab qo'yiladi
  useEffect(preloadPostParts, []);
  const intro = part.intro ? <Say>{t("easy.guided.post_intro")}</Say> : null;
  const kind = `post-${part.ask.replace("post_", "")}`;
  // kasbga xos savol (ega, 2026-11-24: "hamma kasblardan — har bir rol uchun aniq"): katalog — requirements.ts
  const xk = postExtraKey(part.ask);
  if (xk) {
    return (
      <Ai kind={kind}>
        {intro}
        <Say>{t(part.retry ? "easy.guided.ask_post_extra_retry" : `easy.guided.ask_post_${xk}`)}</Say>
        {open ? (
          <Pills
            attr={`wx-${xk}`}
            items={WORKER_EXTRA_OPTIONS[xk].map((v) => {
              const label = xk === "license" ? t("easy.guided.wx.license.option", { value: v }) : t(`easy.guided.wx.${xk}.${v}`);
              return { key: v, label, onClick: () => chat.pickPostExtra(xk, v, label) };
            })}
          />
        ) : null}
        {open ? <BackStep chat={chat} /> : null}
      </Ai>
    );
  }
  switch (part.ask) {
    case "post_profession":
      return (
        <Ai kind={kind}>
          {intro}
          <Say>{part.word ? t("easy.guided.ask_post_prof_unknown", { word: part.word }) : t("easy.guided.ask_post_prof")}</Say>
          {/* tayyor kasblar ro'yxati yo'q (ega, 2026-12-19) — yozadi yoki aytadi */}
          {open ? <TypeOrSay /> : null}
          {open ? <BackStep chat={chat} /> : null}
        </Ai>
      );
    case "post_which":
      return (
        <Ai kind={kind}>
          {intro}
          <Say>{part.question ?? t("easy.guided.ask_post_prof")}</Say>
          {open ? (
            // ega, 2026-11-22: "boshida 3 tasi ko'rinsin, «Tanlash» bosilsa hammasi chiqsin"; yo'g'i — pastdagi maydonga yoziladi
            <ChoicePicker
              attr="post-choice"
              items={(part.groups ?? []).flatMap((g) => g.items.map((c) => ({ key: c.id, label: c.name, group: g.title, onClick: () => chat.pickPostChoice(c) })))}
              // yopiq holatda — har yo'nalishdan bittadan (shifokor: terapevt, kardiolog, pediatr — uchala terapevt emas)
              featured={(part.groups ?? []).flatMap((g) => (g.items[0] ? [{ key: g.items[0].id, label: g.items[0].name, onClick: () => chat.pickPostChoice(g.items[0]!) }] : []))}
            />
          ) : null}
          {open ? <BackStep chat={chat} /> : null}
        </Ai>
      );
    case "post_region":
      return (
        <Ai kind={kind}>
          {intro}
          <Say>{part.retry ? t("easy.guided.ask_post_region_tap") : t("easy.guided.ask_post_region")}</Say>
          {open && part.options?.length ? (
            <ChoicePicker
              attr="post-region"
              icon={PlaceIcon}
              items={part.options.map((o) => ({ key: o.value, label: o.label, onClick: () => chat.pickPostRegion(o) }))}
              moreLabel={(n) => t("easy.guided.pick_all_places", { count: n })}
            />
          ) : null}
          {open ? <BackStep chat={chat} /> : null}
        </Ai>
      );
    case "post_name":
      return (
        <Ai kind={kind}>
          {intro}
          <Say>{part.retry ? t("easy.guided.ask_post_name_retry") : t("easy.guided.ask_post_name")}</Say>
          {open ? <BackStep chat={chat} /> : null}
        </Ai>
      );
    case "post_gender":
      return (
        <Ai kind={kind}>
          {intro}
          <Say>{part.retry ? t("easy.guided.ask_post_gender_retry") : t("easy.guided.ask_post_gender")}</Say>
          {open ? (
            <Pills
              attr="gender"
              items={(["male", "female"] as const).map((g) => {
                const label = t(`easy.vguide.${g}`);
                return { key: g, label, onClick: () => chat.pickPostGender(g, label) };
              })}
            />
          ) : null}
          {open ? <SkipAsk chat={chat} ask="post_gender" /> : null}
          {open ? <BackStep chat={chat} /> : null}
        </Ai>
      );
    case "post_age":
      return (
        <Ai kind={kind}>
          {intro}
          <Say>{part.retry ? t("easy.guided.ask_post_age_retry") : t("easy.guided.ask_post_age")}</Say>
          {open ? <SkipAsk chat={chat} ask="post_age" /> : null}
          {open ? <BackStep chat={chat} /> : null}
        </Ai>
      );
    case "post_salary":
      // kutilayotgan oylik (ega, 2026-12-25) — tugma yoki yozib («3 mln», «4 000 000»); «Kelishiladi» — maoshsiz
      return (
        <Ai kind={kind}>
          {intro}
          <Say>{part.retry ? t("easy.guided.ask_post_salary_retry") : t("easy.guided.ask_post_salary")}</Say>
          {open ? (
            <Pills
              attr="salary"
              items={[
                ...CHAT_SALARY_PRESETS.map((n) => {
                  const label = t("easy.guided.salary_preset", { amount: String(n / 1_000_000) });
                  return { key: String(n), label, onClick: () => chat.pickPostSalary(n, label) };
                }),
                { key: "negotiable", label: t("easy.guided.salary_negotiable"), onClick: () => chat.pickPostSalary(null, t("easy.guided.salary_negotiable")) },
              ]}
            />
          ) : null}
          {open ? <BackStep chat={chat} /> : null}
        </Ai>
      );
    case "post_experience":
      return (
        <Ai kind={kind}>
          {intro}
          <Say>{part.retry ? t("easy.guided.ask_post_exp_retry") : t("easy.guided.ask_post_exp")}</Say>
          {open ? (
            <Pills
              attr="exp"
              items={POST_EXPERIENCES.map((x) => {
                const label = t(`easy.worker.exp.${x}`);
                return { key: x, label, onClick: () => chat.pickPostExperience(x, label) };
              })}
            />
          ) : null}
          {open ? <BackStep chat={chat} /> : null}
        </Ai>
      );
    case "post_note":
      // ixtiyoriy izoh (ega, 2026-11-22): tayyor variantlar (bir nechtasi) yoki pastda o'z so'zi bilan; e'longa ✅ bilan
      return (
        <Ai kind={kind}>
          {intro}
          <Say>{t("easy.guided.ask_post_note")}</Say>
          {open ? (
            <div className="space-y-2.5" data-post-notes>
              <ul className="flex flex-wrap gap-2">
                {WORKER_NOTE_PRESETS.map((k) => {
                  const label = t(`easy.notes.worker.${k}`);
                  const on = chat.notePicks.includes(label);
                  return (
                    <li key={k}>
                      <button
                        type="button"
                        aria-pressed={on}
                        disabled={chat.pending}
                        onClick={() => chat.toggleNotePick(label)}
                        className={cn("press inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold", on ? "border-primary bg-primary-soft text-primary-ink" : "border-border bg-card hover:border-primary/60")}
                        data-post-note={k}
                      >
                        {on ? <Check className="size-4" aria-hidden /> : null} {label}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" size="lg" className="text-base" disabled={chat.pending || !chat.notePicks.length} onClick={chat.pickPostNotes} data-post-notes-done>
                  {t("easy.guided.post_note_done")}
                </Button>
                <Button type="button" variant="outline" size="lg" className="text-base" disabled={chat.pending} onClick={() => chat.skipPostNotes(t("easy.guided.post_note_skip"))} data-post-notes-skip>
                  {t("easy.guided.post_note_skip")}
                </Button>
              </div>
            </div>
          ) : null}
          {open ? <BackStep chat={chat} /> : null}
        </Ai>
      );
    case "post_phone":
      return (
        <Ai kind={kind}>
          {intro}
          <Say>{part.retry ? t("easy.guided.ask_post_phone_retry") : t("easy.guided.ask_post_phone")}</Say>
          {open ? <BackStep chat={chat} /> : null}
        </Ai>
      );
  }
}

/**
 * Kartada raqamning o'rtasi yopiq ("+998 90 ••• •• 67") — ekranni kimgadir ko'rsatsa ham raqam ochilib qolmasin (to'liq
 * raqam foydalanuvchining o'z xabarida turibdi)
 */
function maskPhone(formatted: string): string {
  const parts = formatted.split(" ");
  return parts.length === 5 ? [parts[0], parts[1], "•••", "••", parts[4]].join(" ") : formatted;
}

/** "E'loningiz shunday ko'rinadi" — joylanadigan matnning o'zi; "Joylash" va uning ostida rozilik yozuvi */
/** AI e'lon rasmi sozlanganmi (StartChat → e'lon kartasi) */
const ImageEnabled = createContext(false);

function PostPreviewCard({ part, chat, open }: { part: Extract<AiPart, { kind: "post-preview" }>; chat: GuidedChat; open: boolean }) {
  const { t } = useT();
  const p = part.preview;
  const imageEnabled = useContext(ImageEnabled);
  /**
   * joylashdan oldin yaratilgan AI rasm (ega, 2026-11-22: "ma'qul kelsa joylash") — yig'ilayotgan e'londa saqlanadi:
   * «Qo'shimcha»dan keyingi yangi kartada qayta yaratilmaydi (2026-12-16)
   */
  const image = chat.postDraft?.image ?? null;
  // ixtiyoriy qo'shimchalar (2026-12-16: majburiy — kasb, viloyat, telefon); bosilsa — o'sha savol, keyin yangi karta
  const more = open && chat.postDraft ? optionalPostAsks(chat.postDraft) : [];
  const moreLabel = (a: PostAskName) => {
    const xk = postExtraKey(a);
    return xk ? t(`easy.guided.ask_post_${xk}`) : t(`easy.guided.post_more.${a.replace("post_", "")}`);
  };
  return (
    <Ai kind="post-preview">
      <Say>{t("easy.guided.post_preview")}</Say>
      <article className="space-y-2 rounded-2xl border border-border bg-card p-4 shadow-sm" data-post-card>
        <h3 className="text-lg font-bold leading-snug [overflow-wrap:anywhere]">{p.profession}</h3>
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{p.name}</span>
          <span aria-hidden>·</span>
          <MapPin className="size-4 shrink-0" aria-hidden />
          <span>{p.place}</span>
        </p>
        {/* izoh bandlari (✅) — yashil belgili ro'yxat bo'lib */}
        <VacancyDescription text={p.about} className="text-base [overflow-wrap:anywhere]" />
        {p.answers.salary ? (
          <p className="inline-flex rounded-md bg-primary-soft px-2.5 py-1 text-sm font-bold text-primary-ink" data-post-salary>
            {t("easy.guided.post_salary_line", { amount: formatMoneyInput(String(p.answers.salary)) })}
          </p>
        ) : null}
        <p className="flex items-center gap-2 text-base font-semibold" data-post-phone>
          <Phone className="size-4 shrink-0 text-primary-ink" aria-hidden />
          {maskPhone(formatPhone(p.answers.phone))}
        </p>
      </article>
      {more.length ? (
        <section className="space-y-2" data-post-more-list>
          <p className="px-1 text-sm font-semibold text-muted-foreground">{t("easy.guided.post_more_title")}</p>
          <ul className="grid gap-2">
            {more.map((a) => {
              const label = moreLabel(a);
              return (
                <li key={a}>
                  <button
                    type="button"
                    disabled={chat.pending}
                    onClick={() => chat.askPostMore(a, label)}
                    className="press flex min-h-12 w-full items-center gap-2.5 rounded-2xl border border-border bg-card px-4 py-2 text-left text-base font-semibold hover:border-primary/60"
                    data-post-more={a}
                  >
                    <Plus className="size-4 shrink-0 text-primary-ink" aria-hidden />
                    <span className="min-w-0 flex-1">{label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {open && imageEnabled && p.loggedIn ? (
        <Suspense fallback={<div className="h-24 animate-pulse rounded-2xl bg-secondary" aria-hidden />}>
          <ListingImageDraft
            entity="worker"
            professionId={p.answers.professionId}
            title={p.profession}
            gender={p.answers.gender ?? null}
            value={image}
            onChange={chat.setPostImage}
            auto={!chat.postDraft?.imageTouched}
            onAuto={chat.markPostImageAuto}
            compact
          />
        </Suspense>
      ) : null}
      {open ? (
        <div className="space-y-2">
          <Button type="button" size="lg" fullWidth className="text-base" disabled={chat.pending} onClick={() => chat.publishPost({ ...p.answers, imageDraft: image?.draft ?? null }, p.loggedIn)} data-post-publish>
            {t("easy.guided.post_publish")}
          </Button>
          {/* rozilik — "Joylash" tugmasi ostida (ega, master prompt; to'lov haqida so'z yo'q — 2026-11-21) */}
          <p className="px-1 text-sm leading-snug text-muted-foreground" data-post-consent>
            {t("easy.guided.post_consent")}
          </p>
          {/* ega (2026-12-25): kirish shart emas — «Telegram bot orqali joylash» va «Hisobingiz bormi? Kirib joylang» */}
          {!p.loggedIn ? (
            <GuestPublishExtras
              getLink={() => chat.botPost({ ...p.answers, imageDraft: null })}
              loginHref="/auth"
              onLogin={(e) => {
                e.preventDefault();
                chat.loginPost({ ...p.answers, imageDraft: null });
              }}
              disabled={chat.pending}
            />
          ) : null}
        </div>
      ) : null}
      {open ? <BackStep chat={chat} /> : null}
    </Ai>
  );
}

/** Joylash natijasi — haqiqiy holat: joylandi / tekshiruvda / rad etildi / to'lov kerak */
function PostDone({ part }: { part: Extract<AiPart, { kind: "post-done" }> }) {
  const { t } = useT();
  const o = part.outcome;
  const state = o.info.state;
  // mehmon (kirmasdan joylagan): «Mening e'lonlarim» o'rniga — kirsa e'lon hisobiga o'tadi; hammaga — Telegram kanali va boti
  const mine = (
    <>
      {o.guest ? null : (
        <Button asChild variant="outline" size="lg" fullWidth className="text-base">
          <Link href="/cabinet/elonlar">{t("easy.guided.post_mine")}</Link>
        </Button>
      )}
      <TelegramLinks />
      {o.guest ? <GuestManageHint next="/cabinet/elonlar" /> : null}
    </>
  );
  if (state === "listed") {
    return (
      <Ai kind="post-done">
        <Say>{t("easy.guided.post_done")}</Say>
        <div className="grid gap-2" data-post-done="listed">
          <Button asChild size="lg" fullWidth className="text-base">
            <Link href={`/listing/${o.workerId}`}>{t("easy.post_ai.done_view")}</Link>
          </Button>
          {mine}
        </div>
      </Ai>
    );
  }
  if (state === "payment_required" || state === "saved") {
    return (
      <Ai kind="post-done">
        <Say>{`${t("easy.post_ai.pay_title")}. ${t("easy.post_ai.pay_desc")}`}</Say>
        <div className="space-y-2" data-post-done={state}>
          {state === "payment_required" ? (
            <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-secondary" aria-hidden />}>
              <CheckoutPanel purpose="worker_listing" targetId={o.workerId} variant="inline" />
            </Suspense>
          ) : null}
          {mine}
        </div>
      </Ai>
    );
  }
  const key = state === "rejected" ? "rejected" : state === "verification_pending" ? "verification" : state === "review" ? "review" : "pending";
  return (
    <Ai kind="post-done">
      <Say>{`${t(`easy.moderation.${key}_title`)}. ${t(`easy.moderation.${key}_desc`)}`}</Say>
      {state === "rejected" && o.info.message ? <Say>{o.info.message}</Say> : null}
      <div className="grid gap-2" data-post-done={state}>
        {mine}
      </div>
    </Ai>
  );
}
