import { GoneListing } from "@/components/shared/gone-listing";

/** O'chirilgan yoki mavjud bo'lmagan vakansiya (kanal postidagi «Ariza berish» va h.k.) — xato emas, keyingi qadam */
export default function VacancyNotFound() {
  return <GoneListing kind="vacancy" />;
}
