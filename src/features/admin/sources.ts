/**
 * Trafik manbalari jadvali (admin → Statistika): har kanal bo'yicha tashrifchilar va konversiyalar.
 * Tashrif — `landing` hodisasi (shu kirishning manbasi); konversiyalar — serverda `ib_src` bo'yicha belgilangan hodisalar.
 */
export const SOURCE_EVENTS = ["landing", "post_publish", "application_submit", "employer_register"] as const;

export interface SourceEventRow {
  name: string;
  props: unknown;
  profile_id: string | null;
  anon_id: string | null;
}

export interface SourceRow {
  src: string;
  /** noyob tashrifchilar (profil yoki anonim id) */
  visitors: number;
  /** kirishlar (sessiyalar) */
  sessions: number;
  posts: number;
  applications: number;
  employers: number;
}

/** O'lchov boshlanishidan oldingi konversiyalar (manbasi yozilmagan) */
export const UNKNOWN_SOURCE = "unknown";

function srcOf(props: unknown): string | null {
  if (!props || typeof props !== "object" || Array.isArray(props)) return null;
  const v = (props as Record<string, unknown>).src;
  return typeof v === "string" && v ? v : null;
}

export function aggregateSources(rows: SourceEventRow[]): SourceRow[] {
  const by = new Map<string, SourceRow & { ids: Set<string> }>();
  const get = (src: string) => {
    let r = by.get(src);
    if (!r) {
      r = { src, visitors: 0, sessions: 0, posts: 0, applications: 0, employers: 0, ids: new Set() };
      by.set(src, r);
    }
    return r;
  };
  for (const e of rows) {
    const src = srcOf(e.props);
    if (e.name === "landing") {
      if (!src) continue;
      const r = get(src);
      r.sessions += 1;
      const id = e.profile_id ?? e.anon_id;
      if (id) r.ids.add(id);
      continue;
    }
    const r = get(src ?? UNKNOWN_SOURCE);
    if (e.name === "post_publish") r.posts += 1;
    else if (e.name === "application_submit") r.applications += 1;
    else if (e.name === "employer_register") r.employers += 1;
  }
  return [...by.values()]
    .map(({ ids, ...r }) => ({ ...r, visitors: ids.size }))
    .sort((a, b) => {
      // "unknown" (eski ma'lumot) — doim oxirida
      if ((a.src === UNKNOWN_SOURCE) !== (b.src === UNKNOWN_SOURCE)) return a.src === UNKNOWN_SOURCE ? 1 : -1;
      return b.visitors - a.visitors || b.posts + b.applications + b.employers - (a.posts + a.applications + a.employers) || a.src.localeCompare(b.src);
    });
}
