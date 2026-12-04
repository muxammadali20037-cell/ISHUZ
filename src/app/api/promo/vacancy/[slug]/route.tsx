import { ImageResponse } from "next/og";
import { getT } from "@/lib/i18n/server";
import { localizedName, makeT, makeTEnum } from "@/lib/i18n/translate";
import { allowRate } from "@/lib/rate-limit";
import { clientIp, ipBucket, subjectHash } from "@/lib/security/request";
import { getVacancyBySlug, getVacancySlugRedirect } from "@/features/jobs/queries";
import { PROMO_SIZES, PromoCard, promoTheme, twemojiCode, type PromoFormat } from "@/features/promo/card";
import { buildPromoData } from "@/features/promo/data";
import { brandMarkDataUri } from "@/features/promo/brand-mark-data";
import { BRAND } from "@/config/brand";
import { jobArchetype } from "@/lib/job-art/archetype";
import { personDataUri } from "@/lib/job-art/person";
import { postImageResponse } from "@/features/promo/post-image";
import { getListingImageUrl } from "@/features/listing-image/server";

/** Faqat kerakli harflar bilan Manrope (TTF) — kirill va lotin uchun */
async function loadFont(text: string, weight: 600 | 800): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Manrope:wght@${weight}&text=${encodeURIComponent(text)}`, { cache: "force-cache" })).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    return await (await fetch(url, { cache: "force-cache" })).arrayBuffer();
  } catch {
    return null;
  }
}

/** Kategoriya stikeri (twemoji SVG) — yuklanmasa null, karta harf bilan chiqadi */
async function loadSticker(emoji: string): Promise<string | null> {
  try {
    const res = await fetch(`https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/${twemojiCode(emoji)}.svg`, { cache: "force-cache", signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    return `data:image/svg+xml;base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

/**
 * GET /api/promo/vacancy/<slug>?f=square|story|og|post
 * post — kanal posti uchun oddiy rasm: faqat ish nomi, maosh, joylashuv, kompaniya (sayt nomi va odam chizmasi yo'q).
 * RLS: ommaga faqat faol vakansiya; qoralama — faqat boshqaruvchiga (cookie sessiyasi).
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // manzil: lotin, raqam va chiziqcha; kirill — faqat eski manzillar (0101 dan oldingi), yangisiga yo'naltiriladi
  let plain = slug;
  try {
    plain = decodeURIComponent(slug);
  } catch {
    return new Response("Not found", { status: 404 });
  }
  if (!/^[a-z0-9а-яёўқғҳ-]{1,160}$/i.test(plain)) return new Response("Not found", { status: 404 });
  // rasm chizish CPU talab qiladi: IP (/64) bo'yicha yumshoq limit (ijtimoiy tarmoq botlari keshdan oladi)
  const ipHash = subjectHash("ip", ipBucket(clientIp(req.headers)));
  if (!(await allowRate(`promo:ip:${ipHash}`, 120, 600))) return new Response("Too many requests", { status: 429, headers: { "Retry-After": "600" } });
  const vacancy = await getVacancyBySlug(slug);
  if (!vacancy) {
    // eski manzil (0101) — rasm ham yangi manzilga (kanal postlaridagi eski havolalar)
    const moved = await getVacancySlugRedirect(slug);
    if (!moved) return new Response("Not found", { status: 404 });
    const to = new URL(req.url);
    to.pathname = `/api/promo/vacancy/${moved}`;
    return Response.redirect(to, 308);
  }

  const f = new URL(req.url).searchParams.get("f");
  const cache = { "Cache-Control": vacancy.status === "active" ? "public, max-age=600, s-maxage=3600" : "private, no-store" };
  if (f === "post") {
    // kanal o'zbekcha: til cookie'ga bog'liq emas (CDN keshida boshqa til qolib ketmasin)
    const t = makeT("uz");
    const d = buildPromoData(vacancy, { t, tEnum: makeTEnum(t), locale: "uz", name: (row) => localizedName("uz", row) });
    // e'lon rasmi (AI, egasi so'ragan bo'lsa) — fon sifatida
    const photo = await getListingImageUrl("vacancy", vacancy.id);
    return postImageResponse({ kind: "vacancy", badge: t("bot.channel.vacancy_badge"), title: d.title, company: d.company, place: d.place, salary: d.salary, photo }, cache);
  }
  const format: PromoFormat = f === "story" || f === "og" ? f : "square";
  const tt = await getT();
  const data = buildPromoData(vacancy, tt);

  const text = [BRAND.name, data.title, data.company, data.categoryName, data.salary, data.place, data.schedule, ...data.tags, data.url, ...Object.values(data.labels)].join(" ");
  const [bold, semi, stickerSrc, logoSrc] = await Promise.all([loadFont(text, 800), loadFont(text, 600), loadSticker(promoTheme(data.categorySlug).emoji), brandMarkDataUri()]);
  const fonts = [
    ...(bold ? [{ name: "Manrope", data: bold, weight: 800 as const, style: "normal" as const }, { name: "Manrope", data: bold, weight: 700 as const, style: "normal" as const }] : []),
    ...(semi ? [{ name: "Manrope", data: semi, weight: 600 as const, style: "normal" as const }] : []),
  ];

  // kasbga mos kiyingan odam (chizma): har kasb doim bir xil ko'rinadi (urug' — kasb ID'si)
  const prof = vacancy.profession;
  const archetype = jobArchetype({ names: [prof?.name_en, prof?.name_ru, prof?.name_uz, vacancy.title], categorySlug: vacancy.category?.slug ?? null });
  const personSrc = personDataUri(archetype, prof?.id ?? vacancy.title);

  const size = PROMO_SIZES[format];
  return new ImageResponse(<PromoCard data={data} format={format} stickerSrc={stickerSrc} personSrc={personSrc} logoSrc={logoSrc} />, {
    ...size,
    fonts: fonts.length ? fonts : undefined,
    headers: cache,
  });
}
