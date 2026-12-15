import { GoneListing } from "@/components/shared/gone-listing";

/** O'chirilgan, yopilgan yoki mavjud bo'lmagan ishchi e'loni (kanal postidagi «Bog'lanish» va h.k.) — xato emas, keyingi qadam */
export default function ListingNotFound() {
  return <GoneListing kind="worker" />;
}
