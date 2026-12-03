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
  for (const hit of document.elementsFromPoint(x, y)) {
    if (skip(hit)) continue;
    for (let n: Element | null = hit; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      const pos = getComputedStyle(n).position;
      if (pos === "fixed" || pos === "sticky") return n;
    }
    return null; // birinchi ko'ringan narsa oddiy kontent — panel yo'q
  }
  return null;
}
