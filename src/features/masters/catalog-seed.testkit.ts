import fs from "node:fs";
import path from "node:path";
import type { CatalogService } from "./catalog";

/**
 * Testlar uchun: xizmatlar katalogi 0111 migratsiyasidagi ro'yxatdan o'qiladi (bitta manba — baza; kodda nusxa yo'q).
 * id va category_id — "tur.xizmat" va tur slug'i.
 */
export function loadSeed(): (CatalogService & { category: string })[] {
  const sql = fs.readFileSync(path.join(__dirname, "../../../supabase/migrations/0111_service_catalog.sql"), "utf8");
  const start = sql.indexOf("insert into public.master_services");
  const body = sql.slice(sql.indexOf("from (values", start) + "from (values".length, sql.indexOf(") as v (category, slug", start));
  const rows: (CatalogService & { category: string })[] = [];
  for (const line of body.split("\n")) {
    const m = line.trim();
    if (!m.startsWith("(")) continue;
    const vals: unknown[] = [];
    let i = 1;
    while (i < m.length) {
      const ch = m[i]!;
      if (ch === "'") {
        let s = "";
        i++;
        while (i < m.length) {
          if (m[i] === "'" && m[i + 1] === "'") {
            s += "'";
            i += 2;
          } else if (m[i] === "'") {
            i++;
            break;
          } else s += m[i++];
        }
        if (m.startsWith("::text[]", i)) {
          vals.push([]);
          i += "::text[]".length;
        } else vals.push(s);
      } else if (m.startsWith("array[", i)) {
        const end = m.indexOf("]::text[]", i);
        vals.push([...m.slice(i + 6, end).matchAll(/'((?:[^']|'')*)'/g)].map((x) => x[1]!.replace(/''/g, "'")));
        i = end + "]::text[]".length;
      } else if (/[0-9a-z]/.test(ch)) {
        const mm = /^[0-9a-z]+/.exec(m.slice(i))![0];
        vals.push(mm === "true" ? true : mm === "false" ? false : Number(mm));
        i += mm.length;
      } else i++;
    }
    const [category, slug, name_uz, name_ru, name_en, name_oz, frequency, licensed, synonyms, sort_order] = vals as [
      string, string, string, string, string, string, CatalogService["frequency"], boolean, string[], number,
    ];
    rows.push({ id: `${category}.${slug}`, category_id: category, category, slug, name_uz, name_ru, name_en, name_oz, frequency, licensed, synonyms, sort_order });
  }
  return rows;
}

