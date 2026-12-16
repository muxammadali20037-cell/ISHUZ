import { jobArchetype } from "@/lib/job-art/archetype";
import type { Archetype } from "@/lib/job-art/person";

/**
 * E'lon rasmi uchun so'rov (ingliz tilida — rasm modellari shunda aniqroq). E'londan avtomatik: kasb (inglizcha nomi bo'lsa —
 * shu, bo'lmasa sarlavha), kasb turi (archetype — kiyim va ish joyi) va e'lon turi. Rasmda HECH QANDAY yozuv bo'lmaydi:
 * matn (kasb, maosh, joy) ustiga o'zimiz shablon bilan yozamiz — AI harflarni (ayniqsa o'zbekcha) xato chizadi.
 * Kompozitsiya: asosiy obyekt o'ng tomonda, chap tomon — matn uchun tinch fon. Bolalar, brend va real shaxslar yo'q.
 * Ishchi e'lonida kameraga qaragan portret yo'q (rasm belgisiz ko'rsatiladi — kimningdir surati deb o'ylanmasin).
 */
const SCENES: Record<Archetype, string> = {
  doctor: "a doctor in a white coat in a bright modern clinic",
  nurse: "a nurse in medical scrubs in a clean hospital corridor",
  lab: "a specialist in a lab coat working in a modern laboratory or pharmacy",
  chef: "a cook in a white chef jacket preparing food in a professional restaurant kitchen",
  waiter: "a waiter in a neat uniform serving in a cozy modern restaurant",
  barista: "a barista making coffee behind the counter of a modern coffee shop",
  seller: "a shop assistant arranging goods in a bright modern retail store",
  cashier: "a cashier at the checkout of a clean modern supermarket",
  driver: "a professional driver standing beside a clean modern car on a city street",
  courier: "a delivery courier with a delivery bag next to a scooter on a city street",
  builder: "a construction worker in a hard hat and safety vest at a construction site",
  engineer: "an engineer in a hard hat reviewing plans at an industrial site",
  welder: "a welder in protective gear working in a workshop with sparks",
  electrician: "an electrician in work clothes working on an electrical panel",
  plumber: "a plumber in work clothes fixing pipes in a modern bathroom",
  mechanic: "an auto mechanic in overalls working in a clean car service garage",
  technician: "a repair technician fixing an office printer or electronic device at a workbench in a small service center, with screwdrivers, spare parts and opened equipment",
  factory: "a worker in a uniform operating equipment in a modern factory",
  miner: "a worker in a hard hat and protective clothing at an industrial site",
  warehouse: "a warehouse worker in a safety vest among shelves with boxes",
  cleaner: "a cleaner in a neat uniform with cleaning equipment in a bright modern office",
  security: "a security guard in a uniform at the entrance of a modern building",
  teacher: "a teacher in a bright modern classroom",
  nanny: "a caring caregiver tidying a bright cozy playroom with toys",
  office: "an office employee working at a laptop in a bright modern office",
  it: "a software specialist working at a computer with two monitors in a modern office",
  callcenter: "a call center operator with a headset at a modern workstation",
  hotel: "a receptionist at the front desk of a modern hotel lobby",
  barber: "a barber with clippers in a stylish modern barbershop",
  beauty: "a beauty specialist with professional tools in a clean modern beauty salon",
  tailor: "a tailor working at a sewing machine in a bright tailoring workshop",
  farmer: "a farm worker in a green field or orchard on a sunny day",
  creative: "a designer working at a creative studio desk",
  artisan: "a craftsman working with tools in a woodworking workshop",
  generic: "a professional worker at a modern workplace",
};

/** Usta e'loni (0089): xizmat kategoriyasi bo'yicha sahna — uy sharoitidagi ish va asboblar */
const MASTER_SCENES: Record<string, string> = {
  ac: "an air conditioning technician servicing a wall-mounted split air conditioner in a bright apartment",
  plumber: SCENES.plumber,
  electric: SCENES.electrician,
  appliance: "a home appliance repair technician fixing a washing machine in a bright modern home",
  repair: "a renovation worker laying tiles and finishing walls in an apartment under renovation",
  painter: "a painter with a paint roller painting a wall in a bright room",
  builder: SCENES.builder,
  welder: SCENES.welder,
  locksmith: "a locksmith installing a new lock on a wooden front door",
  moving: "movers carrying cardboard boxes and furniture into a small cargo van",
  furniture: "a furniture assembler assembling a wooden wardrobe in a bright room",
  other: "a handyman with an open toolbox doing small home repairs in a bright apartment",
  // 0109 — yangi xizmat turlari
  computer: SCENES.technician,
  cleaning: "a professional cleaner with cleaning equipment tidying a bright modern apartment",
  catering: "a catering cook arranging a festive buffet table with Uzbek dishes and plov in a banquet hall",
  events: "a beautifully decorated Uzbek wedding hall with flowers, lights and festive tables",
  beauty: "a beauty specialist with professional tools in a clean modern beauty salon",
  tutor: "a tutor explaining a lesson at a desk with books and a notebook in a bright study room",
  // 0110
  auto: SCENES.mechanic,
  transport: SCENES.driver,
  tailor: SCENES.tailor,
  garden: "a gardener trimming bushes and caring for plants in a green courtyard garden on a sunny day",
  care: SCENES.nanny,
  photo: "a photographer with a professional camera and lighting at a bright photo studio",
  digital: "a designer working on a laptop with a large monitor at a modern creative studio desk",
  business: SCENES.office,
};

export interface ListingImageInput {
  /** master — usta e'loni (0089): sahna `masterCategory` bo'yicha */
  kind: "vacancy" | "worker" | "master";
  masterCategory?: string | null;
  /** kasbning nomlari (inglizcha birinchi), sarlavha — kasb turini aniqlash uchun */
  names: (string | null | undefined)[];
  categorySlug?: string | null;
  /**
   * Rasmdagi odam kim (ega, 2026-12-16: "erkak bo'lsa erkak, ayol bo'lsa ayol"): ishchi/usta e'lonida — e'lon egasining jinsi,
   * vakansiyada — talab qilingan jins. `none` — odamsiz (umumiy kasb rasmi: uni erkak ham, ayol ham oladi). Noma'lum — null.
   */
  gender?: "male" | "female" | "none" | null;
}

function clean(s: string): string {
  // so'rovga faqat oddiy harflar: tirnoq va boshqa belgilar so'rovni buzmasin
  return s.replace(/[^\p{L}\p{N} ,.'-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

export function buildListingImagePrompt(input: ListingImageInput): string {
  const archetype = jobArchetype({ names: input.names, categorySlug: input.categorySlug ?? null });
  const job = clean(input.names.find((n) => n && n.trim()) ?? "") || "worker";
  const scene = (input.kind === "master" && input.masterCategory ? MASTER_SCENES[input.masterCategory] : undefined) ?? SCENES[archetype];
  // ishchi e'loni: rasm belgisiz ko'rsatiladi (ega, 2026-11-22) — shuning uchun kameraga qaragan "portret" yo'q, aks holda
  // ish beruvchi uni e'lon egasining o'z surati deb o'ylashi mumkin. Ish joyi va asboblari; odam — faqat orqadan/uzoqdan
  const person = input.gender === "male" ? "man" : input.gender === "female" ? "woman" : null;
  const modest = input.gender === "female" ? " She is dressed modestly in work clothes suitable for this job." : "";
  let who: string;
  if (input.gender === "none") {
    // umumiy kasb rasmi — kim olsa ham mos bo'lsin: odam umuman yo'q
    who = "Show only the workplace, equipment and tools of this profession. No people at all: no person, no face, no hands, no silhouette.";
  } else if (input.kind !== "vacancy") {
    who = person
      ? `The only person in the frame is one adult Central Asian ${person}, busy at work, seen from the side or from behind with the face turned away or out of focus, so the image never looks like a photo of a specific person.${modest} Never show a ${person === "man" ? "woman" : "man"}.`
      : "Focus on the workplace and the tools of this profession. No portrait and no close-up face: if a person is visible, show them only from behind or far away, busy at work, so the image never looks like a photo of a specific person.";
  } else {
    who = person
      ? `The workplace of this job with one adult Central Asian ${person} employee busy at work.${modest}`
      : "The workplace of this job with an adult Central Asian employee busy at work.";
  }
  return [
    `Photorealistic, high-quality commercial photograph for a job advertisement in Uzbekistan. Job: ${job}.`,
    input.gender === "none" ? `Setting: the typical workplace of ${scene}. ${who}` : `Scene: ${scene}. ${who}`,
    "Composition: the main subject on the right half of the frame; the left half is a calm, softly blurred background with space for text.",
    "Natural soft daylight, shallow depth of field, clean, modern and trustworthy look, landscape 3:2.",
    `${input.gender === "none" ? "" : "Modest professional clothing. Adults only. "}Strictly no text, no letters, no numbers, no logos, no brand names, no watermarks, no signs with writing.`,
  ].join(" ");
}
