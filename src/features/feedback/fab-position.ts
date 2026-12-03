/**
 * «Fikr» tugmasi pastki menyu, "Bog'lanish" paneli, yozish maydoni kabi pastga yopishgan panellar ustida turishi kerak.
 * Sahifani butunlay aylanib chiqmaymiz (sekin): tugma turadigan joydan pastdan yuqoriga qarab tekshiramiz — u yerda
 * ekran kengligining yarmidan keng qotirilgan (fixed/sticky) panel bo'lsa, tugma uning ustiga ko'tariladi (panellar
 * ustma-ust bo'lsa — eng yuqorisigacha). Natija — ekran pastidan necha px yuqorida turishi.
 */
export function bottomBarsHeight(probeX: number, skip: (el: Element) => boolean): number {
  const vw = window.innerWidth, vh = window.innerHeight;
  let edge = vh;
  for (let guard = 0, y = vh - 2; guard < 6 && y > vh * 0.5; guard++) {
    const bar = fixedBarAt(probeX, y, skip);
    if (!bar) break;
    const r = bar.getBoundingClientRect();
    if (r.width < vw * 0.5 || r.top >= edge) break;
    edge = r.top;
    y = r.top - 2;
  }
  return Math.max(0, Math.round(vh - edge));
}

function fixedBarAt(x: number, y: number, skip: (el: Element) => boolean): Element | null {
  const vh = window.innerHeight;
  hits: for (const hit of document.elementsFromPoint(x, y)) {
    if (skip(hit)) continue;
    for (let n: Element | null = hit; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      const pos = getComputedStyle(n).position;
      if (pos === "fixed" || pos === "sticky") {
        // butun ekranli qatlam (yopilayotgan oyna fonu, «Siz … paneliga o'tdingiz» yozuvi) — panel emas: ostiga qaraladi.
        // Aks holda tugma ekran balandligicha ko'tarilib, ekrandan chiqib ketardi (CI, feedback.spec, 2026-12-03)
        if (n.getBoundingClientRect().height > vh * 0.5) continue hits;
        return n;
      }
    }
    return null; // birinchi ko'ringan narsa oddiy kontent — panel yo'q
  }
  return null;
}

const INTERACTIVE = "button, input, textarea, select, [role='button'], [contenteditable='true'], a[href]";

/**
 * Sahifaning o'zi varaqlanmaydigan bo'lsa (masalan, ichki ro'yxat aylanadigan ekran), pastdagi tugma va maydonlar ham
 * "qotirilgan"dek: «Fikr» tugmasi ularni yopmasin. rect — tugmaning taxminiy o'rni; uning ostidagi bosiladigan narsaning
 * eng yuqori cheti (bo'lmasa — null). Katta "butun karta" havolalari hisobga olinmaydi.
 */
export function interactiveTopUnder(rect: { left: number; top: number; right: number; bottom: number }, skip: (el: Element) => boolean): number | null {
  const pts: [number, number][] = [
    [(rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2],
    [rect.left + 6, rect.top + 6],
    [rect.right - 6, rect.top + 6],
    [rect.left + 6, rect.bottom - 6],
    [rect.right - 6, rect.bottom - 6],
  ];
  let top: number | null = null;
  for (const [x, y] of pts) {
    const hit = document.elementsFromPoint(x, y).find((el) => !skip(el));
    const target = hit?.closest(INTERACTIVE);
    if (!target) continue;
    const r = target.getBoundingClientRect();
    if (r.height > 120) continue;
    top = top === null ? r.top : Math.min(top, r.top);
  }
  return top;
}
