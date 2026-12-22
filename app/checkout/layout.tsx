import type { ReactNode } from "react";
import { NoReplay } from "@/components/NoReplay";

/** Zeigt Name und Adresse an, darum nicht aufzeichnen (lib/analytics/replay-privacy.ts). */
export default function CheckoutLayout({ children }: { children: ReactNode }) {
  return <NoReplay>{children}</NoReplay>;
}
