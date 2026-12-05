import { SearchLanding, landingMetadata } from "@/features/seo-pages/search-landing";

/** /tajribasiz-ish — ommabop qidiruv sahifasi (matn va savol-javob: features/seo-pages/landings.ts) */
export const generateMetadata = () => landingMetadata("tajribasiz-ish");

export default function Page() {
  return <SearchLanding id="tajribasiz-ish" />;
}
