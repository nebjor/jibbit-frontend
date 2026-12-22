"use client";

import { useEffect } from "react";
import { browserScrollLockTarget, scrollLock } from "@/lib/scroll-lock";

/**
 * Für alle Overlays, nie ein eigenes `overflow: hidden`: nur so stimmt die Sperre, wenn
 * zwei gleichzeitig offen sind (lib/scroll-lock.ts).
 */
export function useScrollLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    return scrollLock.lock(browserScrollLockTarget());
  }, [active]);
}
