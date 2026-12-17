import type { Permission } from "./permissions";
import type { SidebarCounts } from "./queries/dashboard";

export type NavIcon =
  | "dashboard"
  | "analytics"
  | "users"
  | "workers"
  | "employers"
  | "verifications"
  | "vacancies"
  | "reports"
  | "feedback"
  | "reviews"
  | "categories"
  | "professions"
  | "skills"
  | "regions"
  | "notifications"
  | "telegram"
  | "audit"
  | "settings"
  | "payments"
  | "search"
  | "moderation"
  | "matching"
  | "queues"
  | "security"
  | "home"
  | "entry"
  | "account"
  | "masters"
  | "demo"
  | "stories";

export interface NavItem {
  href: string;
  /** admin.nav.<key> */
  key: string;
  icon: NavIcon;
  /** Ko'rinishi uchun kerak ruxsat (yo'q bo'lsa hamma admin ko'radi) */
  perm?: Permission;
  badge?: keyof SidebarCounts;
  exact?: boolean;
}

export interface NavGroup {
  /** admin.nav_groups.<key> */
  key: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    key: "overview",
    items: [
      { href: "/admin", key: "dashboard", icon: "dashboard", exact: true },
      { href: "/admin/analytics", key: "analytics", icon: "analytics", perm: "analytics.view" },
    ],
  },
  {
    key: "people",
    items: [
      { href: "/admin/users", key: "users", icon: "users", perm: "users.view" },
      { href: "/admin/workers", key: "workers", icon: "workers", perm: "workers.view" },
      { href: "/admin/employers", key: "employers", icon: "employers", perm: "employers.view" },
      { href: "/admin/verifications", key: "verifications", icon: "verifications", perm: "employers.verify", badge: "verifications" },
    ],
  },
  {
    key: "content",
    items: [
      { href: "/admin/home", key: "home", icon: "home", perm: "settings.manage" },
      { href: "/admin/hikoyalar", key: "stories", icon: "stories", perm: "settings.manage" },
      { href: "/admin/entry", key: "entry", icon: "entry", perm: "settings.manage" },
      { href: "/admin/moderation", key: "moderation", icon: "moderation", perm: "vacancies.moderate" },
      { href: "/admin/vacancies", key: "vacancies", icon: "vacancies", perm: "vacancies.view", badge: "vacancies" },
      { href: "/admin/ustalar", key: "masters", icon: "masters", perm: "vacancies.moderate" },
      { href: "/admin/namuna", key: "demo", icon: "demo", perm: "vacancies.moderate" },
      { href: "/admin/reports", key: "reports", icon: "reports", perm: "reports.view", badge: "reports" },
      { href: "/admin/feedback", key: "feedback", icon: "feedback", perm: "reports.view", badge: "feedback" },
      { href: "/admin/reviews", key: "reviews", icon: "reviews", badge: "reviews" },
    ],
  },
  {
    key: "reference",
    items: [
      { href: "/admin/categories", key: "categories", icon: "categories", perm: "categories.manage" },
      { href: "/admin/professions", key: "professions", icon: "professions", perm: "categories.manage" },
      // 0111 — xizmatlar katalogi va qidiruv statistikasi (AI xatosini tuzatish)
      { href: "/admin/xizmatlar", key: "services_catalog", icon: "masters", perm: "categories.manage", exact: true },
      { href: "/admin/xizmatlar/qidiruv", key: "services_search", icon: "search", perm: "categories.manage" },
      { href: "/admin/skills", key: "skills", icon: "skills", perm: "skills.manage" },
      { href: "/admin/regions", key: "regions", icon: "regions", perm: "regions.manage" },
      { href: "/admin/search", key: "search", icon: "search", perm: "analytics.view" },
    ],
  },
  {
    key: "system",
    items: [
      { href: "/admin/matching", key: "matching", icon: "matching", perm: "analytics.view" },
      { href: "/admin/queues", key: "queues", icon: "queues", perm: "audit.view" },
      { href: "/admin/notifications", key: "notifications", icon: "notifications", perm: "notifications.broadcast" },
      { href: "/admin/telegram", key: "telegram", icon: "telegram", perm: "notifications.broadcast" },
      { href: "/admin/payments", key: "payments", icon: "payments", perm: "settings.manage" },
      { href: "/admin/audit", key: "audit", icon: "audit", perm: "audit.view" },
      { href: "/admin/security", key: "security", icon: "security", perm: "security.view" },
      { href: "/admin/settings", key: "settings", icon: "settings" },
      // har bir admin — o'z kirish usullari (zaxira email + parol)
      { href: "/admin/account", key: "account", icon: "account" },
    ],
  },
];
