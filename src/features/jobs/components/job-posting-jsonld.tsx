import { publicEnv } from "@/lib/env";
import type { Enums } from "@/types/database.types";
import { descriptionToHtml } from "../description";
import type { VacancyDetail } from "../types";
import { BRAND } from "@/config/brand";

const EMPLOYMENT: Record<Enums<"employment_type">, string> = {
  full_time: "FULL_TIME",
  part_time: "PART_TIME",
  permanent: "FULL_TIME",
  temporary: "TEMPORARY",
  shift: "FULL_TIME",
  remote: "FULL_TIME",
  freelance: "CONTRACTOR",
  internship: "INTERN",
};
const UNIT: Record<Enums<"salary_type">, string> = { monthly: "MONTH", daily: "DAY", hourly: "HOUR", piecework: "MONTH", negotiable: "MONTH" };
const EDUCATION: Record<Enums<"education_level">, string> = {
  secondary: "high school",
  vocational: "associate degree",
  incomplete_higher: "high school",
  higher: "bachelor degree",
  master: "postgraduate degree",
};

/** schema.org JobPosting (Google Jobs). Faqat faol va muddati o'tmagan vakansiya uchun. */
export function JobPostingJsonLd({ vacancy: v, privateEmployerLabel }: { vacancy: VacancyDetail; privateEmployerLabel: string }) {
  if (v.status !== "active" || v.is_expired) return null;
  const base = publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const url = `${base}/jobs/${v.slug}`;
  // Google tavsifni HTML'da kutadi (paragraf va ro'yxatlar saqlanadi); bo'sh bo'lsa — sarlavha
  const description = descriptionToHtml(v.description) || `<p>${v.title.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`;
  const hasSalary = !v.salary_negotiable && (v.salary_from || v.salary_to);
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: v.title,
    description,
    identifier: { "@type": "PropertyValue", name: BRAND.name, value: v.id },
    datePosted: v.published_at ?? v.created_at,
    validThrough: v.expires_at ?? undefined,
    employmentType: EMPLOYMENT[v.employment_type],
    url,
    // ariza uchun avval kirish kerak (Telegram/Google) — Google ta'rifidagi "oraliq qadamsiz ariza" emas (halol: false)
    directApply: false,
    hiringOrganization: {
      "@type": "Organization",
      // kompaniyasiz (jismoniy shaxs) ish beruvchi — sayt nomi emas, halol "Xususiy ish beruvchi"
      name: v.company?.name ?? privateEmployerLabel,
      sameAs: v.company?.website ?? undefined,
      logo: v.company?.logo_url ?? undefined,
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        streetAddress: v.address ?? undefined,
        addressLocality: v.district?.name_uz ?? v.region?.name_uz ?? undefined,
        addressRegion: v.region?.name_uz ?? undefined,
        addressCountry: "UZ",
      },
      geo: v.lat !== null && v.lng !== null ? { "@type": "GeoCoordinates", latitude: v.lat, longitude: v.lng } : undefined,
    },
    jobLocationType: v.is_remote ? "TELECOMMUTE" : undefined,
    applicantLocationRequirements: v.is_remote ? { "@type": "Country", name: "Uzbekistan" } : undefined,
    baseSalary: hasSalary
      ? {
          "@type": "MonetaryAmount",
          currency: "UZS",
          value: {
            "@type": "QuantitativeValue",
            minValue: v.salary_from ?? undefined,
            maxValue: v.salary_to ?? undefined,
            value: v.salary_from && v.salary_to && v.salary_from === v.salary_to ? v.salary_from : undefined,
            unitText: UNIT[v.salary_type],
          },
        }
      : undefined,
    experienceRequirements:
      v.experience_min_months > 0 ? { "@type": "OccupationalExperienceRequirements", monthsOfExperience: v.experience_min_months } : undefined,
    educationRequirements: v.education_min ? { "@type": "EducationalOccupationalCredential", credentialCategory: EDUCATION[v.education_min] } : undefined,
    skills: v.skills.length ? v.skills.map((s) => s.name_uz).join(", ") : undefined,
    industry: v.category?.name_uz ?? undefined,
  };
  // JSON.stringify undefined maydonlarni tashlab yuboradi; "<" ni escape qilamiz (script-ichi xavfsizligi)
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
