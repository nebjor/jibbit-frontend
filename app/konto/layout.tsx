import type { ReactNode } from "react";
import { NoReplay } from "@/components/NoReplay";

/**
 * Kontodaten nicht aufzeichnen (lib/analytics/replay-privacy.ts). Die Prüfung der
 * Anmeldung steht in (bereich)/layout.tsx.
 */
export default function KontoRootLayout({ children }: { children: ReactNode }) {
  return <NoReplay>{children}</NoReplay>;
}
