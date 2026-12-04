"use client";

import { useEffect } from "react";
import { LAST_USER_KEY, clearAllDrafts, guestId, ownerOf, purgeForeignDrafts, rotateGuestId } from "@/features/post/draft-store";

/**
 * Umumiy qurilmada hisoblar aralashmasligi: sahifa ochilganda joriy hisob oldingisi bilan solishtiriladi.
 * - Chiqildi (hisob → mehmon): barcha qoralamalar o'chiriladi, mehmon identifikatori almashtiriladi.
 * - Boshqa hisobga kirildi: oldingi hisob qoralamalari o'chiriladi.
 * - Har safar: joriy hisob va joriy mehmonga tegishli bo'lmagan (va eski, egasiz) qoralamalar o'chiriladi.
 * Boshqa ochiq tablar LAST_USER_KEY o'zgarishini storage hodisasi orqali sezadi (use-draft.ts).
 */
/*
 * Shu sahifa sessiyasida qaysi hisob uchun tekshirilgan (Shell har sahifada qayta o'rnatiladi — har o'tishda localStorage'ni
 * qayta ko'rib chiqish shart emas: hisob almashsa yoki boshqa tab yozsa — use-draft.ts storage hodisasini oladi). Tezlik:
 * 2026-12-04 o'lchovida har o'tishda 4× sekin telefonda ~20 ms edi.
 */
let checkedFor: string | null | undefined;

export function DraftGuard({ userId }: { userId: string | null }) {
  useEffect(() => {
    if (checkedFor === userId) return;
    checkedFor = userId;
    try {
      const s = window.localStorage;
      const prev = s.getItem(LAST_USER_KEY);
      const cur = userId ?? "";
      if (prev !== null && prev !== "" && prev !== cur) {
        clearAllDrafts(s);
        if (!userId) rotateGuestId(s);
      }
      if (prev !== cur) s.setItem(LAST_USER_KEY, cur);
      const gOwner = ownerOf(null, guestId(s));
      purgeForeignDrafts(s, userId ? [ownerOf(userId, ""), gOwner] : [gOwner]);
    } catch {
      // xotira yopiq — qoralama ham saqlanmaydi, tozalash shart emas
    }
  }, [userId]);
  return null;
}
