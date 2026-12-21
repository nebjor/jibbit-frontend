import type { ReactNode } from "react";
import { NoReplay } from "@/components/NoReplay";

/**
 * Das ganze Kundenkonto — Übersicht, Bestellungen, Adressbuch, Profil, dazu
 * Anmelden, Registrieren und Passwort: nicht aufzeichnen
 * (lib/analytics/replay-privacy.ts). Der Anmelde-Zaun bleibt in
 * (bereich)/layout.tsx.
 */
export default function KontoRootLayout({ children }: { children: ReactNode }) {
  return <NoReplay>{children}</NoReplay>;
}
