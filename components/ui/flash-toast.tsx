"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { useToast } from "./toast";

export function FlashToast({
  param,
  messages,
}: {
  param: string;
  messages: Record<string, string>;
}) {
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const value = searchParams.get(param);
  const shown = useRef<string | null>(null);

  useEffect(() => {
    if (!value || shown.current === value) return;
    shown.current = value;
    const message = messages[value];
    if (message) toast.success(message);
    const next = new URLSearchParams(searchParams.toString());
    next.delete(param);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [value, messages, param, pathname, router, searchParams, toast]);

  return null;
}
