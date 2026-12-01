import { getJobsFilterRefs } from "../queries";
import { FiltersBar } from "./filters-bar";
import { JobsSearchBar } from "./jobs-search-bar";

/** /jobs yuqori qismi (layout'da — natijalar yuklanayotganda ham ko'rinib turadi). h1 — sahifada (soha/hududga qarab) */
export async function JobsHeader() {
  const refs = await getJobsFilterRefs();
  return (
    <div className="space-y-3">
      <JobsSearchBar />
      <FiltersBar refs={refs} />
    </div>
  );
}
