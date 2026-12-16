/**
 * Usta e'loni (ega, 2026-11-17: "kategoriyani tanladi — ikkinchi oyna ochilsin, xizmatini tanlasin"): har kategoriya uchun
 * keng tarqalgan xizmatlar ro'yxati (nomlari — masters.svc.<kategoriya>.<kalit>). Ro'yxatda yo'q xizmat — o'zi yozadi.
 * "other" kategoriyasida ro'yxat yo'q (faqat yoziladi).
 */
export const MASTER_SERVICE_KEYS: Record<string, readonly string[]> = {
  ac: ["install", "clean", "freon", "repair", "dismantle"],
  plumber: ["pipes", "taps", "toilet", "sewer", "heater", "leak"],
  electric: ["wiring", "sockets", "lights", "panel", "fault"],
  appliance: ["washer", "fridge", "stove", "tv", "small"],
  repair: ["flat", "tiles", "drywall", "plaster", "floor", "doors"],
  painter: ["walls", "ceiling", "facade", "wallpaper"],
  builder: ["brick", "concrete", "roof", "foundation", "small"],
  welder: ["gates", "frames", "canopy", "welding"],
  locksmith: ["open", "replace", "install", "keys"],
  moving: ["flat", "office", "city", "intercity", "loaders"],
  furniture: ["assembly", "disassembly", "kitchen", "wardrobe", "repair"],
  // 0109–0110 — barcha keng tarqalgan xizmatlar (ega, 2026-12-16: "hamma xizmatlar kirsin")
  computer: ["printer", "cartridge", "pc", "laptop", "phone", "windows", "network", "cctv"],
  cleaning: ["flat", "office", "after_repair", "carpet", "sofa", "windows", "disinfection"],
  catering: ["plov", "buffet", "home_cook", "cakes", "lunch", "national"],
  events: ["host", "decor", "music", "dj", "karnay", "kids", "rent"],
  photo: ["wedding", "session", "product", "edit", "drone", "reels"],
  beauty: ["hair", "barber", "makeup", "nails", "brows", "massage", "bride"],
  tutor: ["english", "russian", "math", "school", "exams", "coding", "music", "sport"],
  auto: ["mechanic", "electric", "tires", "diagnostics", "body", "wash", "gas", "tow"],
  transport: ["taxi", "driver", "airport", "intercity", "school", "wedding"],
  tailor: ["sew", "alter", "national", "curtains", "shoes"],
  garden: ["lawn", "trees", "planting", "irrigation", "yard", "landscape"],
  care: ["nanny", "elderly", "nurse", "patient", "housekeeper", "pets"],
  digital: ["site", "logo", "smm", "target", "bot", "apps", "copy"],
  business: ["accounting", "legal", "docs", "translate", "notary", "realty", "plan"],
  other: [],
};

export function masterServiceKeys(categorySlug: string): readonly string[] {
  return MASTER_SERVICE_KEYS[categorySlug] ?? [];
}
