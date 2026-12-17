import { createElement } from "react";
import {
  Armchair,
  Baby,
  BookOpen,
  BrickWall,
  Briefcase,
  Camera,
  Car,
  CarTaxiFront,
  ChefHat,
  Code,
  Cpu,
  Droplets,
  Flame,
  GraduationCap,
  Hammer,
  HeartHandshake,
  HeartPulse,
  House,
  KeyRound,
  LayoutGrid,
  Monitor,
  Package,
  PaintRoller,
  PartyPopper,
  PawPrint,
  Scissors,
  Shield,
  Shirt,
  Snowflake,
  Sparkles,
  Stethoscope,
  Tag,
  Trees,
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
  // 0110
  car: Car,
  taxi: CarTaxiFront,
  shirt: Shirt,
  trees: Trees,
  heart: HeartHandshake,
  camera: Camera,
  code: Code,
  briefcase: Briefcase,
  // 0111 — bo'limlar va yangi turlar
  house: House,
  cpu: Cpu,
  "heart-pulse": HeartPulse,
  baby: Baby,
  "graduation-cap": GraduationCap,
  package: Package,
  paw: PawPrint,
  tag: Tag,
  shield: Shield,
  stethoscope: Stethoscope,
};

/** admin: tanlash mumkin bo'lgan belgilar */
export const MASTER_ICON_KEYS = Object.keys(ICONS);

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
