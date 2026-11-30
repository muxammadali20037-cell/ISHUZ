/**
 * Ma'lumot hali kam bo'lganda (e'lonlar oz) ko'rsatiladigan "ommabop" kasblar tartibi: O'zbekistonda eng ko'p
 * uchraydigan, tajriba talab qilmaydigan ishlar birinchi (ega, 2026-11-30: avval daraxt tartibi bo'yicha «Konchi (shaxtyor)»,
 * «Optik tola montajchisi» birinchi chiqardi). Nomlar — profession_nodes.name_uz bilan aynan bir xil; ro'yxatda yo'q
 * ommabop kasblar — keyin, alifbo bo'yicha. Haqiqiy e'lon sonlari bo'lsa (ko'p uchraydiganlar) — ular baribir oldinda.
 */
export const COMMON_PROFESSIONS: readonly string[] = [
  "Sotuvchi",
  "Haydovchi",
  "Oshpaz",
  "Kassir",
  "Ofitsiant",
  "Quruvchi",
  "Farrosh",
  "Qo'riqchi",
  "Ovqat yetkazib beruvchi",
  "Yuklovchi",
  "Tikuvchi",
  "Omborchi",
  "Buxgalter",
  "Call-markaz operatori",
  "Sotuvchi-konsultant",
  "Elektrik",
  "Santexnik",
  "Payvandchi",
  "Sartarosh",
  "Enaga",
  "Tarbiyachi",
  "Hamshira",
  "Administrator",
  "Savdo agenti",
  "Taksi haydovchisi",
  "Kunlik ish (mardikor)",
  "Ishlab chiqarish ishchisi",
  "Idish yuvuvchi",
  "Oshpaz yordamchisi",
  "Avtomexanik",
];

const RANK = new Map(COMMON_PROFESSIONS.map((n, i) => [n, i]));

export function byCommonness<T extends { name_uz: string }>(a: T, b: T): number {
  const ra = RANK.get(a.name_uz) ?? Number.MAX_SAFE_INTEGER;
  const rb = RANK.get(b.name_uz) ?? Number.MAX_SAFE_INTEGER;
  return ra !== rb ? ra - rb : a.name_uz.localeCompare(b.name_uz, "uz");
}
