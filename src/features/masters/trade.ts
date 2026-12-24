import { normalizeText } from "@/features/search/understand";
import { masterCategoryScore } from "./understand";

/**
 * «Ish qidiryapman» ↔ «Xizmatlar» (ega, 2026-12-24: «oddiy ish kerak deb e'lon joylaydi-ku; xizmat joylamoqchi bo'lsa —
 * avtomat xizmatga o'tib ketsin: masalan, men santexnikman — xizmat bo'lib joylansin; ikkalasini bir-biri bilan bog'la»).
 *
 * Kasb egasi odatda o'zi buyurtma oladigan kasblar (santexnik, elektrik, konditsioner, mebel, kafelchi, avto usta…) — kasb
 * daraxti tuguni (profession_nodes.slug) → xizmat bo'limi (master_categories.slug). Ro'yxat qo'lda tanlangan: kalit so'z bilan
 * aniqlash zavod va idora kasblarini ham ilib ketardi («Sanoat elektrigi», «Kompyuter operatori»). Ishga kiradigan kasblar
 * (sotuvchi, haydovchi, oshpaz, farrosh, qorovul, tikuvchi, quruvchi…) — bu yerda yo'q: ular «Ish qidiryapman»da qoladi.
 */
export const SERVICE_TRADES: Readonly<Record<string, string>> = {
  // plumber
  "plumber-boiler-technician": "plumber",
  "plumber-building-plumber": "plumber",
  "plumber-drain-cleaning-technician": "plumber",
  "plumber-emergency-plumber": "plumber",
  "plumber-fixture-installer": "plumber",
  "plumber-heating-technician": "plumber",
  "plumber-plumber": "plumber",
  "plumber-pump-installer": "plumber",
  "plumber-radiator-installer": "plumber",
  "plumber-sewer-technician": "plumber",
  "plumber-shower-cabin-installer": "plumber",
  "plumber-underfloor-heating-installer": "plumber",
  "plumber-water-filter-installer": "plumber",
  "plumber-water-heater-technician": "plumber",
  "plumber-water-meter-installer": "plumber",
  "plumber-water-supply-plumber": "plumber",
  "plumber-pool-equipment-installer": "plumber",
  // electric
  "electrician-electrician": "electric",
  "electrician-residential-electrician": "electric",
  "electrician-electricity-meter-installer": "electric",
  "electrician-lighting-installer": "electric",
  "electrician-plumber": "electric",
  "electrician-smart-home-installer": "electric",
  "electrician-ups-stabilizer-technician": "electric",
  "electrician-electrical-installer": "electric",
  // security
  "electrician-alarm-system-installer": "security",
  "electrician-cctv-installer": "security",
  "electrician-intercom-installer": "security",
  "cleaning-pest-control-technician": "security",
  // appliance
  "craftsman-appliance-repair-technician": "appliance",
  "craftsman-dishwasher-technician": "appliance",
  "craftsman-gas-stove-technician": "appliance",
  "craftsman-oven-microwave-technician": "appliance",
  "craftsman-refrigerator-technician": "appliance",
  "craftsman-small-appliance-technician": "appliance",
  "craftsman-tv-repair-technician": "appliance",
  "craftsman-vacuum-cleaner-technician": "appliance",
  "craftsman-washing-machine-technician": "appliance",
  "electrician-power-tool-repair-technician": "appliance",
  "electrician-audio-equipment-repair": "appliance",
  "electrician-electronics-technician": "appliance",
  "craftsman-board-level-repair-technician": "appliance",
  // ac
  "craftsman-a-c-installer": "ac",
  "craftsman-hvac-technician": "ac",
  // computer
  "craftsman-computer-repair-technician": "computer",
  "craftsman-data-recovery-specialist": "computer",
  "craftsman-laptop-repair-technician": "computer",
  "craftsman-phone-repair-technician": "computer",
  "craftsman-phone-software-technician": "computer",
  "craftsman-printer-office-equipment-technician": "computer",
  "craftsman-screen-replacement-technician": "computer",
  "craftsman-game-console-repair": "computer",
  // furniture
  "craftsman-cabinet-furniture-assembler": "furniture",
  "craftsman-furniture-maker": "furniture",
  "craftsman-furniture-restorer": "furniture",
  "craftsman-kitchen-furniture-maker": "furniture",
  "craftsman-sliding-wardrobe-maker": "furniture",
  "craftsman-upholsterer": "furniture",
  // locksmith
  "craftsman-key-cutter": "locksmith",
  "craftsman-lock-opening-specialist": "locksmith",
  // repair
  "craftsman-handyman": "repair",
  "construction-tiler": "repair",
  "construction-porcelain-mosaic-tiler": "repair",
  "construction-plasterer": "repair",
  "construction-decorative-plaster-specialist": "repair",
  "construction-machine-plastering-specialist": "repair",
  "construction-drywall-installer": "repair",
  "construction-finishing-master": "repair",
  "construction-flooring-installer": "repair",
  "construction-putty-specialist": "repair",
  "construction-screed-layer": "repair",
  "construction-self-leveling-floor-installer": "repair",
  "construction-stretch-ceiling-installer": "repair",
  "construction-window-door-installer": "repair",
  "construction-aluminium-pvc-window-fabricator": "repair",
  "craftsman-blinds-installer": "repair",
  // painter
  "construction-painter": "painter",
  "construction-wallpaper-hanger": "painter",
  "construction-facade-worker": "painter",
  // welder
  "construction-welder": "welder",
  "construction-arc-mma-welder": "welder",
  "construction-tig-welder": "welder",
  "construction-mig-mag-welder": "welder",
  "construction-steel-door-installer": "welder",
  // builder
  "construction-roofer": "builder",
  "construction-metal-roofing-installer": "builder",
  "construction-soft-roofing-installer": "builder",
  "construction-stove-fireplace-mason": "builder",
  // auto
  "auto-service-car-mechanic": "auto",
  "auto-service-auto-electrician": "auto",
  "auto-service-body-repair-technician": "auto",
  "auto-service-chassis-suspension-mechanic": "auto",
  "auto-service-tire-technician": "auto",
  "auto-service-car-painter": "auto",
  "auto-service-cng-lpg-equipment-technician": "auto",
  "auto-service-car-diagnostics-technician": "auto",
  "auto-service-automatic-gearbox-specialist": "auto",
  "auto-service-engine-specialist": "auto",
  "auto-service-wrap-tint-installer": "auto",
  "auto-service-detailer": "auto",
  "auto-service-auto-glass-technician": "auto",
  "auto-service-battery-technician": "auto",
  "auto-service-starter-alternator-specialist": "auto",
  "auto-service-car-polisher": "auto",
  "auto-service-wheel-alignment-technician": "auto",
  // cleaning
  "cleaning-carpet-cleaner": "cleaning",
  "cleaning-professional-cleaner": "cleaning",
  "cleaning-deep-cleaning-specialist": "cleaning",
  "cleaning-upholstery-cleaner": "cleaning",
  "cleaning-post-renovation-cleaner": "cleaning",
};

/** o'z so'zi bilan yozilgan kasb (ro'yxatda yo'q) — faqat aniq usta kasblari, ishonchli moslik bilan */
const TEXT_TRADES = ["plumber", "electric", "ac", "appliance", "computer", "furniture", "locksmith", "repair", "painter", "welder", "auto"] as const;
/** bular bor gap — ishga kirish (zavod, idora, savdo): xizmatga o'tkazilmaydi */
const JOB_WORDS = /\b(operator\w*|muhandis\w*|inzhener\w*|injener\w*|sotuvchi\w*|prodav\w*|menejer\w*|menedzher\w*|administrator\w*|yordamchi\w*|o'qituvchi\w*|oqituvchi\w*|laborant\w*|nazoratchi\w*|loyihachi\w*|dizayner\w*|haydovchi\w*|sanoat\w*|stansiya\w*|zavod\w*|fabrika\w*|sex\w*|konveyer\w*|navbatchi\w*)\b/i;

/** o'zi yozgan kasb nomidan xizmat bo'limi (yoki null) */
export function serviceFromText(text: string): string | null {
  const s = text.trim();
  if (s.length < 3 || JOB_WORDS.test(s)) return null;
  const { category, score } = masterCategoryScore(s, TEXT_TRADES);
  return category && score >= 2.5 ? category : null;
}

/** xizmat e'loniga o'tish havolasi: bo'lim oldindan tanlangan; «Ish qidiryapman»dan kelganini bildiradi (w=new — «yana bitta e'lon»dan) */
export function serviceListingHref(category: string, newListing = false): string {
  return `/ustalar/elon?${new URLSearchParams({ k: category, from: "worker", ...(newListing ? { w: "new" } : {}) }).toString()}`;
}

/** xizmat e'lonidan «Ish qidiryapman»ga — bu safar xizmatga qayta o'tkazilmaydi */
export function workerListingHref(newListing = false): string {
  return newListing ? "/post/worker?new=1&keep=1" : "/post/worker?keep=1";
}

/** xizmat yozayotgan odam aslida ish qidiryapti: «ish kerak», «ishga kiraman», «ищу работу», «нужна работа» (lotin/kirill) */
const WANTS_JOB = /\b(ish (kerak|kere|kerek|qidir|izla|topish|topib)|ishga (kir|olin|qabul|joylash|olish)|ish(ch)?u rabot|rabot\w* nu(zh|j)|nu(zh|j)n\w* rabot)/;
export function wantsJob(text: string): boolean {
  return WANTS_JOB.test(normalizeText(text));
}
