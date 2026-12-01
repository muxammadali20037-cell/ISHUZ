"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/** "Davom etish" — forma yuborilayotganda band holatda (ikki marta bosilmaydi) */
export function HelloSubmit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" fullWidth loading={pending} disabled={pending} data-hello-submit>
      {label}
    </Button>
  );
}
