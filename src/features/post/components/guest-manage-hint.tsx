"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/client";

/**
 * Kirmasdan joylangan e'lon (mehmon hisobi, 2026-12-25): kirish majburiy emas, lekin kirsa — shu brauzerdagi e'lonlari
 * o'z hisobiga o'tadi (o'zgartirish, o'chirish, arizalar). Kichik havola — asosiy tugmalarni to'smaydi.
 */
export function GuestManageHint({ next }: { next: string }) {
  const { t } = useT();
  return (
    <p className="px-1 text-center text-sm leading-snug text-muted-foreground" data-guest-manage>
      {t("easy.publish.guest_note")}{" "}
      <Link href={`/auth?${new URLSearchParams({ next }).toString()}`} className="font-semibold text-primary-ink underline-offset-2 hover:underline">
        {t("easy.publish.guest_login")}
      </Link>
    </p>
  );
}
