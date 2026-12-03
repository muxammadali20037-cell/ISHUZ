"use client";

import { cn } from "@/lib/utils";

const sizes = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-base", xl: "size-20 text-xl", "2xl": "size-28 text-3xl" };

/**
 * Avatar / logotip: harflar doim serverda chiziladi, rasm bo'lsa — ustidan (yuklanmaguncha shaffof, harflar ko'rinib turadi).
 * Holatsiz va effektsiz (2026-12-03): avval Radix Avatar edi — har karta uchun kontekst, holat va rasmni oldindan yuklovchi
 * effekt; ro'yxatda 20 ta karta sahifa ochilgandagi ishni sezilarli oshirardi. Rasm ochilmasa — yashiriladi, harflar qoladi.
 */
function Avatar({
  src,
  fallback,
  alt = "",
  size = "md",
  className,
  square,
}: {
  src?: string | null;
  fallback: string;
  alt?: string;
  size?: keyof typeof sizes;
  className?: string;
  square?: boolean;
}) {
  return (
    <span className={cn("relative flex shrink-0 overflow-hidden bg-primary-soft", square ? "rounded-xl" : "rounded-full", sizes[size], className)}>
      <span className="flex size-full items-center justify-center font-semibold uppercase text-primary-ink" aria-hidden={src ? true : undefined}>
        {fallback}
      </span>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- foydalanuvchi rasmi (Supabase storage), o'lchami kichik va oldindan noma'lum
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 aspect-square size-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      ) : null}
    </span>
  );
}

export { Avatar };
