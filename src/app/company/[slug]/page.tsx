import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getSession } from "@/features/auth/session";
import { getT } from "@/lib/i18n/server";
import { localeAlternates } from "@/lib/seo";
import { Shell } from "@/components/shared/shell";
import { getCompanyBySlug, getCompanySlugRedirect, getCompanyVacancies, getProfileRating } from "@/features/employer/queries";
import { CompanyPage } from "@/features/employer/components/company/company-page";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const [company, { t, locale }] = await Promise.all([getCompanyBySlug(slug), getT()]);
  if (!company) {
    // eski manzil (0101) — botlar metadata bosqichidayoq 308 oladi
    const moved = await getCompanySlugRedirect(slug);
    if (moved) permanentRedirect(`/company/${moved}`);
  }
  if (!company || company.is_blocked) return { title: t("common.errors.not_found"), robots: { index: false } };
  // Faol vakansiyasiz kompaniya sahifasi qidiruv tizimiga kiritilmaydi (bo'sh/sinov kompaniyalar indeksga tushmasin);
  // sahifa ochiq qoladi, havolalar kuzatiladi.
  const active = await getCompanyVacancies(company.id, 1);
  const title = t("employer.company.meta_title", { name: company.name });
  const description = company.about?.slice(0, 160) || t("employer.company.meta_description", { name: company.name });
  return {
    title,
    description,
    alternates: localeAlternates(`/company/${company.slug}`, locale),
    openGraph: { title, description, type: "profile", url: `/company/${company.slug}`, images: company.logo_url ? [{ url: company.logo_url }] : undefined },
    robots: active.length === 0 ? { index: false, follow: true } : undefined,
  };
}

/** /company/[slug] — ochiq kompaniya sahifasi (SEO). Yo'q yoki bloklangan bo'lsa 404. */
export default async function CompanyPublicPage({ params }: { params: Params }) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);
  if (!company) {
    const moved = await getCompanySlugRedirect(slug);
    if (moved) permanentRedirect(`/company/${moved}`);
  }
  if (!company || company.is_blocked) notFound();
  const [vacancies, rating, session] = await Promise.all([getCompanyVacancies(company.id), company.created_by ? getProfileRating(company.created_by) : Promise.resolve(null), getSession()]);
  return (
    <Shell>
      <CompanyPage company={company} vacancies={vacancies} rating={rating} canManage={!!session && session.companyId === company.id} />
    </Shell>
  );
}
