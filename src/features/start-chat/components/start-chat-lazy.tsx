"use client";

import dynamic from "next/dynamic";

/**
 * Bosh sahifaning zaxira holati (bosh ekran ma'lumoti o'qilmadi) — suhbat ekrani. Kodi faqat shu holat ko'rsatilganda
 * yuklanadi: sahifada oddiy import qilinsa, har ochilishda butun suhbat kodi yuklanardi (2026-12-03, tezlik).
 */
export const StartChatLazy = dynamic(() => import("./start-chat").then((m) => m.StartChat));
