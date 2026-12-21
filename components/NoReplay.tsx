import type { ReactNode } from "react";
import { REPLAY_BLOCK_CLASS } from "@/lib/analytics/replay-privacy";

/**
 * Nimmt alles darin aus der PostHog-Sitzungsaufzeichnung und aus Autocapture
 * heraus — für Seiten, die Personendaten als Text anzeigen. Begründung in
 * lib/analytics/replay-privacy.ts.
 *
 * `display: contents`: Der Wrapper erzeugt keine eigene Box, das Layout der
 * Seiten bleibt genau wie ohne ihn. Für die Aufzeichnung zählt nur die
 * Klasse im DOM, nicht die Darstellung.
 */
export function NoReplay({ children }: { children: ReactNode }) {
  return (
    <div className={REPLAY_BLOCK_CLASS} style={{ display: "contents" }}>
      {children}
    </div>
  );
}
