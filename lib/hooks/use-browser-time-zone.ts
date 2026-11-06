"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

export function useBrowserTimeZone(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null,
  );
}
