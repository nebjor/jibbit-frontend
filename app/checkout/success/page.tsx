import type { Metadata } from "next";
import { PaymentReturnStatus } from "@/components/checkout/PaymentReturnStatus";

export const metadata: Metadata = {
  title: "Zahlung wird bestätigt",
  robots: { index: false, follow: false },
};

/**
 * Rückkehr von der Bezahlseite von zahls.ch. Der Status kommt nur vom Server
 * (lib/checkout/return.ts); die Seite von Hand aufzurufen ergibt keine Bestellung.
 */
export default function CheckoutSuccessPage() {
  return <PaymentReturnStatus />;
}
