import type { ReactNode } from "react";
import { Shell } from "@/components/shared/shell";

/** Davlat bazasidagi vakansiyalar (ish.mehnat.uz) — oddiy sahifa qobig'i (yuqori panel, menyu) */
export default function GovLayout({ children }: { children: ReactNode }) {
  return <Shell>{children}</Shell>;
}
