import { SearchLanding, landingMetadata } from "@/features/seo-pages/search-landing";

/** /yarim-kunlik-ish — ommabop qidiruv sahifasi (matn va savol-javob: features/seo-pages/landings.ts) */
export const generateMetadata = () => landingMetadata("yarim-kunlik-ish");

export default function Page() {
  return <SearchLanding id="yarim-kunlik-ish" />;
}
