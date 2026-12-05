import { SearchLanding, landingMetadata } from "@/features/seo-pages/search-landing";

/** /masofaviy-ish — ommabop qidiruv sahifasi (matn va savol-javob: features/seo-pages/landings.ts) */
export const generateMetadata = () => landingMetadata("masofaviy-ish");

export default function Page() {
  return <SearchLanding id="masofaviy-ish" />;
}
