"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/*
 * React Query faqat uch joyda (ko'nikmalar qidiruvi ×2, chat ilovalari). Avval provayder ildizda edi va kutubxona
 * (~25 KB) har sahifaga yuklanardi (2026-12-03, tezlik) — endi faqat shu komponentlar bilan. Brauzerda kesh bitta
 * (umumiy mijoz), serverda — har chizishga yangisi (so'rovlar aralashmasin).
 */
const OPTIONS = { defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } } };
let browserClient: QueryClient | null = null;

function getClient(): QueryClient {
  if (typeof window === "undefined") return new QueryClient(OPTIONS);
  return (browserClient ??= new QueryClient(OPTIONS));
}

export function QueryRoot({ children }: { children: ReactNode }) {
  const [client] = useState(getClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export function withQuery<P extends object>(Inner: ComponentType<P>): ComponentType<P> {
  function WithQuery(props: P) {
    return (
      <QueryRoot>
        <Inner {...props} />
      </QueryRoot>
    );
  }
  WithQuery.displayName = `withQuery(${Inner.displayName ?? Inner.name ?? "Component"})`;
  return WithQuery;
}
