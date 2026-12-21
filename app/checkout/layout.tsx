import type { ReactNode } from "react";
import { NoReplay } from "@/components/NoReplay";

/**
 * Kasse und Bestellbestätigung zeigen Name, E-Mail, Telefon und Adresse an:
 * nicht aufzeichnen (lib/analytics/replay-privacy.ts). Die Ereignisse
 * «Kasse begonnen» und «Bestellung abgeschlossen» laufen weiter — sie
 * enthalten keine Personendaten (lib/analytics/events.ts).
 */
export default function CheckoutLayout({ children }: { children: ReactNode }) {
  return <NoReplay>{children}</NoReplay>;
}
