import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SERVICE_TRADES, serviceFromText, serviceListingHref, wantsJob, workerListingHref } from "./trade";

const SQL = readdirSync(join(process.cwd(), "supabase/migrations"))
  .filter((f) => f.endsWith(".sql"))
  .map((f) => readFileSync(join(process.cwd(), "supabase/migrations", f), "utf8"))
  .join("\n");

describe("«Ish qidiryapman» → «Xizmatlar» (ega, 2026-12-24: «men santexnikman — xizmat bo'lib joylansin»)", () => {
  it("har kasb tuguni bazada bor, har xizmat bo'limi — mavjud master_categories", () => {
    const masterSlugs = new Set(
      [...SQL.matchAll(/insert into public\.master_categories[^;]*;/g)].flatMap((m) => [...m[0].matchAll(/\(\s*'([a-z_]+)'/g)].map((x) => x[1]!)),
    );
    expect(masterSlugs.has("plumber")).toBe(true);
    for (const [prof, master] of Object.entries(SERVICE_TRADES)) {
      expect(SQL.includes(`'${prof}'`), prof).toBe(true);
      expect(masterSlugs.has(master), `${prof} → ${master}`).toBe(true);
    }
  });

  it("usta kasblari bor, ishga kiradigan kasblar yo'q", () => {
    expect(SERVICE_TRADES["plumber-plumber"]).toBe("plumber");
    expect(SERVICE_TRADES["electrician-electrician"]).toBe("electric");
    expect(SERVICE_TRADES["construction-tiler"]).toBe("repair");
    for (const job of ["sales-sales-assistant", "driver-driver", "cleaning-cleaner", "construction-builder", "sewing-seamstress", "electrician-industrial-electrician"]) {
      expect(SERVICE_TRADES[job], job).toBeUndefined();
    }
  });

  it("o'zi yozgan kasb: aniq usta — bo'lim; zavod, idora, savdo va boshqa kasblar — null", () => {
    expect(serviceFromText("Santexnikman")).toBe("plumber");
    expect(serviceFromText("сантехник")).toBe("plumber");
    expect(serviceFromText("elektrik")).toBe("electric");
    expect(serviceFromText("konditsioner ustasi")).toBe("ac");
    expect(serviceFromText("kafel ustasi")).toBe("repair");
    expect(serviceFromText("Avtomexanik")).toBe("auto");
    for (const job of ["Sanoat elektrigi", "Kompyuter operatori", "Sotuvchi", "qorovul", "Oshpaz", "Kotib", "Paxta terimchisi", "ab"]) {
      expect(serviceFromText(job), job).toBeNull();
    }
  });

  it("xizmat yozayotgan odam ish qidirsa — taniladi (lotin, kirill, rus)", () => {
    for (const t of ["ish kerak qorovul", "иш керак", "ishga kiraman", "Ish qidiryapman", "ищу работу", "нужна работа"]) expect(wantsJob(t), t).toBe(true);
    for (const t of ["santexnik xizmati", "kran tuzataman", "ремонтные работы", "Коровул еки супурувчи", ""]) expect(wantsJob(t), t).toBe(false);
  });

  it("havolalar", () => {
    expect(serviceListingHref("plumber")).toBe("/ustalar/elon?k=plumber&from=worker");
    expect(serviceListingHref("ac", true)).toBe("/ustalar/elon?k=ac&from=worker&w=new");
    expect(workerListingHref()).toBe("/post/worker?keep=1");
    expect(workerListingHref(true)).toBe("/post/worker?new=1&keep=1");
  });
});
