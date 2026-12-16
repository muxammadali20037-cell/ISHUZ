import { createElement } from "react";
import {
  Armchair,
  BookOpen,
  BrickWall,
  ChefHat,
  Droplets,
  Flame,
  Hammer,
  KeyRound,
  LayoutGrid,
  Monitor,
  PaintRoller,
  PartyPopper,
  Scissors,
  Snowflake,
  Sparkles,
  Truck,
  WashingMachine,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** master_categories.icon → lucide belgisi (ma'lumotnomada nom saqlanadi; nomi noma'lum bo'lsa — kalit) */
const ICONS: Record<string, LucideIcon> = {
  snowflake: Snowflake,
  droplets: Droplets,
  zap: Zap,
  washing: WashingMachine,
  hammer: Hammer,
  paint: PaintRoller,
  brick: BrickWall,
  flame: Flame,
  key: KeyRound,
  truck: Truck,
  armchair: Armchair,
  grid: LayoutGrid,
  wrench: Wrench,
  // 0109 — yangi xizmat turlari
  monitor: Monitor,
  sparkles: Sparkles,
  chef: ChefHat,
  party: PartyPopper,
  scissors: Scissors,
  book: BookOpen,
};

export function CategoryIcon({
  icon,
  className,
}: {
  icon: string;
  className?: string;
}) {
  // belgi jadvaldan olinadi (har chizishda yangi komponent yaratilmaydi)
  return createElement(ICONS[icon] ?? Wrench, {
    className: cn("size-6", className),
    "aria-hidden": true,
  });
}
