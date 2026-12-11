import { ANDROID_APP } from "./app-platform";

/**
 * Android ilova (TWA) ochilishi — tezkor birinchi kadr (ega, 2026-12-12: "boshida kirishda shu oyna [ilova logotipi]
 * turmasin, srazi 1 sekundda kirsin ilovaga").
 *
 * Ilova ekrani (logotip) sahifa birinchi marta chizilguncha turadi. Ilovaning boshlang'ich manzili "/?app=android" esa
 * dinamik: kirish tekshiruvi, rejim va bosh ekran ma'lumotlari tayyor bo'lguncha birinchi bayt kelmaydi. Shuning uchun aynan
 * shu manzilga proxy hech narsa kutmasdan kichik HTML qaytaradi: fon va ilova sarlavhasi skeleti darhol chiziladi (logotip
 * yo'qoladi), sahifa yuklanib bir kadr chizilgach o'zi "/" ga o'tadi (location.replace — "orqaga" bilan shu oynaga
 * qaytilmaydi; kadr kafolatli chiziladi, ilova ekrani shunda yo'qoladi). Ilova belgisi (cookie)
 * shu javobda qo'yiladi. Foydalanuvchi ma'lumoti yo'q — hammaga bir xil.
 */
export function isAppLaunchRequest(method: string, pathname: string, params: URLSearchParams): boolean {
  return method === "GET" && pathname === "/" && params.get("app") === ANDROID_APP;
}

/** "/?app=android&utm_…" → "/?utm_…" (app belgisi cookie'da qoladi) */
export function appLaunchTarget(params: URLSearchParams): string {
  const rest = new URLSearchParams(params);
  rest.delete("app");
  const qs = rest.toString();
  return qs ? `/?${qs}` : "/";
}

/** Saytdagi mavzu cookie'si (ishuz_theme) — skelet sahifa bilan bir xil rangda bo'lsin (qorong'ida oq "chaqnash" bo'lmasin) */
export type LaunchTheme = "light" | "dark" | "system";
export function launchTheme(cookie: string | undefined): LaunchTheme {
  return cookie === "dark" || cookie === "system" ? cookie : "light";
}

// Qorong'i mavzu (globals.css .dark: --background, --card, --border — taxminiy hex; bu sahifada CSS tokenlari yo'q)
const DARK = "html,body{background:#020618}.h,.b i{background:#0e172b;border-color:#1f283d}.t{background:#1f283d}";

export function appLaunchHtml(target: string, theme: LaunchTheme = "light"): string {
  // target faqat "/" bilan boshlanadi (appLaunchTarget) — JSON ichida xavfsiz; "<" ham qochiriladi
  const to = JSON.stringify(target).replace(/</g, "\\u003c");
  const attr = target.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  return `<!doctype html><html lang="uz"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b57f0"><meta name="color-scheme" content="${theme === "light" ? "light" : theme === "dark" ? "dark" : "light dark"}"><meta name="robots" content="noindex">
<title>Ish topdim</title>
<noscript><meta http-equiv="refresh" content="0; url=${attr}"></noscript>
<style>
html,body{margin:0;height:100%;background:#f5f7fd}
.h{height:64px;background:#fff;border-bottom:1px solid #e6eaf3;display:flex;align-items:center;gap:12px;padding:0 16px}
.l{width:36px;height:36px;border-radius:10px;background:#0b57f0}
.t{width:112px;height:16px;border-radius:8px;background:#e9eef8}
.b{margin:20px 16px 0;display:grid;gap:12px}
.b i{display:block;height:56px;border-radius:14px;background:#fff;border:1px solid #e6eaf3}
.b i:first-child{height:120px}
@media (prefers-reduced-motion:no-preference){.b i,.t{animation:p 1.2s ease-in-out infinite alternate}}
@keyframes p{to{opacity:.55}}
${theme === "dark" ? DARK : theme === "system" ? `@media (prefers-color-scheme:dark){${DARK}}` : ""}
</style></head>
<body><div class="h"><div class="l"></div><div class="t"></div></div><div class="b"><i></i><i></i><i></i></div>
<script>var to=${to},d=0;function go(){if(!d){d=1;location.replace(to)}}addEventListener("load",function(){requestAnimationFrame(function(){setTimeout(go,0)});setTimeout(go,300)})</script>
</body></html>`;
}
