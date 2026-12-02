/**
 * «Joyini ko'rsatish» (ega, 2026-12-02: "biror tugma yoqmasa, ishlamasa — tasvirlashga vaqti ketadi"): foydalanuvchi
 * ko'rib turgan ekranning rasmi (faqat ko'rinadigan qism), bosilgan joy qizil doirada. Brauzer ichida chiziladi
 * (modern-screenshot — faqat shu tugma bosilganda yuklanadi), serverga faqat tayyor JPEG ketadi.
 * Maxfiylik: kiritilgan matnlar (input, textarea) va telefon raqamga o'xshash yozuvlar rasmda yashiriladi.
 */

import { maskPhones } from "./mask";
import { FEEDBACK_SHOT_MAX_BYTES } from "./schema";

type Lib = Pick<typeof import("modern-screenshot"), "domToCanvas">;

const MASK_INPUT = new Set(["text", "search", "tel", "email", "password", "url", "number", ""]);

export interface Shot {
  /** data:image/jpeg;base64,… */
  dataUrl: string;
  width: number;
  height: number;
}

/** Ko'rinadigan ekranni rasmga oladi; point — bosilgan nuqta (ekran koordinatalari) */
export async function captureViewport(lib: Lib, point: { x: number; y: number }): Promise<Shot> {
  const vw = window.innerWidth, vh = window.innerHeight, sx = window.scrollX, sy = window.scrollY;
  // telefonda tiniq, lekin katta emas: eng uzun tomoni ~1600 px gacha
  const scale = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, 1600 / Math.max(vw, vh)));

  // Ramka (vw × vh) ichida butun sahifa yuqoriga suriladi. Yopishqoq (sticky) va qotirilgan (fixed) qismlar
  // foydalanuvchi ko'rgan joyida qolsin: hozirgi o'rni belgilab qo'yiladi, nusxada shu joyga qo'yiladi
  const marked: Element[] = [];
  for (const el of Array.from(document.body.querySelectorAll("*"))) {
    const pos = getComputedStyle(el).position;
    if (pos !== "sticky" && pos !== "fixed") continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom <= 0 || r.top >= vh) continue;
    if (pos === "fixed") {
      el.setAttribute("data-shot-pin", `fixed:${Math.round(r.top)}:${Math.round(r.left)}:${Math.round(r.width)}:${Math.round(r.height)}`);
    } else {
      // sticky: qancha surilganini o'lchaymiz (vaqtincha oddiy holatga qaytarib) — nusxada shuncha suriladi
      const prev = (el as HTMLElement).style.position;
      (el as HTMLElement).style.position = "static";
      const r0 = el.getBoundingClientRect();
      (el as HTMLElement).style.position = prev;
      el.setAttribute("data-shot-pin", `sticky:${Math.round(r.top - r0.top)}:${Math.round(r.left - r0.left)}`);
    }
    marked.push(el);
  }

  try {
    const canvas = await lib.domToCanvas(document.body, {
      width: vw,
      height: vh,
      scale,
      backgroundColor: getComputedStyle(document.body).backgroundColor || "white",
      timeout: 8000,
      features: { copyScrollbar: false },
      filter: (n) => !(n instanceof Element && n.hasAttribute("data-shot-skip")),
      // nusxa tayyor bo'lgach (uslublar ko'chirilgandan keyin): joylar va yashirish
      onCloneNode: (root) => {
        if (!(root instanceof HTMLElement)) return;
        const set = (el: HTMLElement, props: Record<string, string>) => {
          for (const [k, v] of Object.entries(props)) el.style.setProperty(k, v, "important");
        };
        set(root, { margin: "0", "margin-top": `${-sy}px`, "margin-left": `${-sx}px`, height: "auto", "min-height": "0", "max-height": "none", overflow: "visible" });
        for (const el of Array.from(root.querySelectorAll<HTMLElement>("[data-shot-pin]"))) {
          const [kind, a, b, w, h] = el.getAttribute("data-shot-pin")!.split(":");
          if (kind === "sticky") set(el, { position: "relative", top: `${a}px`, left: `${b}px` });
          else set(el, { position: "fixed", top: `${a}px`, left: `${b}px`, width: `${w}px`, height: `${h}px`, right: "auto", bottom: "auto", margin: "0", transform: "none" });
        }
        for (const el of Array.from(root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea"))) {
          const masked = el instanceof HTMLInputElement ? MASK_INPUT.has(el.type) && !!el.value : !!el.value;
          if (!masked) continue;
          el.value = "•••";
          el.setAttribute("value", "•••");
          if (el instanceof HTMLTextAreaElement) el.textContent = "•••";
        }
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let t = walker.nextNode(); t; t = walker.nextNode()) {
          const v = t.nodeValue ?? "";
          if (/\d/.test(v)) t.nodeValue = maskPhones(v);
        }
      },
    });
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    // bosilgan joy — qizil doira (sayt rangidagi "xato" qizili)
    const red = getComputedStyle(document.documentElement).getPropertyValue("--destructive").trim() || "red";
    ctx.beginPath();
    ctx.arc(point.x * scale, point.y * scale, 26 * scale, 0, Math.PI * 2);
    ctx.fillStyle = red;
    ctx.globalAlpha = 0.14;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 4 * scale;
    ctx.strokeStyle = red;
    ctx.stroke();
    let dataUrl = "";
    for (const q of [0.72, 0.55, 0.4]) {
      dataUrl = canvas.toDataURL("image/jpeg", q);
      if (dataUrl.length * 0.75 <= FEEDBACK_SHOT_MAX_BYTES) break;
    }
    return { dataUrl, width: canvas.width, height: canvas.height };
  } finally {
    for (const el of marked) el.removeAttribute("data-shot-pin");
  }
}

/** Bosilgan joydagi narsaning odamga tushunarli nomi (tugma yozuvi, havola, sarlavha …) — admin rasmsiz ham bilsin */
export function describeTarget(el: Element | null): { label: string; tag: string } | null {
  if (!el) return null;
  const node = el.closest("button, a, [role='button'], [role='tab'], [role='link'], input, select, textarea, label, h1, h2, h3, img, li, article") ?? el;
  const he = node as HTMLElement;
  const raw =
    he.getAttribute("aria-label") ||
    (node instanceof HTMLImageElement ? node.alt : "") ||
    (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement ? he.getAttribute("placeholder") || "" : "") ||
    he.innerText ||
    he.textContent ||
    "";
  const label = maskPhones(raw.replace(/\s+/g, " ").trim()).slice(0, 80);
  return { label, tag: node.tagName.toLowerCase().slice(0, 20) };
}
