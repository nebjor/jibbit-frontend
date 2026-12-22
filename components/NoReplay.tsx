import type { ReactNode } from "react";
import { REPLAY_BLOCK_CLASS } from "@/lib/analytics/replay-privacy";

/**
 * Schliesst Personendaten von Aufzeichnung und Autocapture aus
 * (lib/analytics/replay-privacy.ts). `display: contents`, damit das Layout unverändert
 * bleibt.
 */
export function NoReplay({ children }: { children: ReactNode }) {
  return (
    <div className={REPLAY_BLOCK_CLASS} style={{ display: "contents" }}>
      {children}
    </div>
  );
}
