import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { getSession } from "@/features/auth/session";
import { getMode } from "@/features/mode/server";
import { Shell } from "@/components/shared/shell";
import { cookies } from "next/headers";
import { StartChat } from "@/features/start-chat/components/start-chat";
import { INTRO_COOKIE } from "@/features/start-chat/intro";
import { listingImageEnabled } from "@/features/listing-image/server";
import { chatQuery } from "@/features/start-chat/query";
import { homeData } from "@/features/start-chat/home";
import { prepareQuick } from "@/features/find/quick-core";
import { preparePost } from "@/features/find/quick-post-core";
import { chatProfessions } from "@/features/start-chat/actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("easy.start_chat.title"), robots: { index: false } };
}

/**
 * /chat — suhbat (pastki menyuning "Qidiruv" bo'limi; "/" — Bosh sahifa, u yerdagi qidiruv va tugmalar shu yerda ?from=home
 * bilan yangi suhbat bo'lib davom etadi). AI maqsadni yozilgan matndan
 * o'zi aniqlaydi (ega, 2026-11-21); rejim faqat salom matni va misollar uchun (rejimi yo'q mehmon — "Ish kerakmi yoki ishchi?").
 */
export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; post?: string | string[]; h?: string | string[]; region?: string | string[]; start?: string | string[]; from?: string | string[] }>;
}) {
  const [session, mode, params, jar] = await Promise.all([getSession(), getMode(), searchParams, cookies()]);
  if (session?.profile.is_blocked) redirect("/blocked");
  const start = params.start === "jobs" || params.start === "workers" ? params.start : null;
  // ?start=… (bosh sahifa tugmalari, reklama havolasi): birinchi qadam shu javobning o'zida — bo'sh forma (eslab qolingan
  // hudud bilan) va ommabop kasblar. Brauzer skriptlar yuklanguncha ham savol va ro'yxatni ko'radi, keyin serverga qayta
  // so'rovsiz davom etadi (tezlik, 2026-12-12). Xato bo'lsa — avvalgidek brauzerdan so'raladi.
  const postNew = params.post === "new";
  const [startForm, startProfessions, postUnderstood] = await Promise.all([
    start ? prepareQuick({ text: "", mode: start, session }).catch(() => null) : null,
    start || postNew ? chatProfessions({ mode: start ?? "jobs" }).catch(() => []) : [],
    // ?post=new ("E'lonlarim"dagi "+ E'lon joylash") — e'lonning bo'sh formasi (hisobdagi ism va telefon bilan — o'ziniki)
    postNew ? preparePost({ text: "", session }).catch(() => null) : null,
  ]);
  const postForm = postUnderstood?.kind === "form" ? postUnderstood.form : null;
  return (
    <Shell>
      <StartChat
        mode={mode}
        owner={session?.userId ?? "guest"}
        initialQuery={chatQuery(params.q)}
        post={params.post === "1" ? "resume" : params.post === "new" ? "new" : params.post === "offer" ? "offer" : null}
        introSeen={jar.get(INTRO_COOKIE)?.value === "1"}
        imageEnabled={listingImageEnabled()}
        // bosh sahifadagi qidiruv yoki tugma bilan kelindi (?q=, ?start=, ?post=) — darhol suhbat, bosh ekrandagi "eng yangi
        // e'lonlar" ko'rinmaydi: ular bazadan so'ralmaydi (2026-12-01, ega: "har bosishda sekin")
        home={await homeData(mode, session, (name) => jar.get(name)?.value, { latest: !(params.q || params.start || params.post) })}
        initialRegion={typeof params.region === "string" ? params.region : null}
        initialStart={start}
        startPreset={startForm && startProfessions.length ? { form: startForm, professions: startProfessions } : null}
        postPreset={postForm && startProfessions.length ? { form: postForm, professions: startProfessions } : null}
        fromHome={params.from === "home"}
        handoff={params.post === "1" && typeof params.h === "string" && /^[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/.test(params.h) ? params.h : null}
      />
    </Shell>
  );
}
